import { 
  projects, scriptTemplates, deckCards, miniatures, gameSessions, users,
  type Project, type InsertProject,
  type ScriptTemplate, type InsertScriptTemplate,
  type DeckCard, type InsertDeckCard,
  type Miniature, type InsertMiniature,
  type GameSession, type InsertGameSession,
  type User, type UpsertUser
} from "@shared/schema";
import { db } from "./db";
import { eq, and } from "drizzle-orm";

export interface IStorage {
  // User operations for multiple auth providers
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createLocalUser(user: UpsertUser): Promise<User>;

  // Projects (with user filtering)
  getProjects(userId?: string): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: number): Promise<boolean>;

  // Script Templates
  getScriptTemplates(): Promise<ScriptTemplate[]>;
  getScriptTemplatesByCategory(category: string): Promise<ScriptTemplate[]>;
  createScriptTemplate(template: InsertScriptTemplate): Promise<ScriptTemplate>;

  // Deck Cards
  getDeckCards(deckId: number): Promise<DeckCard[]>;
  createDeckCard(card: InsertDeckCard): Promise<DeckCard>;
  deleteDeckCard(id: number): Promise<boolean>;

  // Miniatures
  getMiniatures(): Promise<Miniature[]>;
  getMiniature(id: number): Promise<Miniature | undefined>;
  createMiniature(miniature: InsertMiniature): Promise<Miniature>;
  updateMiniature(id: number, miniature: Partial<InsertMiniature>): Promise<Miniature | undefined>;
  deleteMiniature(id: number): Promise<boolean>;

  // Game Sessions
  getGameSessions(): Promise<GameSession[]>;
  getGameSession(id: number): Promise<GameSession | undefined>;
  createGameSession(session: InsertGameSession): Promise<GameSession>;
  updateGameSession(id: number, session: Partial<InsertGameSession>): Promise<GameSession | undefined>;
  deleteGameSession(id: number): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  constructor() {
    // Initialize with default script templates if needed
    this.initializeDefaultTemplates();
  }

  // User operations for Replit Auth
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createLocalUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .returning();
    return user;
  }

  private async initializeDefaultTemplates() {
    // Check if templates already exist
    const existingTemplates = await db.select().from(scriptTemplates).limit(1);
    if (existingTemplates.length > 0) return;

    const defaultTemplates: InsertScriptTemplate[] = [
      {
        name: "Basic Object Script",
        description: "Basic object script with common event handlers",
        category: "object",
        code: `function onLoad()
    -- Initialize object
    print("Object loaded: " .. self.getName())
end

function onObjectPickUp(player_color, picked_up_object)
    log("Object picked up by " .. player_color)
end

function onObjectDrop(player_color, dropped_object)
    log("Object dropped by " .. player_color)
end`,
        tags: ["basic", "object", "events"],
      },
      {
        name: "Global Script Template",
        description: "Global script with game management functions",
        category: "global",
        code: `function onLoad()
    -- Global initialization
    print("Game started")
    setupGame()
end

function setupGame()
    -- Initialize game state
end

function onPlayerChangeColor(player_color)
    log("Player joined: " .. player_color)
end`,
        tags: ["global", "management"],
      },
    ];

    for (const template of defaultTemplates) {
      await db.insert(scriptTemplates).values(template);
    }
  }

  // Projects
  async getProjects(userId?: string): Promise<Project[]> {
    if (userId) {
      return await db.select().from(projects).where(eq(projects.userId, userId));
    }
    return await db.select().from(projects);
  }

  async getProject(id: number): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project;
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db.insert(projects).values(insertProject).returning();
    return project;
  }

  async updateProject(id: number, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const [project] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: number): Promise<boolean> {
    const result = await db.delete(projects).where(eq(projects.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Script Templates
  async getScriptTemplates(): Promise<ScriptTemplate[]> {
    return await db.select().from(scriptTemplates);
  }

  async getScriptTemplatesByCategory(category: string): Promise<ScriptTemplate[]> {
    return await db.select().from(scriptTemplates).where(eq(scriptTemplates.category, category));
  }

  async createScriptTemplate(insertTemplate: InsertScriptTemplate): Promise<ScriptTemplate> {
    const [template] = await db.insert(scriptTemplates).values(insertTemplate).returning();
    return template;
  }

  // Deck Cards
  async getDeckCards(deckId: number): Promise<DeckCard[]> {
    return await db.select().from(deckCards).where(eq(deckCards.deckId, deckId));
  }

  async createDeckCard(insertCard: InsertDeckCard): Promise<DeckCard> {
    const [card] = await db.insert(deckCards).values(insertCard).returning();
    return card;
  }

  async deleteDeckCard(id: number): Promise<boolean> {
    const result = await db.delete(deckCards).where(eq(deckCards.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Miniatures
  async getMiniatures(): Promise<Miniature[]> {
    return await db.select().from(miniatures);
  }

  async getMiniature(id: number): Promise<Miniature | undefined> {
    const [miniature] = await db.select().from(miniatures).where(eq(miniatures.id, id));
    return miniature;
  }

  async createMiniature(insertMiniature: InsertMiniature): Promise<Miniature> {
    const [miniature] = await db.insert(miniatures).values(insertMiniature).returning();
    return miniature;
  }

  async updateMiniature(id: number, updates: Partial<InsertMiniature>): Promise<Miniature | undefined> {
    const [miniature] = await db
      .update(miniatures)
      .set(updates)
      .where(eq(miniatures.id, id))
      .returning();
    return miniature;
  }

  async deleteMiniature(id: number): Promise<boolean> {
    const result = await db.delete(miniatures).where(eq(miniatures.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Game Sessions
  async getGameSessions(): Promise<GameSession[]> {
    return await db.select().from(gameSessions);
  }

  async getGameSession(id: number): Promise<GameSession | undefined> {
    const [session] = await db.select().from(gameSessions).where(eq(gameSessions.id, id));
    return session;
  }

  async createGameSession(insertSession: InsertGameSession): Promise<GameSession> {
    const [session] = await db.insert(gameSessions).values(insertSession).returning();
    return session;
  }

  async updateGameSession(id: number, updates: Partial<InsertGameSession>): Promise<GameSession | undefined> {
    const [session] = await db
      .update(gameSessions)
      .set({ ...updates, lastUpdate: new Date() })
      .where(eq(gameSessions.id, id))
      .returning();
    return session;
  }

  async deleteGameSession(id: number): Promise<boolean> {
    const result = await db.delete(gameSessions).where(eq(gameSessions.id, id));
    return (result.rowCount ?? 0) > 0;
  }
}

export const storage = new DatabaseStorage();