import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertProjectSchema, insertScriptTemplateSchema, insertDeckCardSchema, insertMiniatureSchema, insertGameSessionSchema } from "@shared/schema";
import multer from "multer";
import { generateGameContent, generateCardArtwork, generateMiniatureArtwork, generateMapArtwork, generateCardFrame, refineGameRules, regenerateStory, regenerateRules, syncAssetsWithRules, generateTTSScript, type GameConcept } from "./openai";
import { setupMultiAuth, isAuthenticated } from "./multiAuth";
import axios from "axios";
import { uploadToSteamCloud, uploadGeneratedImageToSteam, uploadToSteamWorkshop, type WorkshopUploadParams } from "./steam";
import { generateMultiple3DModels, generateMultiple3DModelsWithSaving, generateImageTo3D, type Generate3DModelsRequest } from "./meshy";
import sharp from "sharp";

// Compress base64 images to reduce TTS file size
async function compressBase64Image(base64String: string, quality: number = 0.3): Promise<string> {
  try {
    // Extract the base64 data
    const base64Data = base64String.split(',')[1];
    const buffer = Buffer.from(base64Data, 'base64');
    
    // Compress using sharp
    const compressedBuffer = await sharp(buffer)
      .jpeg({ quality: Math.round(quality * 100), progressive: true })
      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
      .toBuffer();
    
    // Convert back to base64
    const compressedBase64 = compressedBuffer.toString('base64');
    return `data:image/jpeg;base64,${compressedBase64}`;
  } catch (error) {
    console.error('Error compressing image:', error);
    return base64String; // Return original if compression fails
  }
}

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
  // Multi-provider auth middleware
  await setupMultiAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      let userId;
      
      // Handle different auth providers with fallback for legacy sessions
      if (req.user.authProvider === "replit" || (!req.user.authProvider && req.user.claims)) {
        userId = req.user.claims.sub;
      } else if (req.user.authProvider === "steam") {
        userId = `steam_${req.user.steamId}`;
      } else if (req.user.authProvider === "local") {
        userId = req.user.userId;
      } else {
        throw new Error("Unknown auth provider");
      }
      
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
      let userId;
      
      // Handle different auth providers with fallback for legacy sessions
      if (req.user.authProvider === "replit" || (!req.user.authProvider && req.user.claims)) {
        userId = req.user.claims.sub;
      } else if (req.user.authProvider === "steam") {
        userId = `steam_${req.user.steamId}`;
      } else if (req.user.authProvider === "local") {
        userId = req.user.userId;
      }
      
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

  // Save As - creates a new project with a new name
  app.post("/api/projects/:id/save-as", isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user.claims.sub;
      const { name } = req.body;
      
      if (!name || name.trim() === '') {
        return res.status(400).json({ message: "Project name is required" });
      }
      
      const existingProject = await storage.getProject(id);
      if (!existingProject || existingProject.userId !== userId) {
        return res.status(404).json({ message: "Project not found" });
      }
      
      // Create new project with the same data but different name
      const newProjectData = insertProjectSchema.parse({
        name: name.trim(),
        description: existingProject.description,
        type: existingProject.type,
        data: existingProject.data,
        userId: userId
      });
      
      const newProject = await storage.createProject(newProjectData);
      res.status(201).json(newProject);
    } catch (error) {
      console.error("Save As error:", error);
      res.status(500).json({ message: "Failed to save project as new version" });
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

  // Image crop endpoint - Enhanced with ImgBB-focused approach
  app.post('/api/crop-image', async (req, res) => {
    try {
      const { imageUrl, x, y, width, height } = req.body;
      console.log('Crop request:', { imageUrl, x, y, width, height });
      
      let imageBuffer;
      
      // Smart Imgur URL detection with alternative fetch methods
      if (imageUrl.includes('imgur.com') || imageUrl.includes('i.imgur.com')) {
        console.log('Detected Imgur URL, trying alternative fetch methods...');
        
        let fetchSuccess = false;
        
        // Method 1: Try direct fetch with minimal headers
        try {
          const response = await axios.get(imageUrl, { 
            responseType: 'arraybuffer',
            timeout: 8000,
            headers: {
              'User-Agent': 'curl/7.68.0',
              'Accept': '*/*'
            }
          });
          imageBuffer = Buffer.from(response.data);
          console.log('Direct fetch successful');
          fetchSuccess = true;
        } catch (directError: any) {
          console.log('Direct fetch failed:', directError.response?.status || directError.code);
        }
        
        // Method 2: Use CORS proxy if direct failed
        if (!fetchSuccess) {
          try {
            const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(imageUrl)}`;
            console.log('Trying CORS proxy...');
            
            const proxyResponse = await axios.get(proxyUrl, { 
              responseType: 'arraybuffer',
              timeout: 15000,
              headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; ImageProcessor/1.0)',
                'Accept': 'image/*'
              }
            });
            
            imageBuffer = Buffer.from(proxyResponse.data);
            
            // Check if proxy returned HTML instead of image data
            const bufferStart = imageBuffer.subarray(0, 100).toString();
            if (bufferStart.includes('<html>') || bufferStart.includes('<!DOCTYPE')) {
              throw new Error('Proxy returned HTML instead of image data');
            }
            
            console.log('CORS proxy fetch successful');
            fetchSuccess = true;
          } catch (proxyError) {
            console.log('CORS proxy failed:', proxyError);
          }
        }
        
        if (!fetchSuccess) {
          throw new Error('All fetch methods failed for Imgur URL');
        }
      } else {
        // For non-Imgur URLs, use standard fetch
        const response = await axios.get(imageUrl, { 
          responseType: 'arraybuffer',
          timeout: 15000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'image/*'
          }
        });
        imageBuffer = Buffer.from(response.data);
      }
      
      // Crop the image and optimize for storage
      const croppedBuffer = await sharp(imageBuffer)
        .extract({ left: Math.round(x), top: Math.round(y), width: Math.round(width), height: Math.round(height) })
        .jpeg({ quality: 80 }) // Use JPEG with compression to reduce size
        .toBuffer();
      
      // Upload to ImgBB for reliable hosting
      const { uploadToImgBB } = await import('./steam');
      const uploadResult = await uploadToImgBB(croppedBuffer);
      
      res.json({ url: uploadResult.url });
    } catch (error: any) {
      console.error('Image crop error:', error);
      
      let errorMessage = 'Failed to crop image';
      if (error.response?.status === 429) {
        errorMessage = 'Image service is temporarily unavailable due to rate limits. Please try again in a few minutes.';
      } else if (error.code === 'ENOTFOUND') {
        errorMessage = 'Could not connect to image service. Please check your internet connection.';
      } else if (error.message.includes('All fetch methods failed')) {
        errorMessage = 'Unable to access the image due to hosting restrictions. Please try uploading a new image.';
      }
      
      res.status(500).json({ message: errorMessage });
    }
  });

  // Image resize endpoint - Using CORS proxy for Imgur URLs
  app.post('/api/resize-image', async (req, res) => {
    try {
      const { imageUrl, width, height } = req.body;
      console.log('Resize request:', { imageUrl, width, height });
      
      let imageBuffer;
      
      // Check if this is an Imgur URL that might be rate limited
      if (imageUrl.includes('imgur.com') || imageUrl.includes('i.imgur.com')) {
        console.log('Detected Imgur URL, using CORS proxy directly...');
        
        // Use CORS proxy immediately for Imgur URLs to bypass rate limits
        const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(imageUrl)}`;
        console.log('Fetching via CORS proxy:', proxyUrl);
        
        const proxyResponse = await axios.get(proxyUrl, { 
          responseType: 'arraybuffer',
          timeout: 20000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; ImageProcessor/1.0)',
            'Accept': 'image/*'
          }
        });
        imageBuffer = Buffer.from(proxyResponse.data);
        console.log('Successfully fetched Imgur image via CORS proxy');
        
        // Validate the image buffer and convert to standard format
        try {
          // Test if Sharp can process this buffer and convert to JPEG if needed
          imageBuffer = await sharp(imageBuffer)
            .jpeg({ quality: 95 }) // Convert to JPEG to ensure compatibility
            .toBuffer();
          console.log('Image buffer validated and converted to JPEG format');
        } catch (sharpError) {
          console.error('Sharp validation failed:', sharpError);
          throw new Error('Invalid image format received from proxy');
        }
      } else {
        // For non-Imgur URLs, use standard fetch
        const response = await axios.get(imageUrl, { 
          responseType: 'arraybuffer',
          timeout: 15000,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'image/*'
          }
        });
        imageBuffer = Buffer.from(response.data);
      }
      
      // Resize the image and optimize for storage
      const resizedBuffer = await sharp(imageBuffer)
        .resize(Math.round(width), Math.round(height))
        .jpeg({ quality: 80 }) // Use JPEG with compression to reduce size
        .toBuffer();
      
      // Upload to ImgBB for reliable hosting
      const { uploadToImgBB } = await import('./steam');
      const uploadResult = await uploadToImgBB(resizedBuffer);
      
      res.json({ url: uploadResult.url });
    } catch (error: any) {
      console.error('Image resize error:', error);
      
      let errorMessage = 'Failed to resize image';
      if (error.response?.status === 429) {
        errorMessage = 'Image service is temporarily unavailable due to rate limits. Please try again in a few minutes.';
      } else if (error.code === 'ENOTFOUND') {
        errorMessage = 'Could not connect to image service. Please check your internet connection.';
      } else if (error.message.includes('proxy failed')) {
        errorMessage = 'Unable to access the image due to hosting restrictions. Please try uploading a new image.';
      }
      
      res.status(500).json({ message: errorMessage });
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

  app.post("/api/ai/generate-card-frame", async (req, res) => {
    try {
      const { cardName, cardDescription, theme, cardType, frameColor } = req.body;
      console.log("Card frame request:", { cardName, cardDescription, theme, cardType, frameColor });
      const frame = await generateCardFrame(cardName, cardDescription, theme, cardType, frameColor);
      
      // CSS-based frames don't need Steam upload
      res.json(frame);
    } catch (error) {
      console.error("Card frame generation error:", error);
      res.status(500).json({ message: "Failed to generate card frame" });
    }
  });

  app.post("/api/finalize-card", isAuthenticated, async (req, res) => {
    try {
      const { cardName, cardArtwork, cardFrame, cardDescription, cardType, theme } = req.body;
      console.log("=== CARD FINALIZATION START ===");
      console.log("Card finalization request:", { cardName, cardType, theme });
      console.log("Raw request body keys:", Object.keys(req.body));
      console.log("cardArtwork:", cardArtwork);
      console.log("cardFrame:", cardFrame);
      console.log("cardDescription:", cardDescription);
      console.log("Has frame:", !!cardFrame);
      
      let finalArtworkUrl;
      
      // If there's a frame, composite it with the artwork
      if (cardFrame) {
        console.log("Compositing card with frame for:", cardName);
        console.log("Artwork URL:", cardArtwork);
        console.log("Frame URL:", cardFrame);
        console.log("Frame URL type:", typeof cardFrame);
        console.log("Frame URL starts with data:", cardFrame?.startsWith?.('data:'));
        
        // Download both images with better error handling
        let artworkBuffer, frameBuffer;
        
        try {
          if (cardArtwork.startsWith('data:')) {
            // Handle data URLs
            const base64Data = cardArtwork.split(',')[1];
            artworkBuffer = Buffer.from(base64Data, 'base64');
          } else {
            const artworkResponse = await fetch(cardArtwork);
            if (!artworkResponse.ok) {
              throw new Error(`Failed to fetch artwork: ${artworkResponse.status}`);
            }
            artworkBuffer = Buffer.from(await artworkResponse.arrayBuffer());
          }
        } catch (error) {
          console.error("Error fetching artwork:", error);
          throw new Error(`Failed to fetch card artwork: ${error.message}`);
        }
        
        try {
          if (cardFrame.startsWith('data:')) {
            // Handle data URLs
            const base64Data = cardFrame.split(',')[1];
            frameBuffer = Buffer.from(base64Data, 'base64');
          } else if (cardFrame.startsWith('css-frame:')) {
            // Handle CSS-based frames - generate a simple colored border
            const frameData = JSON.parse(cardFrame.replace('css-frame:', ''));
            const color = frameData.color || '#8B5CF6';
            
            // Create a simple frame as SVG
            const frameSvg = `
              <svg width="350" height="490" xmlns="http://www.w3.org/2000/svg">
                <rect width="350" height="490" fill="transparent" stroke="${color}" stroke-width="8" rx="12"/>
                <rect x="8" y="8" width="334" height="474" fill="transparent" stroke="${color}" stroke-width="4" rx="8"/>
              </svg>
            `;
            frameBuffer = Buffer.from(frameSvg);
          } else {
            const frameResponse = await fetch(cardFrame);
            if (!frameResponse.ok) {
              throw new Error(`Failed to fetch frame: ${frameResponse.status}`);
            }
            frameBuffer = Buffer.from(await frameResponse.arrayBuffer());
          }
        } catch (error) {
          console.error("Error fetching frame:", error);
          throw new Error(`Failed to fetch card frame: ${error.message}`);
        }
        
        // Composite the images using Sharp
        const sharp = (await import('sharp')).default;
        
        // Standard playing card ratio: 2.5" x 3.5" = 5:7 ratio
        const cardWidth = 350;
        const cardHeight = 490;
        
        // Create text overlays for card name and description
        const textOverlays = [];
        
        // Card name overlay (top center) - positioned for card dimensions
        if (cardName) {
          const nameWidth = Math.min(320, cardName.length * 16);
          const nameHeight = 35;
          const nameSvg = `
            <svg width="${nameWidth}" height="${nameHeight}">
              <rect width="100%" height="100%" fill="rgba(0,0,0,0.8)" rx="4"/>
              <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" 
                    fill="white" font-family="Arial, sans-serif" font-size="16" font-weight="bold">
                ${cardName.replace(/[<>&'"]/g, (c) => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c]))}
              </text>
            </svg>
          `;
          textOverlays.push({
            input: Buffer.from(nameSvg),
            top: 15,
            left: Math.floor((cardWidth - nameWidth) / 2),
            blend: 'over' as const
          });
        }
        
        // Card description overlay (bottom area) - positioned for card dimensions
        if (cardDescription) {
          const lines = cardDescription.match(/.{1,30}(\s|$)/g) || [cardDescription];
          const maxLines = 4;
          const displayLines = lines.slice(0, maxLines);
          const descHeight = Math.max(50, displayLines.length * 18 + 16);
          const descWidth = Math.min(320, cardWidth - 20);
          
          const descSvg = `
            <svg width="${descWidth}" height="${descHeight}">
              <rect width="100%" height="100%" fill="rgba(0,0,0,0.85)" rx="4"/>
              ${displayLines.map((line, i) => `
                <text x="50%" y="${20 + i * 18}" text-anchor="middle" 
                      fill="white" font-family="Arial, sans-serif" font-size="12">
                  ${line.trim().replace(/[<>&'"]/g, (c) => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c]))}
                </text>
              `).join('')}
            </svg>
          `;
          textOverlays.push({
            input: Buffer.from(descSvg),
            top: cardHeight - descHeight - 15,
            left: Math.floor((cardWidth - descWidth) / 2),
            blend: 'over' as const
          });
        }
        
        const compositedBuffer = await sharp(artworkBuffer)
          .resize(cardWidth, cardHeight, { fit: 'cover', position: 'center' })
          .composite([
            { input: frameBuffer, top: 0, left: 0, blend: 'over' },
            ...textOverlays
          ])
          .jpeg({ quality: 80 })
          .toBuffer();
        
        // Upload composited image to Imgur
        const { uploadToImgur } = await import('./steam');
        finalArtworkUrl = await uploadToImgur(compositedBuffer);
        console.log("Composited card uploaded to Imgur:", finalArtworkUrl);
      } else {
        // No frame, but still add text overlays to the base artwork
        console.log("Processing card without frame for:", cardName);
        console.log("Artwork URL:", cardArtwork);
        
        let artworkBuffer;
        try {
          if (cardArtwork.startsWith('data:')) {
            // Handle data URLs
            const base64Data = cardArtwork.split(',')[1];
            artworkBuffer = Buffer.from(base64Data, 'base64');
          } else {
            const artworkResponse = await fetch(cardArtwork);
            if (!artworkResponse.ok) {
              throw new Error(`Failed to fetch artwork: ${artworkResponse.status}`);
            }
            artworkBuffer = Buffer.from(await artworkResponse.arrayBuffer());
          }
        } catch (error) {
          console.error("Error fetching artwork:", error);
          throw new Error(`Failed to fetch card artwork: ${error.message}`);
        }
        
        const sharp = (await import('sharp')).default;
        
        // Standard playing card ratio: 2.5" x 3.5" = 5:7 ratio
        const cardWidth = 350;
        const cardHeight = 490;
        
        // Create text overlays for card name and description
        const textOverlays = [];
        
        // Card name overlay (top center) - positioned for card dimensions
        if (cardName) {
          const nameWidth = Math.min(320, cardName.length * 16);
          const nameHeight = 35;
          const nameSvg = `
            <svg width="${nameWidth}" height="${nameHeight}">
              <rect width="100%" height="100%" fill="rgba(0,0,0,0.8)" rx="4"/>
              <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" 
                    fill="white" font-family="Arial, sans-serif" font-size="16" font-weight="bold">
                ${cardName.replace(/[<>&'"]/g, (c) => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c]))}
              </text>
            </svg>
          `;
          textOverlays.push({
            input: Buffer.from(nameSvg),
            top: 15,
            left: Math.floor((cardWidth - nameWidth) / 2),
            blend: 'over' as const
          });
        }
        
        // Card description overlay (bottom area) - positioned for card dimensions
        if (cardDescription) {
          const lines = cardDescription.match(/.{1,30}(\s|$)/g) || [cardDescription];
          const maxLines = 4;
          const displayLines = lines.slice(0, maxLines);
          const descHeight = Math.max(50, displayLines.length * 18 + 16);
          const descWidth = Math.min(320, cardWidth - 20);
          
          const descSvg = `
            <svg width="${descWidth}" height="${descHeight}">
              <rect width="100%" height="100%" fill="rgba(0,0,0,0.85)" rx="4"/>
              ${displayLines.map((line, i) => `
                <text x="50%" y="${20 + i * 18}" text-anchor="middle" 
                      fill="white" font-family="Arial, sans-serif" font-size="12">
                  ${line.trim().replace(/[<>&'"]/g, (c) => ({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&#39;','"':'&quot;'}[c]))}
                </text>
              `).join('')}
            </svg>
          `;
          textOverlays.push({
            input: Buffer.from(descSvg),
            top: cardHeight - descHeight - 15,
            left: Math.floor((cardWidth - descWidth) / 2),
            blend: 'over' as const
          });
        }
        
        // Composite artwork + text overlays (no frame) with standard card dimensions
        const compressedBuffer = await sharp(artworkBuffer)
          .resize(cardWidth, cardHeight, { fit: 'cover', position: 'center' })
          .composite(textOverlays)
          .jpeg({ quality: 30 })
          .toBuffer();
          
        // Try ImgBB first, then Imgur as fallback
        try {
          const { uploadToImgBB } = await import('./steam');
          const uploadResult = await uploadToImgBB(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Card uploaded to ImgBB:", finalArtworkUrl);
        } catch (imgbbError) {
          console.log("ImgBB upload failed, trying Imgur fallback:", imgbbError.message);
          const { uploadToImgur } = await import('./steam');
          const uploadResult = await uploadToImgur(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Card uploaded to Imgur (fallback):", finalArtworkUrl);
        }
      }
      
      // Create finalized card data
      const finalizedCard = {
        name: cardName,
        description: cardDescription,
        type: cardType,
        theme: theme,
        artworkUrl: finalArtworkUrl,
        frameData: cardFrame,
        finalizedAt: new Date().toISOString()
      };
      
      console.log('Card finalized:', finalizedCard);
      
      res.json({ 
        success: true, 
        finalizedCard: {
          ...finalizedCard,
          artworkUrl: finalArtworkUrl
        },
        imgurUrl: finalArtworkUrl 
      });
    } catch (error) {
      console.error('Card finalization error:', error);
      res.status(500).json({ message: 'Failed to finalize card' });
    }
  });

  app.post("/api/finalize-map", isAuthenticated, async (req, res) => {
    try {
      const { mapName, mapArtwork, mapDescription, theme } = req.body;
      console.log("Map finalization request:", { mapName, theme });
      
      let finalArtworkUrl;
      
      // Upload artwork to Imgur for TTS compatibility
      if (mapArtwork.includes('i.imgur.com')) {
        // Already on Imgur, use as is
        finalArtworkUrl = mapArtwork;
      } else {
        // Download and compress the image, then upload to Imgur
        const artworkResponse = await fetch(mapArtwork);
        const artworkBuffer = Buffer.from(await artworkResponse.arrayBuffer());
        
        // Compress the image
        const sharp = (await import('sharp')).default;
        const compressedBuffer = await sharp(artworkBuffer)
          .jpeg({ quality: 30 })
          .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
          .toBuffer();
          
        // Try ImgBB first, then Imgur as fallback
        try {
          const { uploadToImgBB } = await import('./steam');
          const uploadResult = await uploadToImgBB(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Map uploaded to ImgBB:", finalArtworkUrl);
        } catch (imgbbError) {
          console.log("ImgBB upload failed, trying Imgur fallback:", imgbbError.message);
          const { uploadToImgur } = await import('./steam');
          const uploadResult = await uploadToImgur(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Map uploaded to Imgur (fallback):", finalArtworkUrl);
        }
      }
      
      // Create finalized map data
      const finalizedMap = {
        name: mapName,
        description: mapDescription,
        theme: theme,
        artworkUrl: finalArtworkUrl,
        finalizedAt: new Date().toISOString()
      };
      
      console.log('Map finalized:', finalizedMap);
      
      res.json({ 
        success: true, 
        finalizedMap: {
          ...finalizedMap,
          artworkUrl: finalArtworkUrl
        },
        imgurUrl: finalArtworkUrl 
      });
    } catch (error) {
      console.error('Map finalization error:', error);
      res.status(500).json({ message: 'Failed to finalize map' });
    }
  });

  app.post("/api/finalize-miniature", isAuthenticated, async (req, res) => {
    try {
      const { miniatureName, miniatureArtwork, miniatureDescription, theme } = req.body;
      console.log("Miniature finalization request:", { miniatureName, theme });
      
      let finalArtworkUrl;
      
      // Upload artwork to Imgur for TTS compatibility
      if (miniatureArtwork.includes('i.imgur.com')) {
        // Already on Imgur, use as is
        finalArtworkUrl = miniatureArtwork;
      } else {
        // Download and compress the image, then upload to Imgur
        const artworkResponse = await fetch(miniatureArtwork);
        const artworkBuffer = Buffer.from(await artworkResponse.arrayBuffer());
        
        // Compress the image
        const sharp = (await import('sharp')).default;
        const compressedBuffer = await sharp(artworkBuffer)
          .jpeg({ quality: 30 })
          .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
          .toBuffer();
          
        // Try ImgBB first, then Imgur as fallback
        try {
          const { uploadToImgBB } = await import('./steam');
          const uploadResult = await uploadToImgBB(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Miniature uploaded to ImgBB:", finalArtworkUrl);
        } catch (imgbbError) {
          console.log("ImgBB upload failed, trying Imgur fallback:", imgbbError.message);
          const { uploadToImgur } = await import('./steam');
          const uploadResult = await uploadToImgur(compressedBuffer);
          finalArtworkUrl = uploadResult.url;
          console.log("Miniature uploaded to Imgur (fallback):", finalArtworkUrl);
        }
      }
      
      // Create finalized miniature data
      const finalizedMiniature = {
        name: miniatureName,
        description: miniatureDescription,
        theme: theme,
        artworkUrl: finalArtworkUrl,
        finalizedAt: new Date().toISOString()
      };
      
      console.log('Miniature finalized:', finalizedMiniature);
      
      res.json({ 
        success: true, 
        finalizedMiniature: {
          ...finalizedMiniature,
          artworkUrl: finalArtworkUrl
        },
        imgurUrl: finalArtworkUrl 
      });
    } catch (error) {
      console.error('Miniature finalization error:', error);
      res.status(500).json({ message: 'Failed to finalize miniature' });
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

  // Individual 3D Model Generation for a single miniature
  app.post("/api/ai/generate-3d-model", isAuthenticated, async (req: any, res) => {
    try {
      const { miniatureName, miniatureImageUrl, projectId } = req.body;
      const userId = req.user.claims.sub;
      
      if (!miniatureName || !miniatureImageUrl || !projectId) {
        return res.status(400).json({ message: "Missing required fields: miniatureName, miniatureImageUrl, projectId" });
      }
      
      console.log(`Individual 3D model generation request for miniature: ${miniatureName}`);
      
      // Check if model already exists
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== userId) {
        return res.status(404).json({ message: "Project not found or access denied" });
      }
      
      const projectData = project.data as any;
      const existingMiniatureModels = projectData.miniature3DModels || {};
      
      if (existingMiniatureModels[miniatureName]) {
        return res.json({
          status: 'already_exists',
          message: `3D model for ${miniatureName} already exists`,
          modelUrl: existingMiniatureModels[miniatureName]
        });
      }
      
      // Start individual 3D generation
      const { generateImageTo3D } = await import('./meshy');
      
      // Generate 3D model
      generateImageTo3D(miniatureImageUrl, 'miniature')
        .then(async (modelUrl) => {
          // Save the completed model
          const currentProject = await storage.getProject(projectId);
          const currentData = currentProject?.data as any || {};
          
          await storage.updateProject(projectId, {
            data: { 
              ...currentData, 
              miniature3DModels: { 
                ...(currentData.miniature3DModels || {}), 
                [miniatureName]: modelUrl 
              }
            }
          });
          
          console.log(`Individual 3D model completed for: ${miniatureName} -> ${modelUrl}`);
        })
        .catch((error) => {
          console.error(`Individual 3D model generation failed for ${miniatureName}:`, error);
        });
      
      // Return immediately
      res.json({ 
        status: 'started',
        message: `3D model generation started for ${miniatureName}`,
        miniatureName
      });
    } catch (error) {
      console.error("Individual 3D model generation error:", error);
      res.status(500).json({ message: "Failed to start individual 3D model generation" });
    }
  });

  // 3D Model Generation (bulk - kept for compatibility)
  app.post("/api/ai/generate-3d-models", isAuthenticated, async (req: any, res) => {
    try {
      const request: Generate3DModelsRequest = req.body;
      const userId = req.user.claims.sub;
      const projectId = req.body.projectId;
      
      console.log("3D model generation request:", {
        projectId,
        miniatures: request.selectedMiniatures.length,
        maps: `${request.selectedMaps.length} (will remain 2D - no 3D conversion)`
      });
      
      // Check if models already exist to prevent duplicates
      const project = await storage.getProject(projectId);
      if (project && project.userId === userId) {
        const projectData = project.data as any;
        const existingMiniatureModels = projectData.miniature3DModels || {};
        const existingMapModels = projectData.map3DModels || {};
        
        // Filter out items that already have models
        const filteredMiniatures = request.selectedMiniatures.filter(name => !existingMiniatureModels[name]);
        const filteredMaps = request.selectedMaps.filter(name => !existingMapModels[name]);
        
        if (filteredMiniatures.length === 0 && filteredMaps.length === 0) {
          return res.json({
            status: 'already_complete',
            message: 'All requested 3D models already exist',
            miniatures: 0,
            maps: 0
          });
        }
        
        // Update request with filtered lists
        const filteredRequest = {
          ...request,
          selectedMiniatures: filteredMiniatures,
          selectedMaps: filteredMaps,
          miniatureArtwork: Object.fromEntries(
            filteredMiniatures.map(name => [name, request.miniatureArtwork[name]]).filter(([, url]) => url)
          ),
          mapArtwork: Object.fromEntries(
            filteredMaps.map(name => [name, request.mapArtwork[name]]).filter(([, url]) => url)
          )
        };
        
        console.log(`Filtered generation request: ${filteredMiniatures.length} miniatures for 3D conversion, ${filteredMaps.length} maps (will remain 2D)`);
        
        // Start async generation but don't wait for completion
        generateMultiple3DModelsWithSaving(filteredRequest, projectId, userId).catch((error: any) => {
          console.error("Background 3D generation error:", error);
        });
        
        // Return immediately to prevent timeout
        return res.json({ 
          status: 'started',
          message: '3D model generation started in background',
          miniatures: filteredMiniatures.length,
          maps: filteredMaps.length
        });
      }
      
      // Start async generation but don't wait for completion
      generateMultiple3DModelsWithSaving(request, projectId, userId).catch((error: any) => {
        console.error("Background 3D generation error:", error);
      });
      
      // Return immediately to prevent timeout
      res.json({ 
        status: 'started',
        message: '3D model generation started in background',
        miniatures: request.selectedMiniatures.length,
        maps: request.selectedMaps.length
      });
    } catch (error) {
      console.error("3D model generation error:", error);
      res.status(500).json({ message: "Failed to start 3D model generation" });
    }
  });

  // Proxy endpoint for 3D models (serves OBJ/GLB files without auth headers for TTS)
  app.get("/api/3d-model-proxy/:identifier", async (req, res) => {
    try {
      const identifier = decodeURIComponent(req.params.identifier);
      
      // Check if identifier is a direct URL or a model name/task ID
      let modelUrl;
      let isDirectUrl = false;
      
      if (identifier.startsWith('http')) {
        // It's already a direct URL
        modelUrl = identifier;
        isDirectUrl = true;
        console.log(`Serving direct URL: ${identifier}`);
      } else {
        // It might be a model name - we need to look it up in project data
        // For now, try to treat it as a task ID and query Meshy API
        if (!process.env.MESHY_API_KEY) {
          return res.status(500).json({ error: "Meshy API key not configured" });
        }

        // Check if this is a UUID-like task ID
        const isTaskId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
        
        if (isTaskId) {
          // Try Meshy API for task IDs
          let meshyResponse;
          
          try {
            // Try remesh endpoint first (for OBJ files)
            meshyResponse = await fetch(`https://api.meshy.ai/openapi/v1/remesh/${identifier}`, {
              headers: {
                'Authorization': `Bearer ${process.env.MESHY_API_KEY}`
              }
            });
            
            if (meshyResponse.ok) {
              console.log(`Serving from remesh task (OBJ): ${identifier}`);
            } else {
              throw new Error('Not a remesh task');
            }
          } catch (error) {
            // Fallback to original image-to-3d endpoint (for GLB files)
            meshyResponse = await fetch(`https://api.meshy.ai/openapi/v1/image-to-3d/${identifier}`, {
              headers: {
                'Authorization': `Bearer ${process.env.MESHY_API_KEY}`
              }
            });
            console.log(`Serving from image-to-3d task (GLB): ${identifier}`);
          }

          if (!meshyResponse.ok) {
            return res.status(404).json({ error: "3D model not found" });
          }

          const meshyData = await meshyResponse.json();
          
          if (meshyData.status !== 'SUCCEEDED') {
            return res.status(404).json({ error: "3D model not ready or unavailable" });
          }

          // Prefer OBJ files for TTS compatibility, fallback to GLB for viewer
          if (meshyData.model_urls?.obj) {
            modelUrl = meshyData.model_urls.obj;
            console.log(`Found OBJ file for task ${identifier}: ${modelUrl}`);
          } else if (meshyData.model_urls?.glb) {
            modelUrl = meshyData.model_urls.glb;
            console.log(`Found GLB file for task ${identifier}: ${modelUrl}`);
          } else {
            return res.status(404).json({ error: "No model file available" });
          }
        } else {
          // It's probably a model name, but we can't look it up without project context
          return res.status(404).json({ error: "Model name lookup not supported. Use direct URLs or task IDs." });
        }
      }

      // Fetch the actual model file
      const modelResponse = await fetch(modelUrl);

      if (!modelResponse.ok) {
        return res.status(404).json({ error: "Failed to fetch 3D model file" });
      }

      // Determine content type based on URL or file extension
      let contentType = 'application/octet-stream';
      if (modelUrl.includes('.glb')) {
        contentType = 'model/gltf-binary';
      } else if (modelUrl.includes('.obj')) {
        contentType = 'text/plain'; // OBJ files are text-based
      }

      // Set proper headers for model file serving
      res.setHeader('Content-Type', contentType);
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Content-Disposition', 'inline');
      
      // Stream the model file directly
      const modelBuffer = await modelResponse.arrayBuffer();
      console.log(`Served model file: ${modelUrl.substring(0, 100)}... (${modelBuffer.byteLength} bytes)`);
      res.send(Buffer.from(modelBuffer));
      
    } catch (error) {
      console.error("3D model proxy error:", error);
      res.status(500).json({ error: "Failed to proxy 3D model" });
    }
  });

  // Check if 3D model is available and compatible with TTS  
  app.get("/api/3d-model-status/:taskId", async (req, res) => {
    try {
      const taskId = req.params.taskId;
      
      if (!process.env.MESHY_API_KEY) {
        return res.status(500).json({ error: "Meshy API key not configured" });
      }

      // Get the model data from Meshy with authentication
      const meshyResponse = await fetch(`https://api.meshy.ai/v1/image-to-3d/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${process.env.MESHY_API_KEY}`
        }
      });

      if (!meshyResponse.ok) {
        return res.status(404).json({ error: "3D model not found" });
      }

      const meshyData = await meshyResponse.json();
      
      if (meshyData.status === 'SUCCEEDED' && meshyData.model_urls?.glb) {
        // GLB models are not compatible with TTS (requires OBJ format)
        // Return status indicating we should fall back to 2D standees
        return res.json({ 
          available: false, 
          reason: "TTS only supports OBJ format, not GLB. Using 2D standee instead.",
          hasGLB: true,
          taskId: taskId
        });
      } else if (meshyData.status === 'FAILED') {
        return res.json({ 
          available: false, 
          reason: `3D generation failed: ${meshyData.task_error?.message || 'Unknown error'}`,
          hasGLB: false
        });
      } else {
        return res.json({ 
          available: false, 
          reason: `3D model still generating (status: ${meshyData.status})`,
          hasGLB: false
        });
      }
      
    } catch (error) {
      console.error("3D model status check error:", error);
      res.status(500).json({ error: "Failed to check 3D model status" });
    }
  });

  // Regenerate single 3D model endpoint
  app.post("/api/ai/regenerate-single-3d-model", isAuthenticated, async (req: any, res) => {
    try {
      const { name, type, artworkUrl, projectId } = req.body;
      const userId = req.user.claims.sub;
      
      if (!name || !type || !artworkUrl || !projectId) {
        return res.status(400).json({ error: "Missing required fields: name, type, artworkUrl, projectId" });
      }
      
      if (type !== 'miniature') {
        return res.status(400).json({ error: "Only miniature regeneration is supported. Maps remain as 2D battle maps." });
      }
      
      console.log(`Starting 3D model regeneration for ${type}: ${name}`);
      
      // Import the function dynamically to avoid module resolution issues
      const { generateImageTo3D } = await import('./meshy');
      
      // Generate 3D model for this specific item
      const modelUrl = await generateImageTo3D(artworkUrl, 'miniature');
      console.log(`Generated 3D model URL for ${name}: ${modelUrl}`);
      
      // Update project with new 3D model
      const project = await storage.getProject(projectId);
      if (!project || project.userId !== userId) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const projectData = project.data as any;
      const updatedData = {
        ...projectData,
        miniature3DModels: {
          ...projectData.miniature3DModels,
          [name]: modelUrl
        },
        // Add timestamp to ensure updates are detected
        lastUpdated: Date.now()
      };
      
      await storage.updateProject(projectId, { data: updatedData });
      
      console.log(`Successfully regenerated and saved 3D model for ${name}: ${modelUrl}`);
      
      res.json({ 
        success: true,
        modelUrl,
        message: `3D model regenerated for ${name} in OBJ format`,
        timestamp: Date.now()
      });
      
    } catch (error) {
      console.error("Single 3D model regeneration error:", error);
      res.status(500).json({ 
        error: "Failed to regenerate 3D model",
        details: error.message
      });
    }
  });

  // Check 3D generation status endpoint
  app.get("/api/ai/3d-generation-status/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.user.claims.sub;
      const project = await storage.getProject(projectId);
      
      if (!project || project.userId !== userId) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      // Check if 3D models exist in project data
      const projectData = project.data as any;
      const miniature3DModels = projectData.miniature3DModels || {};
      const map3DModels = projectData.map3DModels || {};
      
      console.log(`Project ${projectId} 3D model status check:`);
      console.log('- Miniature 3D models:', Object.keys(miniature3DModels));
      console.log('- Map 3D models:', Object.keys(map3DModels));
      console.log('- Selected miniatures in project:', projectData.selectedMiniatures || []);
      console.log('- Selected maps in project:', projectData.selectedMaps || []);
      
      // Don't do automatic name mapping - just return the exact stored models
      // Users should regenerate missing models properly instead of mapping incorrect ones
      const selectedMiniatures = projectData.selectedMiniatures || [];
      const selectedMaps = projectData.selectedMaps || [];
      
      console.log('Not applying name mapping - returning only exact matches');
      console.log('Missing miniatures:', selectedMiniatures.filter((name: string) => !miniature3DModels[name]));
      console.log('Missing maps:', selectedMaps.filter((name: string) => !map3DModels[name]));
      
      const fixedMiniatureModels = miniature3DModels;
      const fixedMapModels = map3DModels;
      
      const has3DModels = (Object.keys(fixedMiniatureModels).length > 0) || (Object.keys(fixedMapModels).length > 0);
      
      res.json({
        completed: has3DModels,
        miniature3DModels: fixedMiniatureModels,
        map3DModels: fixedMapModels,
        debug: {
          selectedMiniatures: projectData.selectedMiniatures || [],
          selectedMaps: projectData.selectedMaps || [],
          miniatureModelsCount: Object.keys(fixedMiniatureModels).length,
          mapModelsCount: Object.keys(fixedMapModels).length,
          originalMiniatureModelsCount: Object.keys(miniature3DModels).length,
          originalMapModelsCount: Object.keys(map3DModels).length
        }
      });
    } catch (error) {
      console.error("3D generation status check error:", error);
      res.status(500).json({ error: "Failed to check generation status" });
    }
  });

  // Manual endpoint to add completed 3D models (for fixing current generation)
  app.post("/api/ai/add-completed-3d-models/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.user.claims.sub;
      const project = await storage.getProject(projectId);
      
      if (!project || project.userId !== userId) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const { miniature3DModels, map3DModels } = req.body;
      const projectData = project.data as any;
      
      // Add the completed models to the project
      const updatedData = {
        ...projectData,
        miniature3DModels: { ...(projectData.miniature3DModels || {}), ...(miniature3DModels || {}) },
        map3DModels: { ...(projectData.map3DModels || {}), ...(map3DModels || {}) }
      };
      
      await storage.updateProject(projectId, { data: updatedData });
      
      res.json({
        success: true,
        miniature3DModels: updatedData.miniature3DModels,
        map3DModels: updatedData.map3DModels
      });
    } catch (error) {
      console.error("Error adding completed 3D models:", error);
      res.status(500).json({ error: "Failed to add completed 3D models" });
    }
  });

  // Clear all 3D models from a project
  app.post("/api/ai/clear-3d-models/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.user.claims.sub;
      const project = await storage.getProject(projectId);
      
      if (!project || project.userId !== userId) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const projectData = project.data as any;
      
      // Clear all 3D models and any generation state
      const updatedData = {
        ...projectData,
        miniature3DModels: {},
        map3DModels: {},
        generating3DModels: false,
        modelGenerationProgress: 0,
        modelGenerationStartTime: null
      };
      
      await storage.updateProject(projectId, { data: updatedData });
      
      console.log(`Cleared all 3D models from project ${projectId}`);
      
      res.json({
        success: true,
        message: "All 3D models cleared from project"
      });
    } catch (error) {
      console.error("Error clearing 3D models:", error);
      res.status(500).json({ error: "Failed to clear 3D models" });
    }
  });

  // Clean up duplicate model mappings
  app.post("/api/ai/cleanup-model-mappings/:projectId", isAuthenticated, async (req: any, res) => {
    try {
      const projectId = parseInt(req.params.projectId);
      const userId = req.user.claims.sub;
      const project = await storage.getProject(projectId);
      
      if (!project || project.userId !== userId) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const projectData = project.data as any;
      const currentMiniatureModels = projectData.miniature3DModels || {};
      const currentMapModels = projectData.map3DModels || {};
      
      // Remove duplicate URL mappings - keep only unique models
      const uniqueModels: { [key: string]: string } = {};
      const cleanedMiniatureModels: { [key: string]: string } = {};
      const cleanedMapModels: { [key: string]: string } = {};
      
      // Process miniature models
      for (const [name, url] of Object.entries(currentMiniatureModels)) {
        if (!uniqueModels[url as string]) {
          uniqueModels[url as string] = name;
          cleanedMiniatureModels[name] = url as string;
        } else {
          console.log(`Removed duplicate mapping: ${name} -> ${url} (original: ${uniqueModels[url as string]})`);
        }
      }
      
      // Process map models
      for (const [name, url] of Object.entries(currentMapModels)) {
        if (!uniqueModels[url as string]) {
          uniqueModels[url as string] = name;
          cleanedMapModels[name] = url as string;
        } else {
          console.log(`Removed duplicate mapping: ${name} -> ${url} (original: ${uniqueModels[url as string]})`);
        }
      }
      
      // Update project with cleaned data
      const updatedData = {
        ...projectData,
        miniature3DModels: cleanedMiniatureModels,
        map3DModels: cleanedMapModels
      };
      
      await storage.updateProject(projectId, { data: updatedData });
      
      console.log(`Cleaned up project ${projectId}:`);
      console.log(`- Miniature models: ${Object.keys(currentMiniatureModels).length} -> ${Object.keys(cleanedMiniatureModels).length}`);
      console.log(`- Map models: ${Object.keys(currentMapModels).length} -> ${Object.keys(cleanedMapModels).length}`);
      
      res.json({
        success: true,
        miniature3DModels: cleanedMiniatureModels,
        map3DModels: cleanedMapModels,
        removed: {
          miniatures: Object.keys(currentMiniatureModels).length - Object.keys(cleanedMiniatureModels).length,
          maps: Object.keys(currentMapModels).length - Object.keys(cleanedMapModels).length
        }
      });
    } catch (error) {
      console.error("Error cleaning up model mappings:", error);
      res.status(500).json({ error: "Failed to clean up model mappings" });
    }
  });

  // TTS Plugin Export
  app.post('/api/export-tts-plugin', async (req, res) => {
    try {
      const {
        concept = {},
        generatedContent = {},
        editableRules = "",
        editableStory = "",
        generatedScript = "",
        cardArtwork = {},
        miniatureArtwork = {},
        mapArtwork = {},
        finalizedCardUrls = {},
        finalizedMapUrls = {},
        finalizedMiniatureUrls = {},
        selectedCards = [],
        selectedMiniatures = [],
        selectedMaps = [],
        miniature3DModels = {},
        map3DModels = {}
      } = req.body;

      console.log("Exporting TTS Plugin for:", concept.genre, concept.theme);
      
      // Debug original artwork URLs
      console.log("=== DEBUG: Original Artwork URLs ===");
      selectedMiniatures.forEach(name => {
        console.log(`Miniature ${name}: ${miniatureArtwork[name]} (type: ${typeof miniatureArtwork[name]})`);
      });
      selectedMaps.forEach(name => {
        console.log(`Map ${name}: ${mapArtwork[name]} (type: ${typeof mapArtwork[name]})`);
      });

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

      // Create TTS save file matching the official autosave format
      const ttsSaveFile = {
        "SaveName": "Generated Game",
        "EpochTime": Math.floor(Date.now() / 1000),
        "Date": new Date().toLocaleString("en-US"),
        "VersionNumber": "v13.3",
        "GameMode": "None",
        "GameType": "",
        "GameComplexity": "",
        "Tags": [],
        "Gravity": 0.5,
        "PlayArea": 0.5,
        "Table": "Table_RPG",
        "Sky": "Sky_Sunset",
        "Note": "",
        "TabStates": {},
        "Grid": {
          "Type": 0,
          "Lines": false,
          "Color": {
            "r": 0.0,
            "g": 0.0,
            "b": 0.0
          },
          "Opacity": 0.75,
          "ThickLines": false,
          "Snapping": false,
          "Offset": false,
          "BothSnapping": false,
          "xSize": 2.0,
          "ySize": 2.0,
          "PosOffset": {
            "x": 0.0,
            "y": 1.0,
            "z": 0.0
          }
        },
        "Lighting": {
          "LightIntensity": 0.54,
          "LightColor": {
            "r": 1.0,
            "g": 0.9804,
            "b": 0.8902
          },
          "AmbientIntensity": 1.3,
          "AmbientType": 0,
          "AmbientSkyColor": {
            "r": 0.5,
            "g": 0.5,
            "b": 0.5
          },
          "AmbientEquatorColor": {
            "r": 0.5,
            "g": 0.5,
            "b": 0.5
          },
          "AmbientGroundColor": {
            "r": 0.5,
            "g": 0.5,
            "b": 0.5
          },
          "ReflectionIntensity": 1.0,
          "LutIndex": 0,
          "LutContribution": 1.0
        },
        "Hands": {
          "Enable": true,
          "DisableUnused": false,
          "Hiding": 0
        },
        "ComponentTags": {
          "labels": []
        },
        "Turns": {
          "Enable": false,
          "Type": 0,
          "TurnOrder": [],
          "Reverse": false,
          "SkipEmpty": false,
          "DisableInteractions": false,
          "PassTurns": true
        },
        "DecalPallet": [],
        "LuaScript": "",
        "LuaScriptState": "",
        "XmlUI": "",
        "ObjectStates": []
      };

      // Create card objects with artwork
      const cardObjects = await Promise.all(selectedCards.map(async (cardName: string, index: number) => {
            // Prioritize finalized Imgur URLs over original artwork URLs
            const finalizedCard = finalizedCardUrls[cardName];
            const originalArtwork = cardArtwork[cardName];
            
            console.log(`Card ${cardName} finalized data:`, JSON.stringify(finalizedCard, null, 2));
            console.log(`Card ${cardName} original artwork:`, originalArtwork ? originalArtwork.substring(0, 100) + '...' : 'undefined');
            console.log(`Card ${cardName} artwork check: finalizedCard=${!!finalizedCard}, originalArtwork=${!!originalArtwork}, typeof=${typeof originalArtwork}`);
            
            // Extract URL from finalized card object or use original artwork
            let cardArtworkUrl = undefined; // Start with undefined
            
            if (finalizedCard) {
              // Try different possible URL locations in the finalized card
              if (typeof finalizedCard === 'string' && finalizedCard.startsWith('https://i.imgur.com')) {
                cardArtworkUrl = finalizedCard;
              } else if (finalizedCard.artworkUrl && finalizedCard.artworkUrl.startsWith('https://i.imgur.com')) {
                cardArtworkUrl = finalizedCard.artworkUrl;
              } else if (finalizedCard.url && finalizedCard.url.startsWith('https://i.imgur.com')) {
                cardArtworkUrl = finalizedCard.url;
              } else if (finalizedCard.imgurUrl && finalizedCard.imgurUrl.startsWith('https://i.imgur.com')) {
                cardArtworkUrl = finalizedCard.imgurUrl;
              }
            }
            
            // Convert base64 to TTS-compatible URL if needed
            console.log(`Card ${cardName} conversion check: !cardArtworkUrl=${!cardArtworkUrl}, originalArtwork exists=${!!originalArtwork}, is string=${typeof originalArtwork === 'string'}`);
            if (!cardArtworkUrl && originalArtwork && typeof originalArtwork === 'string') {
              console.log(`Card ${cardName} entering conversion logic...`);
              try {
                if (originalArtwork.startsWith('https://steamuserimages') || originalArtwork.startsWith('https://i.imgur.com')) {
                  // Already a valid URL
                  cardArtworkUrl = originalArtwork;
                } else if (originalArtwork.startsWith('data:image/')) {
                  console.log(`Converting ${cardName} from base64 to TTS-compatible URL...`);
                  
                  // Convert base64 to buffer and optimize
                  try {
                    const base64Data = originalArtwork.split(',')[1];
                    const imageBuffer = Buffer.from(base64Data, 'base64');
                    
                    // Compress with Sharp for better TTS performance (higher quality, smaller size)
                    const compressedBuffer = await sharp(imageBuffer)
                      .jpeg({ quality: 60 })
                      .resize(256, 256, { fit: 'inside', withoutEnlargement: true })
                      .toBuffer();
                    
                    // Create optimized base64 that works with TTS file size limits
                    const optimizedBase64 = `data:image/jpeg;base64,${compressedBuffer.toString('base64')}`;
                    
                    console.log(`${cardName} base64 size: ${Math.round(optimizedBase64.length/1024)}KB`);
                    
                    // For TTS compatibility, we need to avoid base64 entirely due to size limits
                    // Always try external upload first for better TTS compatibility
                    try {
                      const { uploadToImgBB, uploadToImgur } = await import('./steam');
                      // Try ImgBB first (better rate limits)
                      const uploadResult = await uploadToImgBB(compressedBuffer);
                      cardArtworkUrl = uploadResult.url;
                      console.log(`Successfully converted ${cardName} to ImgBB URL: ${cardArtworkUrl}`);
                    } catch (uploadError) {
                      console.log(`ImgBB upload failed for ${cardName}: ${uploadError.message}`);
                      // Try Imgur as fallback
                      try {
                        const { uploadToImgur } = await import('./steam');
                        const uploadResult = await uploadToImgur(compressedBuffer);
                        cardArtworkUrl = uploadResult.url;
                        console.log(`Successfully converted ${cardName} to Imgur URL (fallback): ${cardArtworkUrl}`);
                      } catch (imgurError) {
                        console.log(`Imgur fallback also failed for ${cardName}: ${imgurError.message}`);
                        // Only use base64 as absolute last resort and warn user
                        if (optimizedBase64.length < 50000) { // Much smaller limit for base64
                          cardArtworkUrl = optimizedBase64;
                          console.log(`Using small optimized base64 for ${cardName} (${Math.round(optimizedBase64.length/1024)}KB) - may appear as white block in TTS`);
                        } else {
                          console.log(`Base64 too large for ${cardName} (${Math.round(optimizedBase64.length/1024)}KB) - using colored block fallback`);
                          // cardArtworkUrl remains undefined for colored block fallback
                        }
                      }
                    }
                  } catch (conversionError) {
                    console.log(`Failed to convert ${cardName} base64 to public URL (${conversionError.message}). Will use colored block fallback.`);
                  }
                }
              } catch (conversionError) {
                console.log(`Conversion error for ${cardName}:`, conversionError.message);
              }
            }
            
            const cardId = 100 + index;
            const deckId = Math.floor(cardId / 100);
            
            console.log(`Card ${cardName}: Final URL = ${cardArtworkUrl} (type: ${typeof cardArtworkUrl})`);
            console.log(`Card ${cardName}: URL check - Valid string? ${typeof cardArtworkUrl === 'string'}, Steam? ${typeof cardArtworkUrl === 'string' && cardArtworkUrl.startsWith('https://steamuserimages')}, Imgur? ${typeof cardArtworkUrl === 'string' && cardArtworkUrl.startsWith('https://i.imgur.com')}`);
            
            // Try to use Steam or Imgur URLs for TTS compatibility
            if (cardArtworkUrl && typeof cardArtworkUrl === 'string' && (cardArtworkUrl.startsWith('https://steamuserimages') || cardArtworkUrl.startsWith('https://i.imgur.com') || cardArtworkUrl.startsWith('data:image/'))) {
              // Steam Workshop and Imgur URLs work reliably in TTS
              return {
                "GUID": `card_${index.toString().padStart(6, '0')}`,
                "Name": "Card",
                "Transform": {
                  "posX": -5.0 + (index % 5) * 2.5,
                  "posY": 1.0,
                  "posZ": -3.0 + Math.floor(index / 5) * 3.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 1.0,
                  "scaleY": 1.0,
                  "scaleZ": 1.0
                },
                "Nickname": cardName,
                "Description": generatedContent?.cardIdeas?.find((card: any) => card.name === cardName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 1.0, "g": 1.0, "b": 1.0, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": false,
                "Grid": true,
                "Snap": true,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": true,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": true,
                "CardID": cardId,
                "CustomDeck": {
                  [deckId]: {
                    "FaceURL": cardArtworkUrl,
                    "BackURL": "https://i.imgur.com/EcbhVuh.jpg",
                    "NumWidth": 1,
                    "NumHeight": 1,
                    "BackIsHidden": true,
                    "UniqueBack": false,
                    "Type": 0
                  }
                },
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            } else {
              // Fallback to colored card shape
              return {
                "GUID": `card_${index.toString().padStart(6, '0')}`,
                "Name": "BlockSquare",
                "Transform": {
                  "posX": -5.0 + (index % 5) * 2.5,
                  "posY": 1.0,
                  "posZ": -3.0 + Math.floor(index / 5) * 3.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 1.0,
                  "scaleY": 0.1,
                  "scaleZ": 1.5
                },
                "Nickname": cardName,
                "Description": generatedContent?.cardIdeas?.find((card: any) => card.name === cardName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 1.0, "g": 1.0, "b": 1.0, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": false,
                "Grid": true,
                "Snap": true,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": true,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": true,
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            }
          }));

      // Create miniature objects with 3D models or artwork
      const miniatureObjects = await Promise.all(selectedMiniatures.map(async (miniatureName: string, index: number) => {
            const miniatureModelUrl = miniature3DModels[miniatureName];
            
            // Prioritize finalized Imgur URLs over original artwork URLs for 2D standees
            const finalizedMiniature = finalizedMiniatureUrls[miniatureName];
            const originalArtwork = miniatureArtwork[miniatureName];
            
            // Extract URL from finalized miniature object or use original artwork
            let miniatureArtworkUrl = undefined; // Start with undefined
            
            if (finalizedMiniature) {
              // Try different possible URL locations in the finalized miniature
              if (typeof finalizedMiniature === 'string' && finalizedMiniature.startsWith('https://i.imgur.com')) {
                miniatureArtworkUrl = finalizedMiniature;
              } else if (finalizedMiniature.artworkUrl && finalizedMiniature.artworkUrl.startsWith('https://i.imgur.com')) {
                miniatureArtworkUrl = finalizedMiniature.artworkUrl;
              } else if (finalizedMiniature.url && finalizedMiniature.url.startsWith('https://i.imgur.com')) {
                miniatureArtworkUrl = finalizedMiniature.url;
              } else if (finalizedMiniature.imgurUrl && finalizedMiniature.imgurUrl.startsWith('https://i.imgur.com')) {
                miniatureArtworkUrl = finalizedMiniature.imgurUrl;
              }
            }
            
            // Convert base64 to TTS-compatible URL if needed
            if (!miniatureArtworkUrl && originalArtwork && typeof originalArtwork === 'string') {
              try {
                if (originalArtwork.startsWith('https://steamuserimages') || originalArtwork.startsWith('https://i.imgur.com')) {
                  // Already a valid URL
                  miniatureArtworkUrl = originalArtwork;
                } else if (originalArtwork.startsWith('data:image/')) {
                  console.log(`Converting ${miniatureName} from base64 to TTS-compatible URL...`);
                  
                  // Convert base64 to buffer and upload
                  try {
                    const base64Data = originalArtwork.split(',')[1];
                    const imageBuffer = Buffer.from(base64Data, 'base64');
                    
                    // Compress with Sharp for better TTS performance
                    const compressedBuffer = await sharp(imageBuffer)
                      .jpeg({ quality: 30 })
                      .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
                      .toBuffer();
                    
                    // Create optimized base64 that works with TTS file size limits
                    const optimizedBase64 = `data:image/jpeg;base64,${compressedBuffer.toString('base64')}`;
                    
                    // Check if the optimized base64 is small enough for TTS (< 100KB)
                    if (optimizedBase64.length < 100000) {
                      miniatureArtworkUrl = optimizedBase64;
                      console.log(`Successfully optimized ${miniatureName} base64 to ${Math.round(optimizedBase64.length/1024)}KB`);
                    } else {
                      // Always try external upload first for better TTS compatibility
                      try {
                        const { uploadToImgBB, uploadToImgur } = await import('./steam');
                        // Try ImgBB first (better rate limits)
                        const uploadResult = await uploadToImgBB(compressedBuffer);
                        miniatureArtworkUrl = uploadResult.url;
                        console.log(`Successfully converted ${miniatureName} to ImgBB URL: ${miniatureArtworkUrl}`);
                      } catch (uploadError) {
                        console.log(`ImgBB upload failed for ${miniatureName}: ${uploadError.message}`);
                        // Try Imgur as fallback
                        try {
                          const { uploadToImgur } = await import('./steam');
                          const uploadResult = await uploadToImgur(compressedBuffer);
                          miniatureArtworkUrl = uploadResult.url;
                          console.log(`Successfully converted ${miniatureName} to Imgur URL (fallback): ${miniatureArtworkUrl}`);
                        } catch (imgurError) {
                          // Use the optimized base64 anyway as last resort
                          miniatureArtworkUrl = optimizedBase64;
                          console.log(`Using optimized base64 for ${miniatureName} despite upload failures (${Math.round(optimizedBase64.length/1024)}KB)`);
                        }
                      }
                    }
                  } catch (uploadError) {
                    console.log(`Failed to upload ${miniatureName} to any service (${uploadError.message}). Will use colored block fallback.`);
                  }
                }
              } catch (conversionError) {
                console.log(`Conversion error for ${miniatureName}:`, conversionError.message);
              }
            }
            
            console.log(`Miniature ${miniatureName}: 3D Model URL = ${miniatureModelUrl} (type: ${typeof miniatureModelUrl})`);
            console.log(`Miniature ${miniatureName}: Finalized Data =`, JSON.stringify(finalizedMiniature, null, 2));
            console.log(`Miniature ${miniatureName}: Finalized URL = ${miniatureArtworkUrl} (type: ${typeof miniatureArtworkUrl})`);
            console.log(`Miniature ${miniatureName}: Original Artwork = ${originalArtwork} (type: ${typeof originalArtwork})`);
            console.log(`Miniature ${miniatureName}: URL check - Valid string? ${typeof miniatureArtworkUrl === 'string'}, Steam? ${typeof miniatureArtworkUrl === 'string' && miniatureArtworkUrl.startsWith('https://steamuserimages')}, Imgur? ${typeof miniatureArtworkUrl === 'string' && miniatureArtworkUrl.startsWith('https://i.imgur.com')}`);
            
            // Try to use 3D models first, then fallback to finalized/original artwork, then colored blocks
            if (miniatureModelUrl && typeof miniatureModelUrl === 'string') {
              // Check if it's a Meshy task ID (new format) or a direct URL (old format)
              const isTaskId = !miniatureModelUrl.startsWith('http') && miniatureModelUrl.length < 50;
              const modelUrl = isTaskId ? 
                `${req.protocol}://${req.get('host')}/api/3d-model-proxy/${miniatureModelUrl}` : 
                miniatureModelUrl;
              // Use 3D model if available
              return {
                "GUID": `mini_${index.toString().padStart(6, '0')}`,
                "Name": "Custom_Model",
                "Transform": {
                  "posX": 5.0 + (index % 3) * 3.0,
                  "posY": 1.0,
                  "posZ": -3.0 + Math.floor(index / 3) * 3.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 1.0,
                  "scaleY": 1.0,
                  "scaleZ": 1.0
                },
                "Nickname": miniatureName,
                "Description": generatedContent?.miniatureIdeas?.find((mini: any) => mini.name === miniatureName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 1.0, "g": 1.0, "b": 1.0, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": false,
                "Grid": true,
                "Snap": true,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": true,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": false,
                "CustomMesh": {
                  "MeshURL": modelUrl,
                  "DiffuseURL": "",
                  "NormalURL": "",
                  "ColliderURL": "",
                  "Convex": true,
                  "MaterialIndex": 0,
                  "TypeIndex": 0,
                  "CastShadows": true
                },
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            } else if (miniatureArtworkUrl && typeof miniatureArtworkUrl === 'string' && (miniatureArtworkUrl.startsWith('https://steamuserimages') || miniatureArtworkUrl.startsWith('https://i.imgur.com') || miniatureArtworkUrl.startsWith('data:image/'))) {
              // Use 2D artwork as standee
              return {
                "GUID": `mini_${index.toString().padStart(6, '0')}`,
                "Name": "Custom_Token",
                "Transform": {
                  "posX": 5.0 + (index % 3) * 3.0,
                  "posY": 1.0,
                  "posZ": -3.0 + Math.floor(index / 3) * 3.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 1.0,
                  "scaleY": 1.0,
                  "scaleZ": 1.0
                },
                "Nickname": miniatureName,
                "Description": generatedContent?.miniatureIdeas?.find((mini: any) => mini.name === miniatureName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 1.0, "g": 1.0, "b": 1.0, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": false,
                "Grid": true,
                "Snap": true,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": true,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": false,
                "CustomImage": {
                  "ImageURL": miniatureArtworkUrl,
                  "ImageSecondaryURL": "",
                  "WidthScale": 0.0,
                  "CustomToken": {
                    "Thickness": 0.1,
                    "MergeDistancePixels": 15.0,
                    "Stackable": false
                  }
                },
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            } else {
              // Fallback to colored block
              return {
                "GUID": `mini_${index.toString().padStart(6, '0')}`,
                "Name": "BlockSquare",
                "Transform": {
                  "posX": 5.0 + (index % 3) * 3.0,
                  "posY": 1.0,
                  "posZ": -3.0 + Math.floor(index / 3) * 3.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 1.0,
                  "scaleY": 1.0,
                  "scaleZ": 1.0
                },
                "Nickname": miniatureName,
                "Description": generatedContent?.miniatureIdeas?.find((mini: any) => mini.name === miniatureName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { 
                  "r": 0.2 + (index * 0.3) % 1.0, 
                  "g": 0.3 + (index * 0.4) % 1.0, 
                  "b": 0.5 + (index * 0.2) % 1.0, 
                  "a": 1.0 
                },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": false,
                "Grid": true,
                "Snap": true,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": true,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": false,
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            }
          }));

      // Create map objects with artwork
      const mapObjects = await Promise.all(selectedMaps.map(async (mapName: string, index: number) => {
            // Prioritize finalized Imgur URLs over original artwork URLs
            const finalizedMap = finalizedMapUrls[mapName];
            const originalMapArtwork = mapArtwork[mapName];
            
            // Extract URL from finalized map object or use original artwork
            let mapArtworkUrl = undefined; // Start with undefined
            
            if (finalizedMap) {
              // Try different possible URL locations in the finalized map
              if (typeof finalizedMap === 'string' && finalizedMap.startsWith('https://i.imgur.com')) {
                mapArtworkUrl = finalizedMap;
              } else if (finalizedMap.artworkUrl && finalizedMap.artworkUrl.startsWith('https://i.imgur.com')) {
                mapArtworkUrl = finalizedMap.artworkUrl;
              } else if (finalizedMap.url && finalizedMap.url.startsWith('https://i.imgur.com')) {
                mapArtworkUrl = finalizedMap.url;
              } else if (finalizedMap.imgurUrl && finalizedMap.imgurUrl.startsWith('https://i.imgur.com')) {
                mapArtworkUrl = finalizedMap.imgurUrl;
              }
            }
            
            // Convert base64 to TTS-compatible URL if needed
            if (!mapArtworkUrl && originalMapArtwork && typeof originalMapArtwork === 'string') {
              if (originalMapArtwork.startsWith('https://steamuserimages') || originalMapArtwork.startsWith('https://i.imgur.com')) {
                // Already a valid URL
                mapArtworkUrl = originalMapArtwork;
              } else if (originalMapArtwork.startsWith('data:image/')) {
                console.log(`Converting ${mapName} from base64 to TTS-compatible URL...`);
                
                // Convert base64 to buffer and optimize
                try {
                  const base64Data = originalMapArtwork.split(',')[1];
                  const imageBuffer = Buffer.from(base64Data, 'base64');
                  
                  // Compress with Sharp for better TTS performance (larger for maps)
                  const compressedBuffer = await sharp(imageBuffer)
                    .jpeg({ quality: 30 })
                    .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
                    .toBuffer();
                  
                  // Create optimized base64 that works with TTS file size limits
                  const optimizedBase64 = `data:image/jpeg;base64,${compressedBuffer.toString('base64')}`;
                  
                  // Check if the optimized base64 is small enough for TTS (< 200KB for maps)
                  if (optimizedBase64.length < 200000) {
                    mapArtworkUrl = optimizedBase64;
                    console.log(`Successfully optimized ${mapName} base64 to ${Math.round(optimizedBase64.length/1024)}KB`);
                  } else {
                    // Always try external upload first for better TTS compatibility
                    try {
                      const { uploadToImgBB, uploadToImgur } = await import('./steam');
                      // Try ImgBB first (better rate limits)
                      const uploadResult = await uploadToImgBB(compressedBuffer);
                      mapArtworkUrl = uploadResult.url;
                      console.log(`Successfully converted ${mapName} to ImgBB URL: ${mapArtworkUrl}`);
                    } catch (uploadError) {
                      console.log(`ImgBB upload failed for ${mapName}: ${uploadError.message}`);
                      // Try Imgur as fallback
                      try {
                        const { uploadToImgur } = await import('./steam');
                        const uploadResult = await uploadToImgur(compressedBuffer);
                        mapArtworkUrl = uploadResult.url;
                        console.log(`Successfully converted ${mapName} to Imgur URL (fallback): ${mapArtworkUrl}`);
                      } catch (imgurError) {
                        // Use the optimized base64 anyway as last resort
                        mapArtworkUrl = optimizedBase64;
                        console.log(`Using optimized base64 for ${mapName} despite upload failures (${Math.round(optimizedBase64.length/1024)}KB)`);
                      }
                    }
                  }
                } catch (conversionError) {
                  console.log(`Conversion error for ${mapName}:`, conversionError.message);
                }
              }
            }
            
            console.log(`Map ${mapName}: Finalized Data =`, JSON.stringify(finalizedMap, null, 2));
            console.log(`Map ${mapName}: Original Artwork = ${originalMapArtwork} (type: ${typeof originalMapArtwork})`);
            console.log(`Map ${mapName}: Final URL = ${mapArtworkUrl} (type: ${typeof mapArtworkUrl})`);
            console.log(`Map ${mapName}: URL check - Valid string? ${typeof mapArtworkUrl === 'string'}, Steam? ${typeof mapArtworkUrl === 'string' && mapArtworkUrl.startsWith('https://steamuserimages')}, Imgur? ${typeof mapArtworkUrl === 'string' && mapArtworkUrl.startsWith('https://i.imgur.com')}`);
            console.log(`Map ${mapName}: Original URL check - Is string? ${typeof originalMapArtwork === 'string'}, Steam? ${typeof originalMapArtwork === 'string' && originalMapArtwork.startsWith('https://steamuserimages')}, Imgur? ${typeof originalMapArtwork === 'string' && originalMapArtwork.startsWith('https://i.imgur.com')}`);
            
            if (mapArtworkUrl && typeof mapArtworkUrl === 'string' && (mapArtworkUrl.startsWith('https://steamuserimages') || mapArtworkUrl.startsWith('https://i.imgur.com') || mapArtworkUrl.startsWith('data:image/'))) {
              // Steam Workshop and Imgur URLs work reliably in TTS
              return {
                "GUID": `map_${index.toString().padStart(6, '0')}`,
                "Name": "Custom_Tile",
                "Transform": {
                  "posX": -10.0 + index * 20.0,
                  "posY": 1.0,
                  "posZ": 10.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 8.0,
                  "scaleY": 1.0,
                  "scaleZ": 8.0
                },
                "Nickname": mapName,
                "Description": generatedContent?.mapIdeas?.find((map: any) => map.name === mapName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 1.0, "g": 1.0, "b": 1.0, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": true,
                "Grid": true,
                "Snap": false,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": false,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": false,
                "CustomImage": {
                  "ImageURL": mapArtworkUrl,
                  "ImageSecondaryURL": "",
                  "ImageScalar": 1.0,
                  "WidthScale": 0.0,
                  "CustomTile": {
                    "Type": 0,
                    "Thickness": 0.1,
                    "Stackable": false,
                    "Stretch": true
                  }
                },
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            } else {
              // Fallback to colored block
              return {
                "GUID": `map_${index.toString().padStart(6, '0')}`,
                "Name": "BlockSquare",
                "Transform": {
                  "posX": -10.0 + index * 20.0,
                  "posY": 1.0,
                  "posZ": 10.0,
                  "rotX": 0.0,
                  "rotY": 0.0,
                  "rotZ": 0.0,
                  "scaleX": 8.0,
                  "scaleY": 0.5,
                  "scaleZ": 8.0
                },
                "Nickname": mapName,
                "Description": generatedContent?.mapIdeas?.find((map: any) => map.name === mapName)?.description || "",
                "GMNotes": "",
                "AltLookAngle": { "x": 0.0, "y": 0.0, "z": 0.0 },
                "ColorDiffuse": { "r": 0.4, "g": 0.6, "b": 0.3, "a": 1.0 },
                "LayoutGroupSortIndex": 0,
                "Value": 0,
                "Locked": true,
                "Grid": true,
                "Snap": false,
                "IgnoreFoW": false,
                "MeasureMovement": false,
                "DragSelectable": true,
                "Autoraise": false,
                "Sticky": true,
                "Tooltip": true,
                "GridProjection": false,
                "HideWhenFaceDown": false,
                "Hands": false,
                "LuaScript": "",
                "LuaScriptState": "",
                "XmlUI": ""
              };
            }
          }));

      // Combine all object states
      ttsSaveFile.ObjectStates = [
        ...cardObjects,
        ...miniatureObjects,
        ...mapObjects
      ];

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

      // Create the TTS save file as the main download - ensure clean JSON
      const saveFileJson = JSON.stringify(ttsSaveFile);
      
      // Log the JSON to debug
      console.log("Generated TTS JSON length:", saveFileJson.length);
      console.log("First 200 chars:", saveFileJson.substring(0, 200));
      console.log("Last 200 chars:", saveFileJson.substring(saveFileJson.length - 200));
      
      // Test JSON validity
      try {
        const testParse = JSON.parse(saveFileJson);
        console.log("JSON validation: PASSED");
      } catch (e) {
        console.log("JSON validation: FAILED", e);
        throw new Error("Generated invalid JSON");
      }
      
      // Return the JSON directly for download
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename="TTS_Save_Test.json"');
      res.send(saveFileJson);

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

  // Proxy endpoint for 3D models (to handle CORS)
  app.get('/api/proxy-model', async (req, res) => {
    try {
      const modelUrl = req.query.url as string;
      if (!modelUrl) {
        return res.status(400).json({ error: 'Model URL is required' });
      }

      console.log('Proxying model request for:', modelUrl);

      // Fetch the model from the external URL
      const response = await fetch(modelUrl);
      
      if (!response.ok) {
        console.error('Failed to fetch model:', response.status, response.statusText);
        return res.status(response.status).json({ error: 'Failed to fetch model' });
      }

      // Get the content type from the response
      const contentType = response.headers.get('content-type');
      console.log('Original content type:', contentType);

      // Stream the file back to the client
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      
      // Log some debug info about the file
      console.log('File size:', buffer.length);
      console.log('First 16 bytes:', buffer.slice(0, 16).toString('hex'));
      
      // Check if it's a valid GLB file
      if (buffer.length >= 12) {
        const magic = buffer.readUInt32LE(0);
        const version = buffer.readUInt32LE(4);
        const length = buffer.readUInt32LE(8);
        
        console.log('GLB magic:', magic.toString(16), 'expected: 46546c67');
        console.log('GLB version:', version);
        console.log('GLB length:', length);
        
        // Check for valid GLB magic number
        if (magic !== 0x46546C67) {
          console.error('Invalid GLB magic number');
          return res.status(422).json({ error: 'Invalid GLB file format' });
        }
      }

      // Set appropriate headers for GLB files
      res.setHeader('Content-Type', 'model/gltf-binary');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      
      res.send(buffer);
    } catch (error) {
      console.error('Error proxying model:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
