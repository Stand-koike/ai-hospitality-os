CREATE TABLE IF NOT EXISTS guest_dietary_audit (
  id TEXT PRIMARY KEY,
  guest_id TEXT NOT NULL,
  restriction_id TEXT,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  at TEXT NOT NULL,
  detail_json TEXT
);