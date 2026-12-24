PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS saved_applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_title TEXT NOT NULL,
  job_ad_url TEXT,
  advertisement_text TEXT NOT NULL,
  analysis_json TEXT NOT NULL CHECK (json_valid(analysis_json)),
  cover_letter TEXT,
  cover_letter_language TEXT CHECK (
    cover_letter_language IN ('fi', 'en') OR cover_letter_language IS NULL
  ),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS saved_applications_user_created_idx
  ON saved_applications(user_id, created_at DESC, id);
