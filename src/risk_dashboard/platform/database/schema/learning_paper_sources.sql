CREATE TABLE IF NOT EXISTS learning_paper_sources (
  paper_id TEXT PRIMARY KEY REFERENCES learning_papers(paper_id) ON DELETE CASCADE,
  identity_key TEXT NOT NULL,
  translation_source TEXT NOT NULL,
  curated_order INTEGER,
  synopsis_vi TEXT,
  license TEXT
);
CREATE INDEX IF NOT EXISTS idx_learning_paper_identity ON learning_paper_sources(identity_key);
