ALTER TABLE `guest_moments` ADD `subject_who` text;
--> statement-breakpoint
CREATE TABLE `guest_merge_log` (
	`id` text PRIMARY KEY NOT NULL,
	`keep_guest_id` text NOT NULL,
	`merged_guest_id` text NOT NULL,
	`reservation_id` text,
	`decided_by` text NOT NULL,
	`decided_at` text NOT NULL,
	`detail_json` text
);