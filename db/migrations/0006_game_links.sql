-- Codex game sync. entry_links takes the game platforms (mirrors GAME_PLATFORMS in
-- src/constants/sync/game-platforms.ts) and platform_id may hold ":", "." and "!" for them only (Epic
-- `namespace:item:app`, Amazon, Xbox AUMID; GAME_PLATFORM_ID_PATTERN). Both checks only widen, so the running code is
-- unaffected; NOT VALID skips the scan, new writes are checked. entries gains the per-field sync
-- clocks rating_at and play_minutes_at, same shape as status_at; NULL is older than any push.
-- Mirrored in src/lib/db/schema.ts. Re-runnable (DB-D06): constraints are dropped first.
ALTER TABLE entry_links DROP CONSTRAINT IF EXISTS entry_links_platform_check;
ALTER TABLE entry_links ADD CONSTRAINT entry_links_platform_check
  CHECK (platform IN ('netflix', 'primevideo', 'hotstar', 'zee5', 'hbomax', 'crunchyroll',
    'steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'xbox', 'amazon', 'itch', 'custom'))
  NOT VALID;
ALTER TABLE entry_links DROP CONSTRAINT IF EXISTS entry_links_platform_id_check;
ALTER TABLE entry_links ADD CONSTRAINT entry_links_platform_id_check
  CHECK (char_length(platform_id) <= 128 AND (
    platform_id ~ '^[A-Za-z0-9_-]+$'
    OR (platform IN ('steam', 'epic', 'gog', 'ubisoft', 'ea', 'battlenet', 'xbox', 'amazon',
      'itch', 'custom') AND platform_id ~ '^[A-Za-z0-9._:!-]+$')
  )) NOT VALID;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS rating_at timestamptz;
ALTER TABLE entries ADD COLUMN IF NOT EXISTS play_minutes_at timestamptz;
