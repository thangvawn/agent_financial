CREATE TABLE IF NOT EXISTS specialist_chats (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  agent TEXT NOT NULL CHECK (agent IN ('bctc','news','quant','market','learn')),
  scope TEXT NOT NULL DEFAULT '',
  create_key TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Cuộc chat mới',
  revision INTEGER NOT NULL DEFAULT 0,
  opened_at TEXT NOT NULL,
  UNIQUE(owner, agent, scope, create_key)
);
CREATE INDEX IF NOT EXISTS idx_specialist_chats_list
  ON specialist_chats(owner,agent,scope,opened_at DESC);
CREATE TABLE IF NOT EXISTS specialist_chat_turns (
  chat_id TEXT NOT NULL REFERENCES specialist_chats(id) ON DELETE CASCADE,
  sequence INTEGER NOT NULL,
  request_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  reply_json TEXT NOT NULL,
  subject TEXT NOT NULL,
  PRIMARY KEY(chat_id,sequence),
  UNIQUE(chat_id,request_id)
);
