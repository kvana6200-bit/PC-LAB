ALTER TABLE users ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS friends (
  id TEXT PRIMARY KEY,
  user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  UNIQUE(user_a,user_b),
  CHECK(user_a < user_b)
);
CREATE INDEX IF NOT EXISTS friends_user_a_idx ON friends(user_a);
CREATE INDEX IF NOT EXISTS friends_user_b_idx ON friends(user_b);

CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL,
  UNIQUE(sender_id,receiver_id),
  CHECK(sender_id <> receiver_id)
);
CREATE INDEX IF NOT EXISTS friend_requests_receiver_idx ON friend_requests(receiver_id,status);
