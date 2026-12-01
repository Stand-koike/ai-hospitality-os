CREATE TABLE `capture_prompt_state` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`reservation_id` text NOT NULL,
	`prompt_kind` text NOT NULL,
	`status` text NOT NULL,
	`due_on` text NOT NULL,
	`completed_at` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `capture_prompt_guest_idx` ON `capture_prompt_state` (`guest_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `capture_prompt_unique_idx` ON `capture_prompt_state` (`guest_id`,`reservation_id`,`prompt_kind`,`due_on`);--> statement-breakpoint
CREATE TABLE `guest_moments` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`category_id` text NOT NULL,
	`summary` text NOT NULL,
	`detail` text,
	`preset_key` text,
	`occurred_at` text NOT NULL,
	`recorded_at` text NOT NULL,
	`created_by` text,
	`related_reservation_id` text,
	`related_stay_id` text,
	`supersedes_moment_id` text,
	`visibility` text DEFAULT 'normal' NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`related_reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`related_stay_id`) REFERENCES `stays`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_moments_guest_id_idx` ON `guest_moments` (`guest_id`);--> statement-breakpoint
CREATE INDEX `guest_moments_category_idx` ON `guest_moments` (`guest_id`,`category_id`);