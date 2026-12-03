ALTER TABLE `guests` ADD `name_kana` text;
--> statement-breakpoint
CREATE TABLE `repeat_match_suggestions` (
	`reservation_id` text PRIMARY KEY NOT NULL,
	`candidate_guest_id` text NOT NULL,
	`score` integer NOT NULL,
	`reasons_json` text NOT NULL,
	`status` text NOT NULL DEFAULT 'pending',
	`decided_by` text,
	`decided_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`candidate_guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `prep_checklist_items` (
	`id` text PRIMARY KEY NOT NULL,
	`reservation_id` text NOT NULL,
	`guest_id` text NOT NULL,
	`label` text NOT NULL,
	`source_moment_id` text NOT NULL,
	`source_excerpt` text NOT NULL,
	`sort_order` integer NOT NULL DEFAULT 0,
	`checked_at` text,
	`checked_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`source_moment_id`) REFERENCES `guest_moments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `prep_checklist_reservation_idx` ON `prep_checklist_items` (`reservation_id`);