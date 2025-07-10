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
          content: `You are a professional tabletop game designer with expertise in creating comprehensive, tournament-ready rulesets. Generate complete game content where ALL components work together cohesively. Create games that are immediately playable with clear, unambiguous rules.

CRITICAL COMPONENT MATCHING REQUIREMENT:
You MUST create an individual cardIdea entry for EVERY single card specified in the componentList. If you create 9 cards in the componentList across all decks, you must create exactly 9 matching entries in cardIdeas. Each card name must match exactly between componentList and cardIdeas.

CARD DESCRIPTION REQUIREMENT:
Each card description must specify the exact mechanical game effect. Use specific language like "Draw 2 cards and discard 1", "Move your miniature 3 spaces forward", "Gain 2 victory points", "All players lose 1 resource", "Skip opponent's next turn". Avoid vague descriptions - be precise about what happens when the card is played.

COMPREHENSIVE RULES REQUIREMENTS:
1. **Complete Setup Instructions**: Detailed component placement, starting resources, shuffle procedures
2. **Turn Structure**: Step-by-step turn sequence with specific actions, timing, and component interactions
3. **Detailed Mechanics**: Explain HOW every mechanic works with specific examples and edge cases
4. **Victory Conditions**: Clear, measurable win conditions with exact scoring/achievement criteria
5. **Component Integration**: Rules must specifically reference every card, miniature, and map by name
6. **Gameplay Examples**: Include concrete examples of turns, card interactions, and strategic decisions
7. **Clarifications**: Address common questions, timing conflicts, and rule interactions
8. **Reference Section**: Quick reference for phases, actions, and component effects

PLAYABILITY STANDARDS:
- Players should be able to play immediately after reading rules once
- No ambiguous language or undefined terms
- Clear resolution for conflicts and edge cases
- Balanced mechanics that create meaningful strategic choices
- Scalable rules that work equally well with minimum and maximum player counts

          Respond with JSON in this exact format:
          {
            "rules": "COMPREHENSIVE TOURNAMENT-READY RULES: Include detailed setup (component placement, starting hands, resource distribution), complete turn structure (phases, actions, timing), detailed mechanics explanation with examples, comprehensive victory conditions, component reference guide, gameplay examples, FAQ section, and quick reference summary. Rules must be 2000+ words and immediately playable.",
            "story": "COMPREHENSIVE STORY: Create an engaging, immersive narrative that includes detailed background lore, rich setting descriptions, clear player motivations, character development, and specific story elements that directly integrate with the game mechanics. The story should establish the world, explain the central conflict, provide context for all components, and create emotional investment for players. Include specific details about the setting, atmosphere, key characters, and how the story unfolds through gameplay. Make it compelling and memorable.",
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
            "cardIdeas": [{"name": "Card Name", "type": "action/event/resource/character", "description": "Specific mechanical effect like 'Draw 2 cards' or 'Move miniature 3 spaces' or 'Gain 1 victory point'", "mechanics": "Detailed rules interaction and timing", "deckName": "Deck Name"}],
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
          - Mechanics: ${(concept.mechanics || []).join(", ") || "Design appropriate mechanics"}
          - Victory Conditions: ${(concept.victoryConditions || []).join(", ") || "Determine optimal win conditions"}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}  
          - Complexity: ${concept.complexity}
          
          **Component Guidance**:
          - Expected Component Types: ${(concept.componentTypes || []).join(", ") || "Design comprehensive components"}
          - Key Features to Include: ${concept.keyFeatures || "Focus on innovation and engagement"}
          
          DESIGN REQUIREMENTS:
          1. **Story Integration**: Weave the specified story elements and central conflict throughout the narrative
          2. **Atmosphere Consistency**: Ensure all components reflect the desired atmosphere and tone
          3. **Component Coherence**: Create rules that specifically reference the components you design
          4. **Victory Alignment**: Implement the specified victory conditions within the game mechanics
          5. **Audience Appropriateness**: Design complexity and themes suitable for the target audience
          
          STORY REQUIREMENTS:
          - Create a compelling narrative with rich world-building and character development
          - Include detailed background lore that explains the game world's history and current situation
          - Establish clear player motivations and roles within the story
          - Integrate story elements with game mechanics so gameplay feels thematically consistent
          - Provide context for all game components through the narrative
          - Create emotional investment and immersion for players
          - Make the story memorable and engaging, not just functional
          
          COMPONENT SPECIFICATION:
          - Create ${(concept.componentTypes || []).length > 0 ? (concept.componentTypes || []).join(", ") : "a comprehensive set of game components"}
          - Organize cards into logical decks with meaningful quantities
          - Design miniatures that represent key characters or pieces from the story
          - Create maps that feature locations central to the conflict and gameplay
          
          CRITICAL CARD REQUIREMENT:
          - You MUST create an individual cardIdea entry for EVERY SINGLE card listed in the componentList
          - If componentList has 9 cards total across all decks, cardIdeas must have exactly 9 entries
          - Each card in componentList.decks[].cards must have a corresponding entry in cardIdeas with matching name and deckName
          - Do not create placeholder or duplicate cards - each card must be unique and meaningful
          
          CARD DESCRIPTION REQUIREMENTS:
          - Each card description must explain the specific mechanical effect on gameplay
          - Action cards: Describe what action the player takes and its immediate consequences
          - Event cards: Explain how the event changes the game state or affects all players
          - Resource cards: Detail what resources are gained or how they're used
          - Character cards: Specify abilities, stats, or special powers
          - Include specific game mechanics like "Draw 2 cards", "Move 3 spaces", "Gain 1 victory point", "Skip opponent's turn"
          - Descriptions should reference the rules and explain exactly what happens when the card is played
          
          COMPREHENSIVE RULES REQUIREMENTS:
          - Create a complete 2000+ word rulebook that players can use immediately
          - Include detailed setup with exact component placement and quantities
          - Provide step-by-step turn sequence with all phases clearly defined
          - Explain every mechanic with concrete examples and edge case resolutions
          - Reference ALL components by name throughout the rules
          - Include gameplay examples showing card interactions and strategic decisions
          - Provide FAQ section addressing common rules questions
          - Create quick reference summary for easy gameplay
          - Ensure rules work perfectly for ${concept.playerCount} players
          - Balance mechanics to create meaningful strategic choices
          - Address timing conflicts and interaction priorities
          
          PLAYABILITY FOCUS:
          - Rules must be tournament-ready and unambiguous
          - Players should understand the game after one read-through
          - Every component must have a clear purpose and mechanical function
          - Victory conditions must be precise and measurable
          - Include examples of complete turns and winning scenarios
          
          Generate 8-12 total components with cohesive theming and comprehensive mechanical integration.`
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
          - Mechanics: ${(concept.mechanics || []).join(", ")}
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

export async function regenerateRules(concept: GameConcept, currentRules?: string): Promise<{rules: string, componentList: {decks: Array<{deckName: string, cards: Array<{name: string, quantity: number}>}>, miniatures: string[], maps: string[]}, cardIdeas: Array<{name: string, type: string, description: string, mechanics: string, deckName: string}>, miniatureIdeas: Array<{name: string, type: string, description: string, role: string}>, mapIdeas: Array<{name: string, type: string, description: string, features: string[]}>}> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: `You are a professional tabletop game designer with expertise in creating comprehensive, tournament-ready rulesets. Generate complete game rules that are immediately playable with clear, unambiguous instructions.

COMPREHENSIVE RULES REQUIREMENTS:
1. **Complete Setup Instructions**: Detailed component placement, starting resources, shuffle procedures
2. **Turn Structure**: Step-by-step turn sequence with specific actions, timing, and component interactions  
3. **Detailed Mechanics**: Explain HOW every mechanic works with specific examples and edge cases
4. **Victory Conditions**: Clear, measurable win conditions with exact scoring/achievement criteria
5. **Component Integration**: Rules must specifically reference every component by name
6. **Gameplay Examples**: Include concrete examples of turns, card interactions, and strategic decisions
7. **Clarifications**: Address common questions, timing conflicts, and rule interactions
8. **Reference Section**: Quick reference for phases, actions, and component effects

PLAYABILITY STANDARDS:
- Players should be able to play immediately after reading rules once
- No ambiguous language or undefined terms  
- Clear resolution for conflicts and edge cases
- Balanced mechanics that create meaningful strategic choices
- Rules must be 2000+ words and tournament-ready`
        },
        {
          role: "user",
          content: `Create comprehensive game rules for a ${concept.genre} tabletop game with ${concept.theme} theme.
          
          Game Details:
          - Mechanics: ${(concept.mechanics || []).join(", ")}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}
          - Complexity: ${concept.complexity}
          - Description: ${concept.description}
          
          ${currentRules ? `Current rules to improve upon:\n${currentRules}\n\n` : ""}
          
          **REQUIRED RULE SECTIONS (2000+ words total):**
          
          1. **OVERVIEW & OBJECTIVE** (200 words)
             - Game summary, theme integration, victory overview
          
          2. **COMPONENTS & SETUP** (400 words)
             - Complete component list with quantities
             - Detailed setup instructions with component placement
             - Starting conditions for all player counts
          
          3. **GAMEPLAY STRUCTURE** (600 words)
             - Complete turn sequence with phases
             - Action types and timing
             - Player interaction mechanics
             - Resource management systems
          
          4. **DETAILED MECHANICS** (500 words)
             - How each game mechanic works with examples
             - Card effects and interactions
             - Movement, combat, or other core systems
             - Edge case resolutions
          
          5. **VICTORY CONDITIONS** (200 words)
             - Exact win conditions with measurable criteria
             - Scoring systems (if applicable)
             - Tie-breaking procedures
          
          6. **GAMEPLAY EXAMPLES** (300 words)
             - Sample turns showing mechanics in action
             - Strategy examples and decision points
             - Common scenarios and their resolutions
          
          7. **QUICK REFERENCE** (100 words)
             - Phase summary, key rules reminders
          
          **COMPONENT INTEGRATION:**
          - Reference specific component names throughout rules
          - Explain purpose and mechanics of every component
          - Create cohesive game system where all parts work together
          
          Respond with JSON in this exact format:
          {
            "rules": "2000+ word comprehensive rulebook with all 7 required sections, detailed component integration, gameplay examples, and tournament-ready clarity",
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
            "cardIdeas": [
              {
                "name": "Attack",
                "type": "action",
                "description": "Deal 2 damage to target enemy miniature within 3 spaces",
                "mechanics": "Targeted damage with range limitation",
                "deckName": "Action Cards"
              },
              {
                "name": "Defend",
                "type": "action", 
                "description": "Reduce incoming damage by 1 for the rest of this turn",
                "mechanics": "Damage reduction buff with turn duration",
                "deckName": "Action Cards"
              }
            ],
            "miniatureIdeas": [
              {
                "name": "Miniature Name 1",
                "type": "character",
                "description": "Heavily armored tank commander with tactical expertise",
                "role": "Leader unit with command abilities"
              },
              {
                "name": "Miniature Name 2", 
                "type": "vehicle",
                "description": "Fast scout vehicle with reconnaissance capabilities",
                "role": "Mobile unit for area control"
              }
            ],
            "mapIdeas": [
              {
                "name": "Map Name 1",
                "type": "battlefield",
                "description": "Urban combat zone with destroyed buildings and cover",
                "features": ["Rubble barriers", "Strategic chokepoints", "Elevated positions"]
              },
              {
                "name": "Map Name 2",
                "type": "terrain", 
                "description": "Open desert battlefield with scattered rocky outcrops",
                "features": ["Sand dunes", "Rock formations", "Clear firing lanes"]
              }
            ]
          }
          
          CRITICAL: Create entries for EVERY component in componentList:
          - cardIdeas entry for EVERY card (if 9 cards total, create exactly 9 cardIdeas)
          - miniatureIdeas entry for EVERY miniature listed
          - mapIdeas entry for EVERY map listed`
        }
      ],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0].message.content || "{}";
    const result = JSON.parse(rawContent);
    return {
      rules: result.rules || currentRules || "",
      componentList: result.componentList || { decks: [], miniatures: [], maps: [] },
      cardIdeas: result.cardIdeas || [],
      miniatureIdeas: result.miniatureIdeas || [],
      mapIdeas: result.mapIdeas || []
    };
  } catch (error) {
    console.error("Failed to regenerate rules:", error);
    throw new Error("Failed to regenerate rules: " + (error as Error).message);
  }
}

export async function syncAssetsWithRules(currentRules: string, currentAssets: GeneratedContent): Promise<GeneratedContent> {
  try {
    // Ensure all arrays exist before template string processing
    const safeCurrentAssets = {
      ...currentAssets,
      componentList: {
        decks: Array.isArray(currentAssets.componentList?.decks) ? currentAssets.componentList.decks : [],
        miniatures: Array.isArray(currentAssets.componentList?.miniatures) ? currentAssets.componentList.miniatures : [],
        maps: Array.isArray(currentAssets.componentList?.maps) ? currentAssets.componentList.maps : []
      },
      cardIdeas: Array.isArray(currentAssets.cardIdeas) ? currentAssets.cardIdeas : [],
      miniatureIdeas: Array.isArray(currentAssets.miniatureIdeas) ? currentAssets.miniatureIdeas : [],
      mapIdeas: Array.isArray(currentAssets.mapIdeas) ? currentAssets.mapIdeas : []
    };

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are a professional tabletop game designer. Your task is to create assets that EXACTLY match the component list from the rules. 

CRITICAL REQUIREMENT: Follow the component list precisely - do not add, remove, or rename any components. Create assets for ONLY the exact components listed.

EXACT MATCHING RULES:
1. Card assets must match the exact card names and quantities from each deck
2. Miniature assets must use the exact miniature names from the list
3. Map assets must use the exact map names from the list
4. Do not create additional assets beyond what's listed
5. Do not modify component names or quantities
6. Ensure every listed component gets a corresponding asset description

CARD DESCRIPTION REQUIREMENTS:
- Each card description must explain the specific mechanical effect on gameplay
- Action cards: Describe what action the player takes and its immediate consequences
- Event cards: Explain how the event changes the game state or affects all players
- Resource cards: Detail what resources are gained or how they're used
- Character cards: Specify abilities, stats, or special powers
- Include specific game mechanics like "Draw 2 cards", "Move 3 spaces", "Gain 1 victory point", "Skip opponent's turn"
- Descriptions should reference the rules and explain exactly what happens when the card is played
- Avoid vague descriptions like "A game component" - be precise about mechanical effects`
        },
        {
          role: "user",
          content: `Current Game Rules:\n${currentRules}

Component List from Rules:
Decks: ${safeCurrentAssets.componentList.decks.map(deck => 
  `${deck.deckName}: ${(deck.cards || []).map(card => `${card.name} (x${card.quantity})`).join(', ')}`
).join('; ') || 'Extract from rules'}
Miniatures: ${safeCurrentAssets.componentList.miniatures.join(', ') || 'Extract from rules'}
Maps: ${safeCurrentAssets.componentList.maps.join(', ') || 'Extract from rules'}

Current Assets:
Cards: ${safeCurrentAssets.cardIdeas.map(c => `${c.name} (${c.type}): ${c.description}`).join(', ') || 'None'}
Miniatures: ${safeCurrentAssets.miniatureIdeas.map(m => `${m.name} (${m.type}): ${m.description}`).join(', ') || 'None'}
Maps: ${safeCurrentAssets.mapIdeas.map(m => `${m.name} (${m.type}): ${m.description}`).join(', ') || 'None'}

**CRITICAL TASK: Create assets for EXACTLY the components listed below. Do not add, remove, or rename any components.**

**REQUIRED EXACT MATCHES:**
- For each card in the component list decks, create a cardIdeas entry with the EXACT same name
- For each miniature in the component list, create a miniatureIdeas entry with the EXACT same name  
- For each map in the component list, create a mapIdeas entry with the EXACT same name
- Preserve all deck names and card quantities exactly as specified
- Do not create any additional assets beyond what's listed

**CARD DESCRIPTION EXAMPLES:**
- "Draw 2 cards from your deck and discard 1 card"
- "Move your miniature up to 3 spaces in any direction"
- "Gain 2 victory points immediately"
- "All other players lose 1 resource of their choice"
- "Skip your opponent's next turn"
- "Destroy target enemy miniature within 2 spaces"
- "Heal 3 damage from any friendly miniature"

**VERIFICATION CHECKLIST:**
1. Every card name in componentList.decks appears in cardIdeas with matching deckName
2. Every miniature name in componentList.miniatures appears in miniatureIdeas
3. Every map name in componentList.maps appears in mapIdeas
4. No extra assets are created beyond the component list
5. All names match exactly (case-sensitive)

**CRITICAL: All componentList fields MUST be arrays, never strings**

Respond with JSON in this exact format:
{
  "rules": "${currentRules}",
  "story": "${safeCurrentAssets.story || ''}",
  "componentList": {
    "decks": [ARRAY OF DECK OBJECTS - COPY EXACTLY],
    "miniatures": [ARRAY OF STRINGS - COPY EXACTLY],
    "maps": [ARRAY OF STRINGS - COPY EXACTLY]
  },
  "cardIdeas": [ARRAY OF CARD OBJECTS],
  "miniatureIdeas": [ARRAY OF MINIATURE OBJECTS],
  "mapIdeas": [ARRAY OF MAP OBJECTS]
}

**ARRAY FORMAT REQUIREMENTS:**
- decks: Array of objects with deckName and cards properties
- miniatures: Array of strings (miniature names)  
- maps: Array of strings (map names)
- cardIdeas: Array of objects with name, type, description, mechanics, deckName
- miniatureIdeas: Array of objects with name, type, description, role
- mapIdeas: Array of objects with name, type, description, features

**DO NOT use strings like "Extract from rules" - use empty arrays [] if no components exist**`
        }
      ],
      response_format: { type: "json_object" },
    });

    const rawContent = response.choices[0].message.content || "{}";
    const result = JSON.parse(rawContent);
    
    // Ensure componentList arrays are properly formatted
    if (!result.componentList) {
      result.componentList = { decks: [], miniatures: [], maps: [] };
    }
    
    // Convert any non-array values to proper arrays
    result.componentList.decks = Array.isArray(result.componentList.decks) ? result.componentList.decks : [];
    result.componentList.miniatures = Array.isArray(result.componentList.miniatures) ? result.componentList.miniatures : [];
    result.componentList.maps = Array.isArray(result.componentList.maps) ? result.componentList.maps : [];
    
    // Ensure other arrays are properly formatted
    result.cardIdeas = Array.isArray(result.cardIdeas) ? result.cardIdeas : [];
    result.miniatureIdeas = Array.isArray(result.miniatureIdeas) ? result.miniatureIdeas : [];
    result.mapIdeas = Array.isArray(result.mapIdeas) ? result.mapIdeas : [];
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
Decks: ${(components.componentList?.decks || []).map(deck => 
  `${deck.deckName}: ${(deck.cards || []).map(card => `${card.name} (x${card.quantity})`).join(', ')}`
).join('; ') || 'None'}
Miniatures: ${(components.miniatureIdeas || []).map(m => m.name).join(', ') || 'None'}
Maps: ${(components.mapIdeas || []).map(m => m.name).join(', ') || 'None'}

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