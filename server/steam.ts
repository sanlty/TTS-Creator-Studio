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