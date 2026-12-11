CREATE TABLE IF NOT EXISTS research_provider_keys (
  owner TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('openai','gemini','anthropic')),
  sealed_key BLOB NOT NULL,
  PRIMARY KEY(owner, provider)
);
