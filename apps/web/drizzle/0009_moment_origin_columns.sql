ALTER TABLE `guest_moments` ADD `created_origin` text DEFAULT 'staff';
--> statement-breakpoint
ALTER TABLE `guest_moments` ADD `unlink_review` integer DEFAULT 0;