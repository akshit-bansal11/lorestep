-- Requests sent from the form at the foot of the site: a watch order, a change, a feature or
-- something else, read by the owner at /account/requests. A new table and two indexes: purely
-- additive, so the running code is unaffected; apply it BEFORE deploying the code that reads it.
-- No email column: the inbox joins neon_auth."user" for the sender's current address and whether
-- it is verified, so no second copy of it exists. The DROP COLUMN is a no-op on a database without
-- the column; it repairs the CI branch, which ran earlier drafts of this file under other names.
-- Rows cascade with the account. Mirrored in src/lib/db/schema.ts. Re-runnable (DB-D06).
CREATE TABLE IF NOT EXISTS requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),           -- neither
  user_id uuid NOT NULL REFERENCES neon_auth."user" (id) ON DELETE CASCADE, -- personal (owner id)
  kind text NOT NULL,                                      -- neither
  message text NOT NULL,                                   -- personal (free text)
  page_path text NOT NULL,                                 -- neither
  status text NOT NULL DEFAULT 'open',                     -- neither
  created_at timestamptz NOT NULL DEFAULT now(),           -- neither
  CONSTRAINT requests_kind_check CHECK (kind IN ('watch-order', 'change', 'feature', 'other')),
  CONSTRAINT requests_status_check CHECK (status IN ('open', 'done')),
  CONSTRAINT requests_message_length CHECK (char_length(message) BETWEEN 10 AND 2000),
  CONSTRAINT requests_page_path_length CHECK (char_length(page_path) BETWEEN 1 AND 200)
);
ALTER TABLE requests DROP COLUMN IF EXISTS email;
-- Inbox: WHERE status = $1 ORDER BY created_at DESC, id DESC LIMIT n.
CREATE INDEX IF NOT EXISTS requests_status_created_idx ON requests (status, created_at DESC, id DESC);
-- Account export and erase: WHERE user_id = $1.
CREATE INDEX IF NOT EXISTS requests_user_id_idx ON requests (user_id);
