import OpenAI from "openai";
import axios from "axios";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface MapProvider {
  name: string;
  description: string;
  cost: string;
  quality: 'High' | 'Medium' | 'Low';
  available: boolean;
}

export const availableProviders: MapProvider[] = [
  {
    name: 'OpenAI DALL-E 3',
    description: 'Enhanced prompts for tactical battle maps with grid overlays',
    cost: 'Included',
    quality: 'High',
    available: !!process.env.OPENAI_API_KEY
  },
  {
    name: 'OpenArt Battle Map',
    description: 'Specialized free battle map generator (requires manual integration)',
    cost: 'Free',
    quality: 'High',
    available: false // Would need API integration
  },
  {
    name: 'Midjourney',
    description: 'Best artistic quality (requires Discord bot integration)',
    cost: '$10/month',
    quality: 'High',
    available: false // Would need Discord bot
  }
];

export async function generateMapWithProvider(
  mapName: string, 
  mapDescription: string, 
  theme: string,
  provider: string = 'dalle3'
): Promise<{ url: string }> {
  
  switch (provider) {
    case 'dalle3':
    default:
      return generateMapWithDALLE3(mapName, mapDescription, theme);
  }
}

async function generateMapWithDALLE3(
  mapName: string, 
  mapDescription: string, 
  theme: string
): Promise<{ url: string }> {
  try {
    // Optimized tactical battle map prompt for DALL-E 3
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
    console.error("Failed to generate map with DALL-E 3:", error);
    throw new Error("Failed to generate map artwork: " + (error as Error).message);
  }
}

// Future: Add Midjourney integration
async function generateMapWithMidjourney(
  mapName: string, 
  mapDescription: string, 
  theme: string
): Promise<{ url: string }> {
  // Would require Discord bot integration or Midjourney API
  throw new Error("Midjourney integration not yet implemented");
}

// Future: Add OpenArt integration  
async function generateMapWithOpenArt(
  mapName: string, 
  mapDescription: string, 
  theme: string
): Promise<{ url: string }> {
  // Would require OpenArt API integration
  throw new Error("OpenArt integration not yet implemented");
}