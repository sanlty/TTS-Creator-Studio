import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertScriptTemplateSchema, insertDeckCardSchema, insertMiniatureSchema, insertGameSessionSchema } from "@shared/schema";
import multer from "multer";
import { generateGameContent, generateCardArtwork, generateMiniatureArtwork, generateMapArtwork, refineGameRules, regenerateStory, regenerateRules, syncAssetsWithRules, generateTTSScript, type GameConcept } from "./openai";
import { setupAuth, isAuthenticated } from "./replitAuth";
import axios from "axios";
import { uploadToSteamCloud, uploadGeneratedImageToSteam, uploadToSteamWorkshop, type WorkshopUploadParams } from "./steam";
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

  // TTS Plugin Export
  app.post('/api/export-tts-plugin', async (req, res) => {
    try {
      const {
        concept,
        generatedContent,
        editableRules,
        editableStory,
        generatedScript,
        cardArtwork,
        miniatureArtwork,
        mapArtwork,
        selectedCards,
        selectedMiniatures,
        selectedMaps
      } = req.body;

      console.log("Exporting TTS Plugin for:", concept.genre, concept.theme);

      // Create plugin package with all game data
      const pluginData = {
        gameInfo: {
          name: `${concept.genre} - ${concept.theme}`,
          description: concept.description,
          playerCount: concept.playerCount,
          duration: concept.duration,
          complexity: concept.complexity,
          genre: concept.genre,
          theme: concept.theme,
          mechanics: concept.mechanics
        },
        rules: editableRules,
        story: editableStory,
        script: generatedScript,
        components: {
          cards: selectedCards.map((cardName: string) => ({
            name: cardName,
            artwork: cardArtwork[cardName] || null,
            details: generatedContent?.cardIdeas?.find((card: any) => card.name === cardName)
          })),
          miniatures: selectedMiniatures.map((miniatureName: string) => ({
            name: miniatureName,
            artwork: miniatureArtwork[miniatureName] || null,
            details: generatedContent?.miniatureIdeas?.find((mini: any) => mini.name === miniatureName)
          })),
          maps: selectedMaps.map((mapName: string) => ({
            name: mapName,
            artwork: mapArtwork[mapName] || null,
            details: generatedContent?.mapIdeas?.find((map: any) => map.name === mapName)
          }))
        },
        timestamp: new Date().toISOString()
      };

      // Create a proper TTS save file format
      const ttsSaveFile = {
        SaveName: `${concept.genre} - ${concept.theme}`,
        GameMode: "Tabletop",
        Date: new Date().toISOString(),
        Table: "Table_None",
        Sky: "Default",
        Note: editableStory || concept.description,
        Rules: editableRules || "",
        PlayerTurn: "",
        LuaScript: generatedScript || "-- Generated by TTS Creator Studio",
        LuaScriptState: JSON.stringify({
          gameData: pluginData,
          assetUrls: {
            cards: cardArtwork,
            miniatures: miniatureArtwork,
            maps: mapArtwork
          }
        }),
        XmlUI: "",
        CustomUIAssets: [],
        DecalPallet: [],
        Decals: [],
        VectorLines: [],
        ObjectStates: [
          // Game Board
          {
            GUID: "aabbcc",
            Name: "Custom_Tile",
            Transform: {
              posX: 0,
              posY: 1,
              posZ: 0,
              rotX: 0,
              rotY: 0,
              rotZ: 0,
              scaleX: 10,
              scaleY: 1,
              scaleZ: 10
            },
            Nickname: "Game Board",
            Description: `${concept.genre} - ${concept.theme} game board`,
            ColorDiffuse: { r: 0.7, g: 0.7, b: 0.7 },
            CustomImage: {
              ImageURL: Object.values(mapArtwork)[0] || "https://steamuserimages-a.akamaihd.net/ugc/1626320456298071819/4B66D7FA4E2B7DE5951B8FF3E842D7E8FCC8D95A/",
              ImageSecondaryURL: "",
              WidthScale: 0
            },
            Locked: false,
            Grid: true,
            Snap: true,
            Autoraise: true,
            Sticky: true,
            Tooltip: true,
            GridProjection: false,
            HideWhenFaceDown: false,
            Hands: false,
            LuaScript: "",
            LuaScriptState: "",
            XmlUI: ""
          },
          // Create card decks based on component list
          ...Object.entries(generatedContent?.componentList?.decks || []).map((deckEntry: any, deckIndex: number) => {
            const [deckName, deckData] = deckEntry;
            return {
              GUID: `deck${deckIndex.toString().padStart(3, '0')}`,
              Name: "DeckCustom",
              Transform: {
                posX: -5 + (deckIndex * 3),
                posY: 2,
                posZ: 5,
                rotX: 0,
                rotY: 180,
                rotZ: 180,
                scaleX: 1,
                scaleY: 1,
                scaleZ: 1
              },
              Nickname: deckName,
              Description: `${deckName} - ${deckData.cards?.length || 0} cards`,
              ColorDiffuse: { r: 1, g: 1, b: 1 },
              DeckIDs: deckData.cards?.map((_: any, cardIndex: number) => 100 + (deckIndex * 100) + cardIndex) || [100],
              CustomDeck: {
                [`${deckIndex + 1}`]: {
                  FaceURL: cardArtwork[deckData.cards?.[0]?.name] || "https://steamuserimages-a.akamaihd.net/ugc/1626320456298071819/4B66D7FA4E2B7DE5951B8FF3E842D7E8FCC8D95A/",
                  BackURL: "https://steamuserimages-a.akamaihd.net/ugc/1626320456298071819/4B66D7FA4E2B7DE5951B8FF3E842D7E8FCC8D95A/",
                  NumWidth: 1,
                  NumHeight: 1,
                  BackIsHidden: true,
                  UniqueBack: false
                }
              },
              Locked: false,
              Grid: true,
              Snap: true,
              Autoraise: true,
              Sticky: true,
              Tooltip: true,
              GridProjection: false,
              HideWhenFaceDown: false,
              Hands: false,
              SidewaysCard: false,
              LuaScript: "",
              LuaScriptState: "",
              XmlUI: "",
              ContainedObjects: deckData.cards?.map((card: any, cardIndex: number) => ({
                GUID: `card${deckIndex}${cardIndex.toString().padStart(2, '0')}`,
                Name: "Card",
                Transform: {
                  posX: 0,
                  posY: 0,
                  posZ: 0,
                  rotX: 0,
                  rotY: 180,
                  rotZ: 180,
                  scaleX: 1,
                  scaleY: 1,
                  scaleZ: 1
                },
                Nickname: card.name,
                Description: generatedContent?.cardIdeas?.find((idea: any) => idea.name === card.name)?.description || "",
                ColorDiffuse: { r: 1, g: 1, b: 1 },
                CardID: 100 + (deckIndex * 100) + cardIndex,
                Locked: false,
                Grid: true,
                Snap: true,
                Autoraise: true,
                Sticky: true,
                Tooltip: true,
                GridProjection: false,
                HideWhenFaceDown: false,
                Hands: false,
                SidewaysCard: false,
                LuaScript: "",
                LuaScriptState: "",
                XmlUI: ""
              })) || []
            };
          }),
          // Miniatures
          ...selectedMiniatures.map((miniatureName: string, miniIndex: number) => ({
            GUID: `mini${miniIndex.toString().padStart(3, '0')}`,
            Name: "Custom_Model",
            Transform: {
              posX: miniIndex * 2 - selectedMiniatures.length,
              posY: 2,
              posZ: -3,
              rotX: 0,
              rotY: 0,
              rotZ: 0,
              scaleX: 1,
              scaleY: 1,
              scaleZ: 1
            },
            Nickname: miniatureName,
            Description: generatedContent?.miniatureIdeas?.find((idea: any) => idea.name === miniatureName)?.description || "",
            ColorDiffuse: { r: 1, g: 1, b: 1 },
            CustomMesh: {
              MeshURL: miniatureArtwork[miniatureName] || "https://steamuserimages-a.akamaihd.net/ugc/1626320456298071819/4B66D7FA4E2B7DE5951B8FF3E842D7E8FCC8D95A/",
              DiffuseURL: miniatureArtwork[miniatureName] || "https://steamuserimages-a.akamaihd.net/ugc/1626320456298071819/4B66D7FA4E2B7DE5951B8FF3E842D7E8FCC8D95A/",
              MaterialIndex: 0,
              TypeIndex: 0,
              CastShadows: true
            },
            Locked: false,
            Grid: true,
            Snap: true,
            Autoraise: true,
            Sticky: true,
            Tooltip: true,
            GridProjection: false,
            HideWhenFaceDown: false,
            Hands: false,
            LuaScript: "",
            LuaScriptState: "",
            XmlUI: ""
          }))
        ],
        TabStates: {},
        CameraStates: [],
        VersionNumber: "14.7.1"
      };

      // Create a comprehensive package with both save file and documentation
      const ttsPackage = {
        // TTS Save File (main file to import into TTS)
        ttsSaveFile: ttsSaveFile,
        
        // Separate script file for manual setup
        globalScript: generatedScript,
        
        // Documentation
        rulesDocument: `# ${pluginData.gameInfo.name}\n\n## Game Overview\n${concept.description}\n\n**Players:** ${concept.playerCount}\n**Duration:** ${concept.duration}\n**Complexity:** ${concept.complexity}\n\n## Story\n${editableStory}\n\n## Rules\n${editableRules}\n\n## Components\n### Cards (${selectedCards.length})\n${selectedCards.map((name: string) => `- ${name}`).join('\n')}\n\n### Miniatures (${selectedMiniatures.length})\n${selectedMiniatures.map((name: string) => `- ${name}`).join('\n')}\n\n### Maps (${selectedMaps.length})\n${selectedMaps.map((name: string) => `- ${name}`).join('\n')}`,
        
        // Installation guide updated for save file
        installationGuide: `# TTS Installation Guide for ${pluginData.gameInfo.name}\n\n## Method 1: Save File Import (Recommended)\n1. Download the complete package\n2. Extract the ttsSaveFile.json\n3. Open Tabletop Simulator\n4. Go to Games > Saved Games > Import\n5. Select the ttsSaveFile.json\n6. Load the game!\n\n## Method 2: Manual Script Setup\n1. Create a new game in TTS\n2. Press ~ to open the scripting console\n3. Copy and paste the Global Script content\n4. Press Play to execute the script\n\n## Game Components\n- All artwork URLs are embedded in the save file\n- Game state is automatically managed by the script\n- Use the in-game UI for game actions\n\n## Support\nThis game was generated using TTS Creator Studio with AI assistance.`,
        
        // Component data for reference
        gameData: pluginData
      };

      // Create the TTS save file as the main download
      const saveFileJson = JSON.stringify(ttsSaveFile, null, 2);
      
      // Create base64 data URL for the TTS save file
      const saveFileBuffer = Buffer.from(saveFileJson, 'utf8');
      const saveFileBase64 = saveFileBuffer.toString('base64');
      const saveFileDataUrl = `data:application/json;base64,${saveFileBase64}`;

      res.json({
        success: true,
        downloadUrl: saveFileDataUrl,
        filename: `${concept.genre.replace(/\s+/g, '_')}_${concept.theme.replace(/\s+/g, '_')}_TTS_Save.json`,
        size: saveFileJson.length,
        fileType: "TTS Save File",
        instructions: "Import this file directly into Tabletop Simulator via Games > Saved Games > Import",
        componentCount: {
          cards: selectedCards.length,
          miniatures: selectedMiniatures.length,
          maps: selectedMaps.length,
          totalAssets: Object.keys(cardArtwork).length + Object.keys(miniatureArtwork).length + Object.keys(mapArtwork).length
        },
        // Also provide the complete package data for reference
        additionalFiles: {
          globalScript: generatedScript,
          rules: editableRules,
          story: editableStory,
          installationGuide: ttsPackage.installationGuide
        }
      });

    } catch (error: any) {
      console.error("TTS Plugin export error:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to export TTS plugin",
        error: error?.message || "Unknown error"
      });
    }
  });

  // Steam Workshop Upload
  app.post('/api/upload-to-steam-workshop', isAuthenticated, async (req, res) => {
    try {
      const {
        concept,
        generatedContent,
        editableRules,
        editableStory,
        generatedScript,
        cardArtwork,
        miniatureArtwork,
        mapArtwork,
        selectedCards,
        selectedMiniatures,
        selectedMaps,
        visibility = 2, // Default to private
        customDescription
      } = req.body;

      console.log("Uploading to Steam Workshop for:", concept.genre, concept.theme);

      // Create comprehensive game description
      const description = customDescription || `
${concept.description}

**Game Details:**
- Genre: ${concept.genre}
- Theme: ${concept.theme}
- Players: ${concept.playerCount}
- Duration: ${concept.duration}
- Complexity: ${concept.complexity}

**Components:**
- ${selectedCards.length} Cards
- ${selectedMiniatures.length} Miniatures
- ${selectedMaps.length} Maps

**Story:**
${editableStory}

Generated using TTS Creator Studio - AI-powered game creation platform.
      `.trim();

      // Create workshop upload parameters
      const uploadParams: WorkshopUploadParams = {
        title: `${concept.genre} - ${concept.theme}`,
        description: description,
        visibility: parseInt(visibility),
        tags: [
          'AI Generated',
          'TTS Creator Studio',
          concept.genre.replace(/\s+/g, ''),
          concept.theme.replace(/\s+/g, ''),
          ...concept.mechanics.slice(0, 3) // Include first 3 mechanics as tags
        ],
        content: {
          script: generatedScript || "-- No script generated",
          gameData: {
            concept,
            rules: editableRules,
            story: editableStory,
            components: {
              cards: selectedCards.map((cardName: string) => ({
                name: cardName,
                // Only include HTTP URLs, not base64 data
                artwork: cardArtwork[cardName]?.startsWith('http') ? cardArtwork[cardName] : null,
                details: generatedContent?.cardIdeas?.find((card: any) => card.name === cardName)
              })),
              miniatures: selectedMiniatures.map((miniatureName: string) => ({
                name: miniatureName,
                artwork: miniatureArtwork[miniatureName]?.startsWith('http') ? miniatureArtwork[miniatureName] : null,
                details: generatedContent?.miniatureIdeas?.find((mini: any) => mini.name === miniatureName)
              })),
              maps: selectedMaps.map((mapName: string) => ({
                name: mapName,
                artwork: mapArtwork[mapName]?.startsWith('http') ? mapArtwork[mapName] : null,
                details: generatedContent?.mapIdeas?.find((map: any) => map.name === mapName)
              }))
            }
          }
        }
      };

      // Upload to Steam Workshop
      const result = await uploadToSteamWorkshop(uploadParams);

      if (result.success) {
        res.json({
          success: true,
          workshopUrl: result.workshopUrl,
          publishedFileId: result.publishedFileId,
          message: "Successfully uploaded to Steam Workshop!"
        });
      } else {
        // Provide more specific error messages
        let errorMessage = result.error || "Unknown error occurred";
        let statusCode = 400;
        
        if (errorMessage.includes('413') || errorMessage.includes('too large')) {
          errorMessage = "Game data is too large for Steam Workshop upload. Please reduce content size.";
          statusCode = 413;
        } else if (errorMessage.includes('Steam API key')) {
          errorMessage = "Steam API key not configured properly.";
          statusCode = 500;
        }
        
        res.status(statusCode).json({
          success: false,
          error: errorMessage,
          message: "Failed to upload to Steam Workshop"
        });
      }

    } catch (error: any) {
      console.error("Steam Workshop upload error:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to upload to Steam Workshop",
        error: error?.message || "Unknown error"
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
