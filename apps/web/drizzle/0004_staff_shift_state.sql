CREATE TABLE `staff_shift_state` (
	`staff_name` text PRIMARY KEY NOT NULL,
	`last_seen_at` text NOT NULL,
	`current_shift_started_at` text NOT NULL,
	`last_shift_ended_at` text,
	`updated_at` text NOT NULL
);