ALTER TABLE `guests` ADD `name_aliases` text;
--> statement-breakpoint
ALTER TABLE `guests` ADD `preferred_call_name` text;
--> statement-breakpoint
ALTER TABLE `reservations` ADD `identity_snapshot_at_link` text;
--> statement-breakpoint
CREATE TABLE `repeat_match_decision_log` (
	`id` text PRIMARY KEY NOT NULL,
	`reservation_id` text NOT NULL,
	`candidate_guest_id` text,
	`action` text NOT NULL,
	`decided_by` text NOT NULL,
	`decided_at` text NOT NULL,
	`detail_json` text,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `repeat_match_decision_reservation_idx` ON `repeat_match_decision_log` (`reservation_id`);