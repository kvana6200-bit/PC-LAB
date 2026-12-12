ALTER TABLE users ADD COLUMN competitive_elo INTEGER NOT NULL DEFAULT 1000;
ALTER TABLE users ADD COLUMN competitive_matches INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN competitive_wins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN competitive_losses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN calibration_matches INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS competitive_match_history (
  id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opponent_elo INTEGER NOT NULL DEFAULT 1000,
  result TEXT NOT NULL CHECK(result IN ('win','loss','draw')),
  elo_delta INTEGER NOT NULL DEFAULT 0,
  map TEXT NOT NULL DEFAULT 'factory',
  score_for INTEGER NOT NULL DEFAULT 0,
  score_against INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(id,user_id)
);
CREATE INDEX IF NOT EXISTS competitive_history_user_created_idx
ON competitive_match_history(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS competitive_leaderboard_idx
ON users(competitive_elo DESC,competitive_matches DESC);