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
}

export interface GeneratedContent {
  rules: string;
  story: string;
  cardIdeas: Array<{
    name: string;
    type: string;
    description: string;
    mechanics: string;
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
          content: `You are a professional tabletop game designer. Generate comprehensive game content based on the provided concept. Use ALL the provided information including genre, theme, mechanics, player count, duration, complexity, and especially the description to create cohesive content. Respond with JSON in this exact format:
          {
            "rules": "Complete game rules with setup, turn structure, and victory conditions",
            "story": "Engaging backstory and theme description that brings the game concept to life",
            "cardIdeas": [{"name": "Card Name", "type": "spell/action/character", "description": "What the card does", "mechanics": "Game mechanics"}],
            "miniatureIdeas": [{"name": "Miniature Name", "type": "character/monster/token", "description": "Visual description", "role": "Role in game"}],
            "mapIdeas": [{"name": "Map Name", "type": "board/terrain", "description": "Map description", "features": ["feature1", "feature2"]}]
          }`
        },
        {
          role: "user",
          content: `Use this game description as the primary inspiration: "${concept.description}"

          Build a complete ${concept.genre} tabletop game around this concept with ${concept.theme} theme.
          
          Game Parameters:
          - Mechanics: ${concept.mechanics.join(", ")}
          - Players: ${concept.playerCount}
          - Duration: ${concept.duration}  
          - Complexity: ${concept.complexity}
          
          Create all content based on the provided description. The story should bring the description to life, rules should implement the described concept, and all cards/miniatures/maps should directly support the game described.
          
          Generate 8-12 card ideas, 6-10 miniature ideas, and 3-5 map ideas that all connect to the core game description.`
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
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: `Fantasy trading card artwork for "${cardName}". ${cardDescription}. Art style: ${theme} theme, detailed illustration suitable for a tabletop card game, centered composition, vibrant colors, high quality digital art`,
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
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: `Tabletop miniature reference art for "${miniatureName}". ${miniatureDescription}. Art style: ${theme} theme, miniature figure design, clear details suitable for 3D printing or miniature painting, neutral background, high contrast, detailed character design`,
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
    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt: `Tabletop game board map for "${mapName}". ${mapDescription}. Art style: ${theme} theme, top-down view, game board layout, clear grid or hex pattern, detailed terrain features, suitable for tabletop gaming, high contrast for visibility`,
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

export async function regenerateRules(concept: GameConcept, currentRules?: string): Promise<string> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: "You are a professional tabletop game designer. Generate clear, balanced, and engaging game rules that enhance gameplay experience."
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
          
          Generate detailed, well-structured rules that include setup, turn structure, win conditions, and clear explanations of game mechanics. Make sure the rules are balanced for ${concept.playerCount} players and match the ${concept.complexity} complexity level.`
        }
      ],
    });

    return response.choices[0].message.content || currentRules || "";
  } catch (error) {
    console.error("Failed to regenerate rules:", error);
    throw new Error("Failed to regenerate rules: " + (error as Error).message);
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