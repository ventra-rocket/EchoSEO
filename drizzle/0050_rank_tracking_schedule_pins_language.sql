DROP INDEX `rank_tracking_configs_project_domain_location_idx`;--> statement-breakpoint
ALTER TABLE `rank_tracking_configs` ADD `schedule_hour` integer;--> statement-breakpoint
ALTER TABLE `rank_tracking_configs` ADD `schedule_minute` integer;--> statement-breakpoint
ALTER TABLE `rank_tracking_configs` ADD `schedule_weekday` integer;--> statement-breakpoint
ALTER TABLE `rank_tracking_configs` ADD `schedule_time_zone` text;--> statement-breakpoint
CREATE UNIQUE INDEX `rank_tracking_configs_project_domain_location_language_idx` ON `rank_tracking_configs` (`project_id`,`domain`,`location_code`,`language_code`);--> statement-breakpoint
ALTER TABLE `rank_tracking_keywords` ADD `pinned_at` text;