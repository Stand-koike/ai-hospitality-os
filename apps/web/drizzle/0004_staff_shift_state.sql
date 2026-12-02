CREATE TABLE `staff_profiles` (
	`staff_name` text PRIMARY KEY NOT NULL,
	`first_login_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `staff_read_marks` (
	`staff_name` text NOT NULL,
	`item_kind` text NOT NULL,
	`item_id` text NOT NULL,
	`read_at` text NOT NULL,
	PRIMARY KEY(`staff_name`, `item_kind`, `item_id`)
);
--> statement-breakpoint
CREATE INDEX `staff_read_marks_staff_idx` ON `staff_read_marks` (`staff_name`);