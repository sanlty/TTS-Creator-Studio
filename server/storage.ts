import { 
  projects, scriptTemplates, deckCards, miniatures, gameSessions,
  type Project, type InsertProject,
  type ScriptTemplate, type InsertScriptTemplate,
  type DeckCard, type InsertDeckCard,
  type Miniature, type InsertMiniature,
  type GameSession, type InsertGameSession
} from "@shared/schema";

export interface IStorage {
  // Projects
  getProjects(): Promise<Project[]>;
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

export class MemStorage implements IStorage {
  private projects: Map<number, Project>;
  private scriptTemplates: Map<number, ScriptTemplate>;
  private deckCards: Map<number, DeckCard>;
  private miniatures: Map<number, Miniature>;
  private gameSessions: Map<number, GameSession>;
  private currentId: number;

  constructor() {
    this.projects = new Map();
    this.scriptTemplates = new Map();
    this.deckCards = new Map();
    this.miniatures = new Map();
    this.gameSessions = new Map();
    this.currentId = 1;

    // Initialize with default script templates
    this.initializeDefaultTemplates();
  }

  private initializeDefaultTemplates() {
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
        tags: ["basic", "object", "events"]
      },
      {
        name: "Global Game Setup",
        description: "Global script for game initialization and management",
        category: "global",
        code: `function onLoad()
    -- Game setup
    print("Game loaded successfully!")
    setupGame()
end

function setupGame()
    -- Initialize game state
    local players = getSeatedPlayers()
    for _, player_color in ipairs(players) do
        print("Player seated: " .. player_color)
    end
end

function onPlayerTurnStart(player_color, previous_player_color)
    print("Turn started for: " .. player_color)
end

function onPlayerTurnEnd(player_color, next_player_color)
    print("Turn ended for: " .. player_color)
end`,
        tags: ["global", "setup", "turns"]
      },
      {
        name: "Custom UI Button",
        description: "Create interactive UI buttons",
        category: "ui",
        code: `function onLoad()
    createButton({
        click_function = "buttonClick",
        function_owner = self,
        label = "Click Me",
        position = {0, 0.2, 0},
        width = 800,
        height = 400,
        font_size = 200
    })
end

function buttonClick(obj, color, alt_click)
    print("Button clicked by " .. color)
    -- Add your button logic here
end`,
        tags: ["ui", "button", "interaction"]
      },
      {
        name: "Card Deck Setup",
        description: "Setup and manage card decks",
        category: "object",
        code: `function onLoad()
    -- Deck setup
    if self.tag == "Deck" then
        print("Deck loaded with " .. #self.getObjects() .. " cards")
    end
end

function onObjectPickUp(player_color, picked_up_object)
    if picked_up_object == self then
        print("Deck picked up by " .. player_color)
    end
end

function dealCards(player_color, count)
    if self.tag == "Deck" then
        for i = 1, count do
            local card = self.takeObject()
            if card then
                card.deal(1, player_color)
            end
        end
    end
end`,
        tags: ["deck", "cards", "dealing"]
      }
    ];

    defaultTemplates.forEach(template => {
      this.createScriptTemplate(template);
    });
  }

  // Projects
  async getProjects(): Promise<Project[]> {
    return Array.from(this.projects.values());
  }

  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const id = this.currentId++;
    const now = new Date();
    const project: Project = {
      ...insertProject,
      id,
      createdAt: now,
      updatedAt: now,
    };
    this.projects.set(id, project);
    return project;
  }

  async updateProject(id: number, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const project = this.projects.get(id);
    if (!project) return undefined;

    const updatedProject: Project = {
      ...project,
      ...updates,
      updatedAt: new Date(),
    };
    this.projects.set(id, updatedProject);
    return updatedProject;
  }

  async deleteProject(id: number): Promise<boolean> {
    return this.projects.delete(id);
  }

  // Script Templates
  async getScriptTemplates(): Promise<ScriptTemplate[]> {
    return Array.from(this.scriptTemplates.values());
  }

  async getScriptTemplatesByCategory(category: string): Promise<ScriptTemplate[]> {
    return Array.from(this.scriptTemplates.values()).filter(t => t.category === category);
  }

  async createScriptTemplate(insertTemplate: InsertScriptTemplate): Promise<ScriptTemplate> {
    const id = this.currentId++;
    const template: ScriptTemplate = { ...insertTemplate, id };
    this.scriptTemplates.set(id, template);
    return template;
  }

  // Deck Cards
  async getDeckCards(deckId: number): Promise<DeckCard[]> {
    return Array.from(this.deckCards.values()).filter(card => card.deckId === deckId);
  }

  async createDeckCard(insertCard: InsertDeckCard): Promise<DeckCard> {
    const id = this.currentId++;
    const card: DeckCard = { ...insertCard, id };
    this.deckCards.set(id, card);
    return card;
  }

  async deleteDeckCard(id: number): Promise<boolean> {
    return this.deckCards.delete(id);
  }

  // Miniatures
  async getMiniatures(): Promise<Miniature[]> {
    return Array.from(this.miniatures.values());
  }

  async getMiniature(id: number): Promise<Miniature | undefined> {
    return this.miniatures.get(id);
  }

  async createMiniature(insertMiniature: InsertMiniature): Promise<Miniature> {
    const id = this.currentId++;
    const miniature: Miniature = { ...insertMiniature, id };
    this.miniatures.set(id, miniature);
    return miniature;
  }

  async updateMiniature(id: number, updates: Partial<InsertMiniature>): Promise<Miniature | undefined> {
    const miniature = this.miniatures.get(id);
    if (!miniature) return undefined;

    const updatedMiniature: Miniature = { ...miniature, ...updates };
    this.miniatures.set(id, updatedMiniature);
    return updatedMiniature;
  }

  async deleteMiniature(id: number): Promise<boolean> {
    return this.miniatures.delete(id);
  }

  // Game Sessions
  async getGameSessions(): Promise<GameSession[]> {
    return Array.from(this.gameSessions.values());
  }

  async getGameSession(id: number): Promise<GameSession | undefined> {
    return this.gameSessions.get(id);
  }

  async createGameSession(insertSession: InsertGameSession): Promise<GameSession> {
    const id = this.currentId++;
    const session: GameSession = {
      ...insertSession,
      id,
      lastUpdate: new Date(),
    };
    this.gameSessions.set(id, session);
    return session;
  }

  async updateGameSession(id: number, updates: Partial<InsertGameSession>): Promise<GameSession | undefined> {
    const session = this.gameSessions.get(id);
    if (!session) return undefined;

    const updatedSession: GameSession = {
      ...session,
      ...updates,
      lastUpdate: new Date(),
    };
    this.gameSessions.set(id, updatedSession);
    return updatedSession;
  }

  async deleteGameSession(id: number): Promise<boolean> {
    return this.gameSessions.delete(id);
  }
}

export const storage = new MemStorage();
