CREATE TABLE IF NOT EXISTS account_ai_routes (
    owner TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    FOREIGN KEY(owner, provider) REFERENCES research_provider_keys(owner, provider) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS office_model_grants (
    digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(account_id) ON DELETE CASCADE,
    provider TEXT NOT NULL, models TEXT NOT NULL, expires REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS office_model_grants_expiry ON office_model_grants(expires);
