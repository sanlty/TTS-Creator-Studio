import axios from 'axios';
import FormData from 'form-data';

export interface SteamUploadResponse {
  url: string;
  fileId?: string;
}

export async function uploadToSteamCloud(imageBuffer: Buffer, fileName: string = 'image.jpg'): Promise<SteamUploadResponse> {
  const steamApiKey = process.env.STEAM_API_KEY;
  const steamAppId = process.env.STEAM_APP_ID || '286160'; // Default to TTS app ID
  
  if (!steamApiKey) {
    // Fallback to base64 data URL when Steam isn't configured
    const base64 = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg';
    return {
      url: `data:${mimeType};base64,${base64}`
    };
  }

  try {
    // Steam Workshop file upload
    const formData = new FormData();
    formData.append('key', steamApiKey);
    formData.append('appid', steamAppId);
    formData.append('filename', fileName);
    formData.append('file_type', '0'); // Community file
    formData.append('visibility', '0'); // Public
    formData.append('file', imageBuffer, {
      filename: fileName,
      contentType: 'image/jpeg'
    });

    const response = await axios.post(
      'https://api.steampowered.com/ISteamRemoteStorage/PublishWorkshopFile/v1/',
      formData,
      {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: 30000
      }
    );

    if (response.data.response && response.data.response.result === 1) {
      const fileId = response.data.response.publishedfileid;
      // Steam Workshop URLs are accessible via direct link
      const steamUrl = `https://steamuserimages-a.akamaihd.net/ugc/${fileId}/`;
      
      return {
        url: steamUrl,
        fileId: fileId
      };
    } else {
      throw new Error('Steam upload failed: ' + JSON.stringify(response.data));
    }
  } catch (error) {
    console.error('Steam upload error:', error);
    // Fallback to base64 data URL
    const base64 = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg';
    return {
      url: `data:${mimeType};base64,${base64}`
    };
  }
}

export async function uploadGeneratedImageToSteam(imageUrl: string): Promise<string> {
  const steamApiKey = process.env.STEAM_API_KEY;
  
  if (!steamApiKey) {
    // Return the original URL when Steam isn't configured
    return imageUrl;
  }

  try {
    // Download the image first
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(response.data);
    
    // Generate a unique filename
    const timestamp = Date.now();
    const fileName = `tts_artwork_${timestamp}.jpg`;
    
    // Upload to Steam
    const uploadResult = await uploadToSteamCloud(imageBuffer, fileName);
    return uploadResult.url;
  } catch (error) {
    console.error('Failed to upload generated image to Steam:', error);
    // Return original URL as fallback
    return imageUrl;
  }
}

export interface WorkshopUploadParams {
  title: string;
  description: string;
  visibility: number; // 0 = public, 1 = friends only, 2 = private
  tags: string[];
  content: {
    script: string;
    gameData: any;
    previewImage?: Buffer;
  };
}

export interface WorkshopUploadResponse {
  success: boolean;
  publishedFileId?: string;
  workshopUrl?: string;
  error?: string;
}

export async function uploadToSteamWorkshop(params: WorkshopUploadParams): Promise<WorkshopUploadResponse> {
  try {
    if (!process.env.STEAM_API_KEY) {
      return {
        success: false,
        error: 'Steam API key not configured'
      };
    }

    // TTS App ID is 286160
    const TTS_APP_ID = '286160';
    
    // Create form data for Steam Workshop API
    const formData = new FormData();
    formData.append('key', process.env.STEAM_API_KEY);
    formData.append('appid', TTS_APP_ID);
    formData.append('title', params.title);
    formData.append('description', params.description);
    formData.append('visibility', params.visibility.toString());
    formData.append('tags', params.tags.join(','));
    
    // Create a lightweight save data with just essential info (no large base64 images)
    const essentialGameData = {
      gameInfo: params.content.gameData.concept,
      rules: params.content.gameData.rules,
      story: params.content.gameData.story,
      components: {
        cards: params.content.gameData.components?.cards?.map((card: any) => ({
          name: card.name,
          details: card.details,
          // Include artwork URL but not base64 data
          artworkUrl: typeof card.artwork === 'string' && card.artwork.startsWith('http') ? card.artwork : null
        })) || [],
        miniatures: params.content.gameData.components?.miniatures?.map((mini: any) => ({
          name: mini.name,
          details: mini.details,
          artworkUrl: typeof mini.artwork === 'string' && mini.artwork.startsWith('http') ? mini.artwork : null
        })) || [],
        maps: params.content.gameData.components?.maps?.map((map: any) => ({
          name: map.name,
          details: map.details,
          artworkUrl: typeof map.artwork === 'string' && map.artwork.startsWith('http') ? map.artwork : null
        })) || []
      }
    };

    // Create a combined save file with script and essential data
    const combinedContent = `--[[
TTS Game: ${params.title}

This mod was generated by TTS Creator Studio.

Game Data:
${JSON.stringify(essentialGameData, null, 2)}
--]]

${params.content.script}`;

    // Add the combined file as the main content
    formData.append('file', Buffer.from(combinedContent), {
      filename: 'Global.lua',
      contentType: 'text/plain'
    });
    
    // Add preview image if provided
    if (params.content.previewImage) {
      formData.append('preview_file', params.content.previewImage, {
        filename: 'preview.jpg',
        contentType: 'image/jpeg'
      });
    }

    // Upload to Steam Workshop
    const response = await axios.post(
      'https://api.steampowered.com/ISteamRemoteStorage/PublishWorkshopFile/v1/',
      formData,
      {
        headers: {
          ...formData.getHeaders(),
        },
        timeout: 60000 // 60 second timeout for workshop uploads
      }
    );

    if (response.data?.response?.result === 1) {
      const publishedFileId = response.data.response.publishedfileid;
      return {
        success: true,
        publishedFileId,
        workshopUrl: `https://steamcommunity.com/sharedfiles/filedetails/?id=${publishedFileId}`
      };
    } else {
      return {
        success: false,
        error: 'Steam Workshop upload failed: ' + (response.data?.response?.error || 'Unknown error')
      };
    }

  } catch (error: any) {
    console.error('Steam Workshop upload error:', error);
    
    let errorMessage = error?.message || 'Upload failed';
    
    // Handle specific error cases
    if (error?.response?.status === 413) {
      errorMessage = 'Game content is too large for Steam Workshop (max ~16MB). Please reduce image sizes or complexity.';
    } else if (error?.code === 'ECONNABORTED' || error?.code === 'TIMEOUT') {
      errorMessage = 'Upload timeout. Please try again or reduce content size.';
    } else if (error?.response?.data?.error) {
      errorMessage = `Steam API error: ${error.response.data.error}`;
    }
    
    return {
      success: false,
      error: errorMessage
    };
  }
}