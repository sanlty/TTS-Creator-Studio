import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface GameConcept {
  genre: string;
  theme: string;
  mechanics: string[];
  playerCount: string;
  duration: string;
  complexity: string;
  description: string;
  // Enhanced fields for better AI prompts
  setting: string;
  atmosphere: string;
  victoryConditions: string[];
  keyFeatures: string;
  targetAudience: string;
  storyElements: string;
  componentTypes: string[];
  conflict: string;
}

export interface GeneratedContent {
  rules: string;
  story: string;
  componentList: {
    decks: Array<{
      deckName: string;
      cards: Array<{
        name: string;
        quantity: number;
      }>;
    }>;
    miniatures: string[];
    maps: string[];
  };
  cardIdeas: Array<{
    name: string;
    type: string;
    description: string;
    mechanics: string;
    deckName: string;
  }>;
  miniatureIdeas: Array<{
    name: string;
    type: string;
    description: string;
    role: string;
  }>;
  mapIdeas: Array<{
    name: string;
    type: string;
    description: string;
    features: string[];
  }>;
}

export async function generateGameContent(concept: GameConcept): Promise<GeneratedContent> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a professional tabletop game designer. Generate comprehensive game content where ALL components work together cohesively. The rules must reference specific cards, miniatures, and maps that you create. Create a unified game system where:
          1. Rules mention specific card names, miniature types, and map features
          2. Cards support the exact mechanics described in the rules  
          3. Miniatures represent characters/pieces mentioned in the rules
          4. Maps contain the terrain/locations referenced in the rules
          
          Respond with JSON in this exact format:
          {
            "rules": "Complete game rules that specifically name and reference the cards, miniatures, and maps you create. Include setup mentioning specific components, turn structure using specific card types, and victory conditions involving specific miniatures or map features.",
            "story": "Engaging backstory that explains the world where these specific components exist",
            "componentList": {
              "decks": [
                {
                  "deckName": "Action Cards",
                  "cards": [
                    {"name": "Attack", "quantity": 4},
                    {"name": "Defend", "quantity": 3}
                  ]
                },
                {
                  "deckName": "Event Cards", 
                  "cards": [
                    {"name": "Storm", "quantity": 2}
                  ]
                }
              ],
              "miniatures": ["Miniature Name 1", "Miniature Name 2"],
              "maps": ["Map Name 1", "Map Name 2"]
            },
            "cardIdeas": [{"name": "Card Name", "type": "spell/action/character", "description": "What the card does in the context of the rules", "mechanics": "Specific game mechanics from the rules", "deckName": "Deck Name"}],
            "miniatureIdeas": [{"name": "Miniature Name", "type": "character/monster/token", "description": "Visual description matching rules context", "role": "Specific role mentioned in the rules"}],
            "mapIdeas": [{"name": "Map Name", "type": "board/terrain", "description": "Map description with features mentioned in rules", "features": ["feature1", "feature2"]}]
          }`
        },
        {
          role: "user",
          content: `Design a complete ${concept.genre} game with detailed specifications:

          **Core Concept**: ${concept.description}
          
          **Game World**:
          - Theme: ${concept.theme}
          - Setting: ${concept.setting || "Not specified"}
          - Atmosphere: ${concept.atmosphere || "Balanced"}
          - Central Conflict: ${concept.conflict || "Players compete for victory"}
          
          **Story & Narrative**:
          - Story Elements: ${concept.storyElements || "Create an engaging backstory that fits the theme"}
          - Target Audience: ${concept.targetAudience || "General board game enthusiasts"}
          
          **Game Parameters**:
          - Mechanics: ${concept.mechanics.join(", ") || "Design appropriate mechanics"}
          - Victory Conditions: ${concept.victoryConditions.join(", ") || "Determine optimal win conditions"}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}  
          - Complexity: ${concept.complexity}
          
          **Component Guidance**:
          - Expected Component Types: ${concept.componentTypes.join(", ") || "Design comprehensive components"}
          - Key Features to Include: ${concept.keyFeatures || "Focus on innovation and engagement"}
          
          DESIGN REQUIREMENTS:
          1. **Story Integration**: Weave the specified story elements and central conflict throughout the narrative
          2. **Atmosphere Consistency**: Ensure all components reflect the desired atmosphere and tone
          3. **Component Coherence**: Create rules that specifically reference the components you design
          4. **Victory Alignment**: Implement the specified victory conditions within the game mechanics
          5. **Audience Appropriateness**: Design complexity and themes suitable for the target audience
          
          COMPONENT SPECIFICATION:
          - Create ${concept.componentTypes.length > 0 ? concept.componentTypes.join(", ") : "a comprehensive set of game components"}
          - Organize cards into logical decks with meaningful quantities
          - Design miniatures that represent key characters or pieces from the story
          - Create maps that feature locations central to the conflict and gameplay
          
          RULES INTEGRATION:
          - Reference ALL components by name in the rules
          - Explain how each component type functions within the game system
          - Connect victory conditions to specific component interactions
          - Include setup instructions that use the exact component names and quantities
          
          Generate 8-12 total components with cohesive theming and clear mechanical integration.`
        }
      ],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0].message.content || "{}";
    console.log("Raw OpenAI response:", rawContent);
    const result = JSON.parse(rawContent);
    console.log("Parsed result:", result);
    console.log("Result keys:", Object.keys(result));
    return result as GeneratedContent;
  } catch (error) {
    console.error("Failed to generate game content:", error);
    throw new Error("Failed to generate game content: " + (error as Error).message);
  }
}

export async function generateCardArtwork(cardName: string, cardDescription: string, theme: string): Promise<{ url: string }> {
  try {
    // Create a safer, more descriptive prompt that focuses on visual elements rather than actions
    const sanitizedPrompt = `Tabletop game card artwork showing "${cardName}" from a ${theme} themed board game. Visual design for a strategy card game featuring futuristic vehicles and mechanical elements. Detailed illustration with vibrant colors, centered composition, suitable for card game artwork, high quality digital art style`;
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: sanitizedPrompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    return { url: response.data[0].url };
  } catch (error) {
    console.error("Failed to generate card artwork:", error);
    throw new Error("Failed to generate card artwork: " + (error as Error).message);
  }
}

export async function generateMiniatureArtwork(miniatureName: string, miniatureDescription: string, theme: string): Promise<{ url: string }> {
  try {
    // Enhanced prompt optimized for 3D model conversion with blank background and circular base
    const miniaturePrompt = `Professional tabletop miniature: "${miniatureName}". ${miniatureDescription}. 
    
CRITICAL REQUIREMENTS for 3D conversion:
- BLANK WHITE BACKGROUND ONLY (no scenery, props, or environmental elements)
- FULL-BODY character view (complete figure from head to feet, no cropping)
- Standing upright pose on a CIRCULAR BASE, perfectly centered in frame
- CIRCULAR MINIATURE BASE clearly visible at the feet (like standard tabletop gaming miniatures)
- Clear silhouette with well-defined proportions
- ${theme} theme with detailed armor, weapons, and accessories
- Front-facing or slight 3/4 view angle
- High contrast between character and blank background
- All body parts clearly visible and defined
- Circular base should be proportional to miniature size (standard gaming miniature proportions)
- Suitable for miniature figure casting and 3D printing
- Professional painted miniature aesthetic with circular base
- NO partial body shots, close-ups, or environmental backgrounds
- Character must be isolated on pure white background`;
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: miniaturePrompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    return { url: response.data[0].url };
  } catch (error) {
    console.error("Failed to generate miniature artwork:", error);
    throw new Error("Failed to generate miniature artwork: " + (error as Error).message);
  }
}

export async function generateMapArtwork(mapName: string, mapDescription: string, theme: string): Promise<{ url: string }> {
  try {
    // Enhanced tactical battle map prompt optimized for DALL-E 3
    const tacticalPrompt = `Professional D&D tactical battle map: "${mapName}". ${mapDescription}. 
    
Requirements:
- Top-down bird's eye view
- ${theme} theme
- Square grid overlay (5ft x 5ft squares clearly visible)
- Strategic terrain features for tactical combat
- High contrast colors for miniature visibility
- Clean geometric battlefield layout
- Professional tabletop gaming quality
- Suitable for 30x30 foot combat area
- Detailed terrain but not cluttered
- Battle-ready tactical map design`;
    
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: tacticalPrompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    return { url: response.data[0].url };
  } catch (error) {
    console.error("Failed to generate map artwork:", error);
    throw new Error("Failed to generate map artwork: " + (error as Error).message);
  }
}

export async function generateCardFrame(cardName: string, cardDescription: string, theme: string, cardType: string, frameColor?: string): Promise<{ url: string }> {
  // Return a CSS-based frame instead of generating with AI
  const color = frameColor || '#8B5CF6'; // Default purple
  const frameData = {
    color: color,
    theme: theme,
    cardType: cardType,
    cardName: cardName
  };
  
  // Return a data URL that indicates this is a CSS frame
  return { 
    url: `css-frame:${JSON.stringify(frameData)}` 
  };
}

export async function regenerateStory(concept: GameConcept, currentStory?: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: "You are a creative storyteller and tabletop game designer. Generate engaging, immersive stories for tabletop games that enhance gameplay and create memorable experiences."
        },
        {
          role: "user",
          content: `Create an engaging story for a ${concept.genre} tabletop game with ${concept.theme} theme.
          
          Game Details:
          - Mechanics: ${concept.mechanics.join(", ")}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}
          - Complexity: ${concept.complexity}
          - Description: ${concept.description}
          
          ${currentStory ? `Current story to improve upon:\n${currentStory}\n\n` : ""}
          
          Generate a compelling narrative that includes background lore, setting details, player motivations, and how the story integrates with gameplay mechanics. Make it engaging for ${concept.playerCount} players.`
        }
      ],
    });

    return response.choices[0].message.content || currentStory || "";
  } catch (error) {
    console.error("Failed to regenerate story:", error);
    throw new Error("Failed to regenerate story: " + (error as Error).message);
  }
}

export async function regenerateRules(concept: GameConcept, currentRules?: string): Promise<{rules: string, componentList: {cards: string[], miniatures: string[], maps: string[]}}> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: "You are a professional tabletop game designer. Generate clear, balanced, and engaging game rules that enhance gameplay experience. Include a specific list of components needed for the game."
        },
        {
          role: "user",
          content: `Create comprehensive game rules for a ${concept.genre} tabletop game with ${concept.theme} theme.
          
          Game Details:
          - Mechanics: ${concept.mechanics.join(", ")}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}
          - Complexity: ${concept.complexity}
          - Description: ${concept.description}
          
          ${currentRules ? `Current rules to improve upon:\n${currentRules}\n\n` : ""}
          
          Generate detailed, well-structured rules that include setup, turn structure, win conditions, and clear explanations of game mechanics. Make sure the rules are balanced for ${concept.playerCount} players and match the ${concept.complexity} complexity level.
          
          IMPORTANT: Create a comprehensive list of all components needed for the game, organizing cards into logical decks with quantities, then write rules that reference these components by name.
          
          Respond with JSON in this exact format:
          {
            "rules": "Complete game rules that specifically name and reference the cards, miniatures, and maps",
            "componentList": {
              "decks": [
                {
                  "deckName": "Action Cards",
                  "cards": [
                    {"name": "Attack", "quantity": 4},
                    {"name": "Defend", "quantity": 3}
                  ]
                }
              ],
              "miniatures": ["Miniature Name 1", "Miniature Name 2"],
              "maps": ["Map Name 1", "Map Name 2"]
            }
          }`
        }
      ],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0].message.content || "{}";
    const result = JSON.parse(rawContent);
    return {
      rules: result.rules || currentRules || "",
      componentList: result.componentList || { decks: [], miniatures: [], maps: [] }
    };
  } catch (error) {
    console.error("Failed to regenerate rules:", error);
    throw new Error("Failed to regenerate rules: " + (error as Error).message);
  }
}

export async function syncAssetsWithRules(currentRules: string, currentAssets: GeneratedContent): Promise<GeneratedContent> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional tabletop game designer. Analyze the provided game rules and create assets (cards, miniatures, maps) that match exactly what is described or referenced in the rules. Use the component list to ensure perfect alignment between rules and components."
        },
        {
          role: "user",
          content: `Current Game Rules:\n${currentRules}

Component List from Rules:
Decks: ${currentAssets.componentList?.decks?.map(deck => 
  `${deck.deckName}: ${deck.cards.map(card => `${card.name} (x${card.quantity})`).join(', ')}`
).join('; ') || 'Extract from rules'}
Miniatures: ${currentAssets.componentList?.miniatures?.join(', ') || 'Extract from rules'}
Maps: ${currentAssets.componentList?.maps?.join(', ') || 'Extract from rules'}

Current Assets:
Cards: ${currentAssets.cardIdeas?.map(c => `${c.name} (${c.type}): ${c.description}`).join(', ') || 'None'}
Miniatures: ${currentAssets.miniatureIdeas?.map(m => `${m.name} (${m.type}): ${m.description}`).join(', ') || 'None'}
Maps: ${currentAssets.mapIdeas?.map(m => `${m.name} (${m.type}): ${m.description}`).join(', ') || 'None'}

Please create new assets that perfectly match the component list and rules. Create detailed descriptions for each component mentioned in the rules.

Respond with JSON in this exact format:
{
  "rules": "${currentRules}",
  "story": "${currentAssets.story || ''}",
  "componentList": {
    "decks": [
      {
        "deckName": "Action Cards",
        "cards": [
          {"name": "Attack", "quantity": 4},
          {"name": "Defend", "quantity": 3}
        ]
      }
    ],
    "miniatures": ["Miniature Name 1", "Miniature Name 2"],
    "maps": ["Map Name 1", "Map Name 2"]
  },
  "cardIdeas": [{"name": "Card Name", "type": "spell/action/character", "description": "What the card does", "mechanics": "Game mechanics", "deckName": "Deck Name"}],
  "miniatureIdeas": [{"name": "Miniature Name", "type": "character/monster/token", "description": "Visual description", "role": "Role in game"}],
  "mapIdeas": [{"name": "Map Name", "type": "board/terrain", "description": "Map description", "features": ["feature1", "feature2"]}]
}`
        }
      ],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0].message.content || "{}";
    const result = JSON.parse(rawContent);
    return result as GeneratedContent;
  } catch (error) {
    console.error("Failed to sync assets with rules:", error);
    throw new Error("Failed to sync assets with rules: " + (error as Error).message);
  }
}

export async function generateTTSScript(gameRules: string, components: GeneratedContent, concept: GameConcept): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: `You are an expert Tabletop Simulator Lua scripting developer. Generate ONLY valid Lua syntax - no JavaScript, TypeScript, or other language syntax.

CRITICAL: Only use Lua syntax. Common mistakes to avoid:
- Use "==" for equality, not "==="
- Use "~=" for not equal, not "!="
- Use "and" and "or", not "&&" and "||"
- Use "not" for negation, not "!"
- Do not use "const", "let", "var", "function", "is", "typeof"
- Use Lua table syntax: {key = value}, not {key: value}

Create scripts that handle:
- Game setup and component spawning
- Turn management and player actions
- Card mechanics and deck management
- Victory condition checking
- UI elements for game state

Use proper TTS Lua API functions like getObjectFromGUID(), spawnObject(), Player[], etc.`
        },
        {
          role: "user",
          content: `Game Concept:
Genre: ${concept.genre}
Theme: ${concept.theme}
Player Count: ${concept.playerCount}
Complexity: ${concept.complexity}

Game Rules:
${gameRules}

Components:
Decks: ${components.componentList?.decks?.map(deck => 
  `${deck.deckName}: ${deck.cards.map(card => `${card.name} (x${card.quantity})`).join(', ')}`
).join('; ') || 'None'}
Miniatures: ${components.miniatureIdeas?.map(m => m.name).join(', ') || 'None'}
Maps: ${components.mapIdeas?.map(m => m.name).join(', ') || 'None'}

Generate a comprehensive TTS Lua script that automates the game mechanics described in the rules. Include:

1. Global script with game setup, turn management, and victory conditions
2. Object scripts for cards with their specific mechanics
3. Board/table scripts for map interactions
4. UI creation for game state tracking
5. Helper functions for common operations

Make the script modular, well-commented, and production-ready for Tabletop Simulator.`
        }
      ]
    });

    let script = response.choices[0].message.content || "-- Failed to generate script";
    
    // Fix common JavaScript/TypeScript syntax that might leak into Lua
    script = script
      .replace(/\bconst\s+/g, 'local ')
      .replace(/\blet\s+/g, 'local ')
      .replace(/\bvar\s+/g, 'local ')
      .replace(/\bfunction\s+([a-zA-Z_]\w*)\s*\(/g, 'function $1(')
      .replace(/===/g, '==')
      .replace(/!==/g, '~=')
      .replace(/!=/g, '~=')
      .replace(/&&/g, ' and ')
      .replace(/\|\|/g, ' or ')
      .replace(/\bis\b/g, '==')
      .replace(/\btypeof\b/g, 'type')
      .replace(/\bnull\b/g, 'nil')
      .replace(/\bundefined\b/g, 'nil')
      .replace(/(\w+):\s*([^,}]+)/g, '$1 = $2')  // Convert object syntax {key: value} to {key = value}
      .replace(/\bfalse\b/g, 'false')
      .replace(/\btrue\b/g, 'true');
    
    return script;
  } catch (error) {
    console.error("Failed to generate TTS script:", error);
    throw new Error("Failed to generate TTS script: " + (error as Error).message);
  }
}

export async function refineGameRules(currentRules: string, feedback: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a professional tabletop game designer. Refine the provided game rules based on user feedback. Maintain game balance and clarity while incorporating the requested changes."
        },
        {
          role: "user",
          content: `Current Rules:\n${currentRules}\n\nUser Feedback:\n${feedback}\n\nPlease refine these rules based on the feedback while maintaining game balance and clarity.`
        }
      ],
    });

    return response.choices[0].message.content || currentRules;
  } catch (error) {
    console.error("Failed to refine game rules:", error);
    throw new Error("Failed to refine game rules: " + (error as Error).message);
  }
}