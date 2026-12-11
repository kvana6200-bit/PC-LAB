CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  username_key TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  kills INTEGER NOT NULL DEFAULT 0,
  deaths INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS duels (
  id TEXT PRIMARY KEY,
  challenger_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenged_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('pending','accepted','declined','cancelled','completed','expired')),
  room_code TEXT,
  winner_id TEXT REFERENCES users(id),
  loser_id TEXT REFERENCES users(id),
  challenger_kills INTEGER NOT NULL DEFAULT 0,
  challenged_kills INTEGER NOT NULL DEFAULT 0,
  challenger_deaths INTEGER NOT NULL DEFAULT 0,
  challenged_deaths INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  CHECK(challenger_id <> challenged_id)
);
CREATE INDEX IF NOT EXISTS duels_challenger_created_idx ON duels(challenger_id,created_at DESC);
CREATE INDEX IF NOT EXISTS duels_challenged_created_idx ON duels(challenged_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS duels_one_active_pair_idx
ON duels(CASE WHEN challenger_id < challenged_id THEN challenger_id ELSE challenged_id END,
         CASE WHEN challenger_id < challenged_id THEN challenged_id ELSE challenger_id END)
WHERE status IN ('pending','accepted');
