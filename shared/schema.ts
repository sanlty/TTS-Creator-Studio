import { pgTable, text, serial, integer, boolean, timestamp, jsonb, varchar, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull(), // 'script', 'deck', 'miniature', 'rules', 'game'
  data: jsonb("data").notNull(), // Tool-specific data
  userId: varchar("user_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const scriptTemplates = pgTable("script_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // 'object', 'global', 'ui', 'event'
  code: text("code").notNull(),
  tags: text("tags").array(),
});

export const deckCards = pgTable("deck_cards", {
  id: serial("id").primaryKey(),
  deckId: integer("deck_id").notNull(),
  name: text("name").notNull(),
  imageUrl: text("image_url").notNull(),
  position: integer("position").notNull(),
});

export const miniatures = pgTable("miniatures", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(), // 'character', 'monster', 'npc', 'token'
  scale: text("scale").notNull(),
  imageUrl: text("image_url").notNull(),
  tags: text("tags").array(),
  metadata: jsonb("metadata"),
});

export const gameSessions = pgTable("game_sessions", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  currentPlayer: text("current_player"),
  playerOrder: text("player_order").array(),
  gameState: jsonb("game_state"),
  status: text("status").notNull().default('active'), // 'active', 'waiting', 'completed'
  lastUpdate: timestamp("last_update").defaultNow().notNull(),
});

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for multiple auth providers
export const users = pgTable("users", {
  id: varchar("id").primaryKey().notNull(),
  email: varchar("email").unique(),
  username: varchar("username").unique(),
  password: varchar("password"), // For local auth
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  steamId: varchar("steam_id").unique(), // For Steam auth
  authProvider: varchar("auth_provider").notNull().default("replit"), // 'replit', 'steam', 'local'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schemas
export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertScriptTemplateSchema = createInsertSchema(scriptTemplates).omit({
  id: true,
});

export const insertDeckCardSchema = createInsertSchema(deckCards).omit({
  id: true,
});

export const insertMiniatureSchema = createInsertSchema(miniatures).omit({
  id: true,
});

export const insertGameSessionSchema = createInsertSchema(gameSessions).omit({
  id: true,
  lastUpdate: true,
});

// User schemas for Replit Auth
export const upsertUserSchema = createInsertSchema(users);

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type ScriptTemplate = typeof scriptTemplates.$inferSelect;
export type InsertScriptTemplate = z.infer<typeof insertScriptTemplateSchema>;
export type DeckCard = typeof deckCards.$inferSelect;
export type InsertDeckCard = z.infer<typeof insertDeckCardSchema>;
export type Miniature = typeof miniatures.$inferSelect;
export type InsertMiniature = z.infer<typeof insertMiniatureSchema>;
export type GameSession = typeof gameSessions.$inferSelect;
export type InsertGameSession = z.infer<typeof insertGameSessionSchema>;
