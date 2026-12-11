CREATE TABLE `local_rank_keywords` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`keyword` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`tracker_id`) REFERENCES `local_rank_trackers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_rank_keywords_tracker_keyword_idx` ON `local_rank_keywords` (`tracker_id`,`keyword`);--> statement-breakpoint
CREATE TABLE `local_rank_points` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`keyword` text NOT NULL,
	`row` integer NOT NULL,
	`col` integer NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`status` text NOT NULL,
	`rank` integer,
	`results_count` integer,
	`listings` text,
	`error` text,
	`collected_at` text,
	FOREIGN KEY (`run_id`) REFERENCES `local_rank_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_rank_points_run_keyword_cell_idx` ON `local_rank_points` (`run_id`,`keyword`,`row`,`col`);--> statement-breakpoint
CREATE INDEX `local_rank_points_run_status_idx` ON `local_rank_points` (`run_id`,`status`);--> statement-breakpoint
CREATE TABLE `local_rank_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`project_id` text NOT NULL,
	`trigger` text NOT NULL,
	`status` text NOT NULL,
	`grid_size` integer NOT NULL,
	`spacing_km` real NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`cid` text,
	`business_name` text NOT NULL,
	`domain` text,
	`points_total` integer NOT NULL,
	`error` text,
	`created_at` text NOT NULL,
	`completed_at` text,
	FOREIGN KEY (`tracker_id`) REFERENCES `local_rank_trackers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `local_rank_runs_tracker_created_idx` ON `local_rank_runs` (`tracker_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `local_rank_runs_project_idx` ON `local_rank_runs` (`project_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_rank_runs_one_active_idx` ON `local_rank_runs` (`tracker_id`) WHERE "local_rank_runs"."status" IN ('queued', 'running');--> statement-breakpoint
CREATE TABLE `local_rank_trackers` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`business_name` text NOT NULL,
	`cid` text,
	`domain` text,
	`address` text,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`grid_size` integer NOT NULL,
	`spacing_km` real NOT NULL,
	`distance_unit` text DEFAULT 'km' NOT NULL,
	`language_code` text NOT NULL,
	`country_code` text NOT NULL,
	`schedule_interval` text DEFAULT 'manual' NOT NULL,
	`next_check_at` text,
	`last_skip_reason` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `local_rank_trackers_project_idx` ON `local_rank_trackers` (`project_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `local_rank_trackers_due_idx` ON `local_rank_trackers` (`next_check_at`);