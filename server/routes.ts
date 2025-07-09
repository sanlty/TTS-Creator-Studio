import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertScriptTemplateSchema, insertDeckCardSchema, insertMiniatureSchema, insertGameSessionSchema } from "@shared/schema";
import multer from "multer";
import { generateGameContent, generateCardArtwork, generateMiniatureArtwork, generateMapArtwork, refineGameRules, regenerateStory, regenerateRules, syncAssetsWithRules, generateTTSScript, type GameConcept } from "./openai";
import { setupAuth, isAuthenticated } from "./replitAuth";
import axios from "axios";
import { uploadToSteamCloud, uploadGeneratedImageToSteam } from "./steam";
import sharp from "sharp";

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Projects (with user filtering)
  app.get("/api/projects", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const projects = await storage.getProjects(userId);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.get("/api/projects/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const project = await storage.getProject(id);
      if (!project || project.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch project" });
    }
  });

  app.post("/api/projects", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const data = insertProjectSchema.parse({
        ...req.body,
        userId
      });
      const project = await storage.createProject(data);
      res.status(201).json(project);
    } catch (error) {
      res.status(400).json({ message: "Invalid project data" });
    }
  });

  app.put("/api/projects/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const existingProject = await storage.getProject(id);
      if (!existingProject || existingProject.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      const data = insertProjectSchema.partial().parse(req.body);
      const project = await storage.updateProject(id, data);
      res.json(project);
    } catch (error) {
      res.status(400).json({ message: "Invalid project data" });
    }
  });

  app.delete("/api/projects/:id", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const existingProject = await storage.getProject(id);
      if (!existingProject || existingProject.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      const deleted = await storage.deleteProject(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // Script Templates
  app.get("/api/script-templates", async (req, res) => {
    try {
      const category = req.query.category as string;
      const templates = category 
        ? await storage.getScriptTemplatesByCategory(category)
        : await storage.getScriptTemplates();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch script templates" });
    }
  });

  app.post("/api/script-templates", async (req, res) => {
    try {
      const data = insertScriptTemplateSchema.parse(req.body);
      const template = await storage.createScriptTemplate(data);
      res.status(201).json(template);
    } catch (error) {
      res.status(400).json({ message: "Invalid template data" });
    }
  });

  // Deck Cards
  app.get("/api/deck-cards/:deckId", async (req, res) => {
    try {
      const deckId = parseInt(req.params.deckId);
      const cards = await storage.getDeckCards(deckId);
      res.json(cards);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch deck cards" });
    }
  });

  app.post("/api/deck-cards", async (req, res) => {
    try {
      const data = insertDeckCardSchema.parse(req.body);
      const card = await storage.createDeckCard(data);
      res.status(201).json(card);
    } catch (error) {
      res.status(400).json({ message: "Invalid card data" });
    }
  });

  app.delete("/api/deck-cards/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteDeckCard(id);
      if (!deleted) {
        return res.status(404).json({ message: "Card not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete card" });
    }
  });

  // Image Upload
  app.post("/api/upload", upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      // In a real application, you would upload to Imgur or another service
      // For now, we'll return a mock URL
      const mockUrl = `https://example.com/images/${Date.now()}_${req.file.originalname}`;
      
      res.json({ url: mockUrl });
    } catch (error) {
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // Game Wizard image upload endpoint
  app.post('/api/upload-image', upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No image file provided' });
      }

      // Upload to Steam Cloud for TTS compatibility  
      const uploadResult = await uploadToSteamCloud(req.file.buffer, `upload_${Date.now()}.jpg`);
      res.json({ url: uploadResult.url });
    } catch (error) {
      console.error('Image upload error:', error);
      res.status(500).json({ message: 'Failed to upload image' });
    }
  });

  // Image crop endpoint
  app.post('/api/crop-image', async (req, res) => {
    try {
      const { imageUrl, x, y, width, height } = req.body;
      console.log('Crop request:', { imageUrl, x, y, width, height });
      
      const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
      const imageBuffer = Buffer.from(response.data);
      
      // Crop the image and optimize for storage
      const croppedBuffer = await sharp(imageBuffer)
        .extract({ left: Math.round(x), top: Math.round(y), width: Math.round(width), height: Math.round(height) })
        .jpeg({ quality: 80 }) // Use JPEG with compression to reduce size
        .toBuffer();
      
      // Upload to Steam Cloud (with fallback to base64)
      const uploadResult = await uploadToSteamCloud(croppedBuffer, `cropped_${Date.now()}.jpg`);
      
      res.json({ url: uploadResult.url });
    } catch (error) {
      console.error('Image crop error:', error);
      res.status(500).json({ message: 'Failed to crop image' });
    }
  });

  // Image resize endpoint
  app.post('/api/resize-image', async (req, res) => {
    try {
      const { imageUrl, width, height } = req.body;
      console.log('Resize request:', { imageUrl, width, height });
      
      const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
      const imageBuffer = Buffer.from(response.data);
      
      // Resize the image and optimize for storage
      const resizedBuffer = await sharp(imageBuffer)
        .resize(Math.round(width), Math.round(height))
        .jpeg({ quality: 80 }) // Use JPEG with compression to reduce size
        .toBuffer();
      
      // Upload to Steam Cloud (with fallback to base64)
      const uploadResult = await uploadToSteamCloud(resizedBuffer, `resized_${Date.now()}.jpg`);
      
      res.json({ url: uploadResult.url });
    } catch (error) {
      console.error('Image resize error:', error);
      res.status(500).json({ message: 'Failed to resize image' });
    }
  });

  // Miniatures
  app.get("/api/miniatures", async (req, res) => {
    try {
      const miniatures = await storage.getMiniatures();
      res.json(miniatures);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch miniatures" });
    }
  });

  app.get("/api/miniatures/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const miniature = await storage.getMiniature(id);
      if (!miniature) {
        return res.status(404).json({ message: "Miniature not found" });
      }
      res.json(miniature);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch miniature" });
    }
  });

  app.post("/api/miniatures", async (req, res) => {
    try {
      const data = insertMiniatureSchema.parse(req.body);
      const miniature = await storage.createMiniature(data);
      res.status(201).json(miniature);
    } catch (error) {
      res.status(400).json({ message: "Invalid miniature data" });
    }
  });

  app.put("/api/miniatures/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertMiniatureSchema.partial().parse(req.body);
      const miniature = await storage.updateMiniature(id, data);
      if (!miniature) {
        return res.status(404).json({ message: "Miniature not found" });
      }
      res.json(miniature);
    } catch (error) {
      res.status(400).json({ message: "Invalid miniature data" });
    }
  });

  app.delete("/api/miniatures/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteMiniature(id);
      if (!deleted) {
        return res.status(404).json({ message: "Miniature not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete miniature" });
    }
  });

  // Game Sessions
  app.get("/api/game-sessions", async (req, res) => {
    try {
      const sessions = await storage.getGameSessions();
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch game sessions" });
    }
  });

  app.get("/api/game-sessions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const session = await storage.getGameSession(id);
      if (!session) {
        return res.status(404).json({ message: "Game session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch game session" });
    }
  });

  app.post("/api/game-sessions", async (req, res) => {
    try {
      const data = insertGameSessionSchema.parse(req.body);
      const session = await storage.createGameSession(data);
      res.status(201).json(session);
    } catch (error) {
      res.status(400).json({ message: "Invalid session data" });
    }
  });

  app.put("/api/game-sessions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const data = insertGameSessionSchema.partial().parse(req.body);
      const session = await storage.updateGameSession(id, data);
      if (!session) {
        return res.status(404).json({ message: "Game session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(400).json({ message: "Invalid session data" });
    }
  });

  app.delete("/api/game-sessions/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteGameSession(id);
      if (!deleted) {
        return res.status(404).json({ message: "Game session not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete session" });
    }
  });

  // AI Game Creation Wizard Routes
  app.post("/api/ai/generate-game", async (req, res) => {
    try {
      const concept: GameConcept = req.body;
      console.log("Received concept:", concept);
      const content = await generateGameContent(concept);
      console.log("Generated content:", content);
      console.log("Content keys:", Object.keys(content));
      console.log("Story length:", content.story?.length || 0);
      res.json(content);
    } catch (error) {
      console.error("AI generation error:", error);
      res.status(500).json({ message: "Failed to generate game content" });
    }
  });

  app.post("/api/ai/generate-card-art", async (req, res) => {
    try {
      const { cardName, cardDescription, theme } = req.body;
      console.log("Card artwork request:", { cardName, cardDescription, theme });
      const artwork = await generateCardArtwork(cardName, cardDescription, theme);
      
      // Upload generated image to Steam Cloud for TTS compatibility
      const steamUrl = await uploadGeneratedImageToSteam(artwork.url);
      console.log("Card artwork uploaded to Steam Cloud:", steamUrl);
      
      res.json({ ...artwork, url: steamUrl });
    } catch (error) {
      console.error("Card artwork generation error:", error);
      res.status(500).json({ message: "Failed to generate card artwork" });
    }
  });

  app.post("/api/ai/generate-miniature-art", async (req, res) => {
    try {
      const { miniatureName, miniatureDescription, theme } = req.body;
      console.log("Miniature artwork request:", { miniatureName, miniatureDescription, theme });
      const artwork = await generateMiniatureArtwork(miniatureName, miniatureDescription, theme);
      
      // Upload generated image to Steam Cloud for TTS compatibility
      const steamUrl = await uploadGeneratedImageToSteam(artwork.url);
      console.log("Miniature artwork uploaded to Steam Cloud:", steamUrl);
      
      res.json({ ...artwork, url: steamUrl });
    } catch (error) {
      console.error("Miniature artwork generation error:", error);
      res.status(500).json({ message: "Failed to generate miniature artwork" });
    }
  });

  app.post("/api/ai/generate-map-art", async (req, res) => {
    try {
      const { mapName, mapDescription, theme } = req.body;
      console.log("Map artwork request:", { mapName, mapDescription, theme });
      const artwork = await generateMapArtwork(mapName, mapDescription, theme);
      
      // Upload generated image to Steam Cloud for TTS compatibility
      const steamUrl = await uploadGeneratedImageToSteam(artwork.url);
      console.log("Map artwork uploaded to Steam Cloud:", steamUrl);
      
      res.json({ ...artwork, url: steamUrl });
    } catch (error) {
      console.error("Map artwork generation error:", error);
      res.status(500).json({ message: "Failed to generate map artwork" });
    }
  });

  app.post("/api/ai/refine-rules", async (req, res) => {
    try {
      const { currentRules, feedback } = req.body;
      const refinedRules = await refineGameRules(currentRules, feedback);
      res.json({ rules: refinedRules });
    } catch (error) {
      console.error("Rules refinement error:", error);
      res.status(500).json({ message: "Failed to refine game rules" });
    }
  });

  app.post("/api/ai/regenerate-story", async (req, res) => {
    try {
      const { concept, currentStory } = req.body;
      const newStory = await regenerateStory(concept, currentStory);
      res.json({ story: newStory });
    } catch (error) {
      console.error("Story regeneration error:", error);
      res.status(500).json({ message: "Failed to regenerate story" });
    }
  });

  app.post("/api/ai/regenerate-rules", async (req, res) => {
    try {
      const { concept, currentRules } = req.body;
      const result = await regenerateRules(concept, currentRules);
      res.json(result);
    } catch (error) {
      console.error("Rules regeneration error:", error);
      res.status(500).json({ message: "Failed to regenerate rules" });
    }
  });

  app.post("/api/ai/sync-assets", async (req, res) => {
    try {
      const { rules, currentAssets } = req.body;
      const syncedContent = await syncAssetsWithRules(rules, currentAssets);
      res.json(syncedContent);
    } catch (error) {
      console.error("Asset sync error:", error);
      res.status(500).json({ message: "Failed to sync assets with rules" });
    }
  });

  app.post("/api/ai/generate-script", async (req, res) => {
    try {
      const { gameRules, components, concept } = req.body;
      const script = await generateTTSScript(gameRules, components, concept);
      res.json({ script });
    } catch (error) {
      console.error("Script generation error:", error);
      res.status(500).json({ message: "Failed to generate TTS script" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
