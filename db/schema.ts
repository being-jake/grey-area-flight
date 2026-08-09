import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const scores = sqliteTable("scores", {
  day: text("day").notNull(),
  playerId: text("player_id").notNull(),
  handle: text("handle").notNull(),
  score: integer("score").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (table) => [primaryKey({ columns: [table.day, table.playerId] })]);
