CREATE TABLE `reservation_party` (
	`id` text PRIMARY KEY NOT NULL,
	`reservation_id` text NOT NULL,
	`guest_id` text NOT NULL,
	`adults_count` integer DEFAULT 2 NOT NULL,
	`children_count` integer DEFAULT 0 NOT NULL,
	`relationship_label` text,
	`member_names` text,
	`recorded_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_party_reservation_id_unique` ON `reservation_party` (`reservation_id`);--> statement-breakpoint
CREATE INDEX `reservation_party_guest_idx` ON `reservation_party` (`guest_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `reservation_party_reservation_idx` ON `reservation_party` (`reservation_id`);