CREATE TABLE IF NOT EXISTS research_papers (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  source TEXT NOT NULL,
  source_key TEXT NOT NULL,
  language TEXT NOT NULL,
  config TEXT NOT NULL,
  title TEXT NOT NULL,
  metadata TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'queued',
  route TEXT,
  pages INTEGER,
  translated_pages INTEGER,
  done INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  attempt INTEGER NOT NULL DEFAULT 1,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL,
  review TEXT NOT NULL DEFAULT '{}',
  warnings TEXT NOT NULL DEFAULT '[]',
  error TEXT,
  claim TEXT,
  lease_until REAL,
  created REAL NOT NULL,
  updated REAL NOT NULL,
  UNIQUE(owner, source_key, language, config)
);
CREATE INDEX IF NOT EXISTS research_papers_queue ON research_papers(status, created);
CREATE TABLE IF NOT EXISTS research_assets (
  paper_id TEXT PRIMARY KEY REFERENCES research_papers(id) ON DELETE CASCADE,
  original BLOB, tex BLOB, translated BLOB, digest TEXT
);
CREATE INDEX IF NOT EXISTS research_assets_digest ON research_assets(digest);
CREATE TABLE IF NOT EXISTS research_drafts (
  paper_id TEXT PRIMARY KEY REFERENCES research_papers(id) ON DELETE CASCADE,
  manifest TEXT NOT NULL,
  answers TEXT NOT NULL
);
