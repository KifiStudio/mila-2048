CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  alias TEXT NOT NULL,
  score INTEGER NOT NULL CHECK(score > 0),
  peak INTEGER NOT NULL CHECK(peak >= 2),
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS leaderboard_idx ON records(score DESC, peak DESC, created ASC, id ASC);
