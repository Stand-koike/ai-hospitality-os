CREATE TABLE IF NOT EXISTS guest_allergy_timeline_migration (
  timeline_entry_id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  migrated_allergy_id TEXT,
  decided_by TEXT,
  decided_at TEXT
);