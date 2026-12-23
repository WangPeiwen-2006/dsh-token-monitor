import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const SCHEMA = `
PRAGMA journal_mode=WAL;
PRAGMA synchronous=NORMAL;
PRAGMA busy_timeout=5000;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  title TEXT,
  cwd TEXT,
  parent_session TEXT,
  origin TEXT,
  delegation_depth INTEGER,
  agent_preset TEXT,
  created_at INTEGER,
  last_event_at INTEGER,
  model_provider TEXT,
  model_name TEXT,
  reasoning_effort TEXT,
  context_window INTEGER,
  event_count INTEGER NOT NULL DEFAULT 0,
  source_path TEXT,
  updated_at INTEGER
);

CREATE TABLE IF NOT EXISTS cursors (
  path TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  offset INTEGER NOT NULL,
  size INTEGER NOT NULL,
  mtime_ms REAL NOT NULL,
  identity TEXT,
  tail_hash TEXT,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  seq INTEGER NOT NULL,
  type TEXT NOT NULL,
  time INTEGER,
  turn INTEGER,
  step INTEGER,
  name TEXT,
  role TEXT,
  input_class TEXT,
  has_usage INTEGER NOT NULL DEFAULT 0,
  tokens_in INTEGER,
  tokens_out INTEGER,
  tokens_cache_read INTEGER,
  tokens_cache_write INTEGER,
  tokens_total INTEGER,
  duration_ms INTEGER,
  is_error INTEGER,
  chars INTEGER,
  summary TEXT,
  meta_json TEXT,
  UNIQUE(session_id, seq)
);
CREATE INDEX IF NOT EXISTS idx_events_time ON events(time);
CREATE INDEX IF NOT EXISTS idx_events_type_time ON events(type, time);
CREATE INDEX IF NOT EXISTS idx_events_session_time ON events(session_id, time);
CREATE INDEX IF NOT EXISTS idx_events_turn ON events(session_id, turn, step, type);

CREATE TABLE IF NOT EXISTS tool_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  call_id TEXT NOT NULL,
  name TEXT NOT NULL,
  turn INTEGER,
  step INTEGER,
  root_call_id TEXT,
  parent_call_id TEXT,
  started_at INTEGER,
  ended_at INTEGER,
  duration_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  is_error INTEGER NOT NULL DEFAULT 0,
  args_chars INTEGER,
  args_preview TEXT,
  result_chars INTEGER,
  result_images INTEGER,
  result_preview TEXT,
  seq_start INTEGER,
  seq_end INTEGER,
  UNIQUE(session_id, kind, call_id)
);
CREATE INDEX IF NOT EXISTS idx_tool_calls_time ON tool_calls(started_at);
CREATE INDEX IF NOT EXISTS idx_tool_calls_name_time ON tool_calls(name, started_at);
CREATE INDEX IF NOT EXISTS idx_tool_calls_session_time ON tool_calls(session_id, started_at);

CREATE TABLE IF NOT EXISTS balance_samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fetched_at INTEGER NOT NULL,
  ok INTEGER NOT NULL,
  http_status INTEGER,
  is_available INTEGER,
  balances_json TEXT,
  error TEXT,
  latency_ms INTEGER
);
CREATE INDEX IF NOT EXISTS idx_balance_samples_time ON balance_samples(fetched_at);
`

export class MonitorDB {
  constructor(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    this.file = file
    this.db = new DatabaseSync(file)
    this.db.exec(SCHEMA)
    this.db.prepare('INSERT INTO meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
      .run('schema_version', '1')
    // Older rows indexed before auto-report classification existed can be fixed in place.
    this.db.exec(`
      UPDATE events SET input_class='auto-report'
      WHERE type='user/message' AND input_class='user' AND summary LIKE '【%自动上报】%'
    `)
  }

  close() {
    this.db.close()
  }

  prepare(sql) {
    return this.db.prepare(sql)
  }

  exec(sql) {
    return this.db.exec(sql)
  }

  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const value = fn()
      this.db.exec('COMMIT')
      return value
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }
}
