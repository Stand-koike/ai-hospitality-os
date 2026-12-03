PRAGMA foreign_keys=OFF;
--> statement-breakpoint
CREATE TABLE `prep_checklist_items_new` (
	`id` text PRIMARY KEY NOT NULL,
	`reservation_id` text NOT NULL,
	`guest_id` text NOT NULL,
	`label` text NOT NULL,
	`source_moment_id` text NOT NULL,
	`source_excerpt` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`checked_at` text,
	`checked_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `prep_checklist_items_new` SELECT * FROM `prep_checklist_items`;
--> statement-breakpoint
DROP TABLE `prep_checklist_items`;
--> statement-breakpoint
ALTER TABLE `prep_checklist_items_new` RENAME TO `prep_checklist_items`;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `prep_checklist_reservation_idx` ON `prep_checklist_items` (`reservation_id`);
--> statement-breakpoint
PRAGMA foreign_keys=ON;