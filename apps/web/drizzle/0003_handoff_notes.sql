CREATE TABLE `handoff_notes` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`reservation_id` text,
	`body` text NOT NULL,
	`priority` text NOT NULL,
	`created_by` text NOT NULL,
	`recorded_at` text NOT NULL,
	`acknowledged_at` text,
	`acknowledged_by` text,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `handoff_guest_idx` ON `handoff_notes` (`guest_id`);
--> statement-breakpoint
CREATE INDEX `handoff_pending_idx` ON `handoff_notes` (`priority`,`acknowledged_at`);