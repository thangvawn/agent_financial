CREATE TABLE IF NOT EXISTS quanta_research (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, ticker TEXT NOT NULL,
  fingerprint TEXT NOT NULL, holdout_start TEXT NOT NULL, holdout_end TEXT NOT NULL,
  config TEXT NOT NULL, source TEXT NOT NULL, bars TEXT NOT NULL,
  dataset_hash TEXT NOT NULL, created_at TEXT NOT NULL, result TEXT,
  UNIQUE(owner, fingerprint)
);
CREATE INDEX IF NOT EXISTS idx_quanta_research_period
  ON quanta_research(owner, ticker, holdout_start, holdout_end);
