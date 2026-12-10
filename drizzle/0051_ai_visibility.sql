CREATE TABLE `ai_visibility_answers` (
	`id` text PRIMARY KEY NOT NULL,
	`run_id` text NOT NULL,
	`prompt_id` text NOT NULL,
	`engine` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`answer_text` text,
	`model_name` text,
	`error_code` text,
	`collected_at` text,
	FOREIGN KEY (`run_id`) REFERENCES `ai_visibility_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`prompt_id`) REFERENCES `ai_visibility_prompts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_visibility_answers_run_prompt_engine_idx` ON `ai_visibility_answers` (`run_id`,`prompt_id`,`engine`);--> statement-breakpoint
CREATE INDEX `ai_visibility_answers_prompt_idx` ON `ai_visibility_answers` (`prompt_id`);--> statement-breakpoint
CREATE TABLE `ai_visibility_citations` (
	`id` text PRIMARY KEY NOT NULL,
	`answer_id` text NOT NULL,
	`url` text NOT NULL,
	`domain` text NOT NULL,
	`title` text,
	`position` integer NOT NULL,
	FOREIGN KEY (`answer_id`) REFERENCES `ai_visibility_answers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_visibility_citations_answer_idx` ON `ai_visibility_citations` (`answer_id`);--> statement-breakpoint
CREATE TABLE `ai_visibility_mentions` (
	`id` text PRIMARY KEY NOT NULL,
	`answer_id` text NOT NULL,
	`name` text NOT NULL,
	`domain` text NOT NULL,
	`own` integer NOT NULL,
	`mentioned` integer NOT NULL,
	`cited` integer NOT NULL,
	`first_mention` integer,
	FOREIGN KEY (`answer_id`) REFERENCES `ai_visibility_answers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_visibility_mentions_answer_domain_idx` ON `ai_visibility_mentions` (`answer_id`,`domain`);--> statement-breakpoint
CREATE TABLE `ai_visibility_prompts` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`project_id` text NOT NULL,
	`text` text NOT NULL,
	`topic` text,
	`archived` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`tracker_id`) REFERENCES `ai_visibility_trackers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_visibility_prompts_tracker_idx` ON `ai_visibility_prompts` (`tracker_id`);--> statement-breakpoint
CREATE TABLE `ai_visibility_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`tracker_id` text NOT NULL,
	`project_id` text NOT NULL,
	`trigger` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`answers_total` integer NOT NULL,
	`error_code` text,
	`created_at` text NOT NULL,
	`completed_at` text,
	FOREIGN KEY (`tracker_id`) REFERENCES `ai_visibility_trackers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_visibility_runs_project_created_idx` ON `ai_visibility_runs` (`project_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `ai_visibility_runs_one_active_idx` ON `ai_visibility_runs` (`tracker_id`) WHERE "ai_visibility_runs"."status" IN ('queued', 'running');--> statement-breakpoint
CREATE TABLE `ai_visibility_trackers` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`brand_name` text NOT NULL,
	`brand_domain` text NOT NULL,
	`brand_aliases` text NOT NULL,
	`competitors` text NOT NULL,
	`engines` text NOT NULL,
	`web_search_country_code` text,
	`schedule_enabled` integer DEFAULT false NOT NULL,
	`next_check_at` text,
	`last_skip_reason` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ai_visibility_trackers_project_idx` ON `ai_visibility_trackers` (`project_id`);--> statement-breakpoint
CREATE INDEX `ai_visibility_trackers_due_idx` ON `ai_visibility_trackers` (`schedule_enabled`,`next_check_at`);