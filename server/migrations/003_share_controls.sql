-- Share links become time-limited, revocable and view-scoped.
ALTER TABLE shares ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE shares ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
ALTER TABLE shares ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'view';
CREATE INDEX IF NOT EXISTS shares_user_idx ON shares (user_id);
