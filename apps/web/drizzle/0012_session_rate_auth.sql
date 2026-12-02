CREATE TABLE `revoked_session_sids` (
  `sid` text PRIMARY KEY NOT NULL,
  `revoked_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `login_rate_buckets` (
  `bucket_key` text PRIMARY KEY NOT NULL,
  `failures` integer NOT NULL DEFAULT 0,
  `locked_until` integer NOT NULL DEFAULT 0,
  `window_start` integer NOT NULL DEFAULT 0
);