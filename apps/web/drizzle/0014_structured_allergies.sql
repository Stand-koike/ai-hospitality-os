CREATE TABLE `guest_allergies` (
  `id` text PRIMARY KEY NOT NULL,
  `guest_id` text NOT NULL,
  `allergen_code` text,
  `other_text` text,
  `severity` text NOT NULL,
  `subject_who` text,
  `recorded_by` text NOT NULL,
  `recorded_at` text NOT NULL,
  `source` text NOT NULL,
  `source_moment_id` text,
  `unlink_review` integer DEFAULT 0 NOT NULL,
  `deleted_at` text,
  FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_allergies_guest_idx` ON `guest_allergies` (`guest_id`);
--> statement-breakpoint
CREATE TABLE `guest_allergy_none` (
  `guest_id` text PRIMARY KEY NOT NULL,
  `recorded_by` text NOT NULL,
  `recorded_at` text NOT NULL,
  `deleted_at` text,
  FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `guest_allergy_audit` (
  `id` text PRIMARY KEY NOT NULL,
  `guest_id` text NOT NULL,
  `allergy_id` text,
  `action` text NOT NULL,
  `actor` text NOT NULL,
  `at` text NOT NULL,
  `detail_json` text,
  FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_allergy_audit_guest_idx` ON `guest_allergy_audit` (`guest_id`);
--> statement-breakpoint
CREATE TABLE `guest_allergy_moment_migration` (
  `moment_id` text PRIMARY KEY NOT NULL,
  `status` text NOT NULL,
  `migrated_allergy_id` text,
  `decided_by` text,
  `decided_at` text,
  FOREIGN KEY (`moment_id`) REFERENCES `guest_moments`(`id`) ON UPDATE no action ON DELETE no action
);