CREATE TABLE IF NOT EXISTS quanta_versions (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, strategy_id TEXT NOT NULL, version INTEGER NOT NULL,
  name TEXT NOT NULL, ticker TEXT NOT NULL, code TEXT NOT NULL, created_at TEXT NOT NULL,
  UNIQUE(owner, strategy_id, version)
);
CREATE INDEX IF NOT EXISTS idx_quanta_version_owner ON quanta_versions(owner, created_at);
CREATE TABLE IF NOT EXISTS quanta_backtests (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, version_id TEXT NOT NULL REFERENCES quanta_versions(id),
  request_id TEXT NOT NULL, fingerprint TEXT NOT NULL, created_at TEXT NOT NULL,
  manifest TEXT NOT NULL, bars TEXT NOT NULL, result TEXT NOT NULL, UNIQUE(owner,request_id)
);
CREATE INDEX IF NOT EXISTS idx_quanta_backtest_version ON quanta_backtests(owner,version_id);
CREATE TABLE IF NOT EXISTS quanta_paper (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, backtest_id TEXT NOT NULL REFERENCES quanta_backtests(id),
  request_id TEXT NOT NULL, capital REAL NOT NULL, status TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, signal_after TEXT NOT NULL, cursor TEXT NOT NULL, updated_at TEXT NOT NULL,
  account TEXT NOT NULL, bars TEXT NOT NULL, events TEXT NOT NULL, curve TEXT NOT NULL, issue TEXT,
  UNIQUE(owner,request_id)
);
CREATE INDEX IF NOT EXISTS idx_quanta_paper_status ON quanta_paper(status,owner);
