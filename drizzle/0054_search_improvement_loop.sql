CREATE TABLE `search_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`project_id` text NOT NULL,
	`page_url` text NOT NULL,
	`query` text NOT NULL,
	`note` text,
	`changed_on` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `search_tasks_project_page_query_idx` ON `search_tasks` (`project_id`,`page_url`,`query`);--> statement-breakpoint
CREATE INDEX `search_tasks_project_created_idx` ON `search_tasks` (`project_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `rank_snapshots` ADD `top_domains` text;--> statement-breakpoint
ALTER TABLE `rank_snapshots` ADD `suspect` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `local_rank_runs` ADD `source` text;