CREATE TABLE `scores` (
	`day` text NOT NULL,
	`player_id` text NOT NULL,
	`handle` text NOT NULL,
	`score` integer NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`day`, `player_id`)
);
