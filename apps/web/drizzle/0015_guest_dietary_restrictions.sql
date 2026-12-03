CREATE TABLE `guest_dietary_restrictions` (
  `id` text PRIMARY KEY NOT NULL,
  `guest_id` text NOT NULL,
  `restriction_code` text NOT NULL,
  `subject_who` text,
  `recorded_by` text NOT NULL,
  `recorded_at` text NOT NULL,
  `source` text NOT NULL,
  `deleted_at` text,
  FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_dietary_guest_idx` ON `guest_dietary_restrictions` (`guest_id`);