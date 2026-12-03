CREATE TABLE `guests` (
	`id` text PRIMARY KEY NOT NULL,
	`display_name` text NOT NULL,
	`name_kana` text,
	`name_aliases` text,
	`preferred_call_name` text,
	`contact_email` text,
	`contact_phone` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reservations` (
	`id` text PRIMARY KEY NOT NULL,
	`external_reservation_id` text NOT NULL,
	`booker_name` text NOT NULL,
	`check_in_date` text NOT NULL,
	`check_out_date` text NOT NULL,
	`contact_email` text,
	`contact_phone` text,
	`guest_name_kana` text,
	`guest_count` integer,
	`room_label` text,
	`source` text,
	`booked_at` text,
	`notes` text,
	`import_source` text NOT NULL,
	`imported_at` text NOT NULL,
	`import_batch_id` text,
	`guest_resolution_status` text NOT NULL,
	`guest_id` text,
	`identity_snapshot_at_link` text,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `reservations_external_id_unique` ON `reservations` (`external_reservation_id`);
--> statement-breakpoint
CREATE INDEX `reservations_guest_id_idx` ON `reservations` (`guest_id`);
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
--> statement-breakpoint
CREATE TABLE `repeat_match_suggestions` (
	`reservation_id` text PRIMARY KEY NOT NULL,
	`candidate_guest_id` text NOT NULL,
	`score` integer NOT NULL,
	`reasons_json` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`decided_by` text,
	`decided_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`candidate_guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `stays` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`reservation_id` text NOT NULL,
	`check_in_date` text NOT NULL,
	`check_out_date` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `stays_guest_id_idx` ON `stays` (`guest_id`);
--> statement-breakpoint
CREATE INDEX `stays_reservation_id_idx` ON `stays` (`reservation_id`);
--> statement-breakpoint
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
	`subject_who` text,
	`created_origin` text DEFAULT 'staff' NOT NULL,
	`unlink_review` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`related_reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`related_stay_id`) REFERENCES `stays`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_moments_guest_id_idx` ON `guest_moments` (`guest_id`);
--> statement-breakpoint
CREATE INDEX `guest_moments_category_idx` ON `guest_moments` (`guest_id`,`category_id`);
--> statement-breakpoint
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
CREATE UNIQUE INDEX `reservation_party_reservation_idx` ON `reservation_party` (`reservation_id`);
--> statement-breakpoint
CREATE INDEX `reservation_party_guest_idx` ON `reservation_party` (`guest_id`);
--> statement-breakpoint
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
CREATE INDEX `capture_prompt_guest_idx` ON `capture_prompt_state` (`guest_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `capture_prompt_unique_idx` ON `capture_prompt_state` (`guest_id`,`reservation_id`,`prompt_kind`,`due_on`);
--> statement-breakpoint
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
--> statement-breakpoint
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
--> statement-breakpoint
CREATE TABLE `timeline_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`occurred_at` text NOT NULL,
	`recorded_at` text NOT NULL,
	`entry_type` text NOT NULL,
	`body` text NOT NULL,
	`created_by` text,
	`related_reservation_id` text,
	`unlink_review` integer DEFAULT 0 NOT NULL,
	`visibility` text DEFAULT 'normal' NOT NULL,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`related_reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `timeline_guest_id_idx` ON `timeline_entries` (`guest_id`);
--> statement-breakpoint
CREATE TABLE `guest_food_avoidances` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`item_code` text,
	`other_text` text,
	`subject_who` text,
	`allergy_confirmed` integer DEFAULT 0 NOT NULL,
	`recorded_by` text NOT NULL,
	`recorded_at` text NOT NULL,
	`deleted_at` text,
	FOREIGN KEY (`guest_id`) REFERENCES `guests`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guest_food_avoidances_guest_idx` ON `guest_food_avoidances` (`guest_id`);
--> statement-breakpoint
CREATE TABLE `guest_avoid_audit` (
	`id` text PRIMARY KEY NOT NULL,
	`guest_id` text NOT NULL,
	`avoidance_id` text,
	`action` text NOT NULL,
	`actor` text NOT NULL,
	`at` text NOT NULL,
	`detail_json` text
);
--> statement-breakpoint
CREATE INDEX `guest_avoid_audit_guest_idx` ON `guest_avoid_audit` (`guest_id`);
--> statement-breakpoint
CREATE TABLE `link_risk_token_use` (
	`jti` text PRIMARY KEY NOT NULL,
	`used_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `revoked_session_sids` (
	`sid` text PRIMARY KEY NOT NULL,
	`revoked_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `login_rate_buckets` (
	`bucket_key` text PRIMARY KEY NOT NULL,
	`failures` integer DEFAULT 0 NOT NULL,
	`locked_until` integer DEFAULT 0 NOT NULL,
	`window_start` integer DEFAULT 0 NOT NULL
);