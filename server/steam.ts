import axios from 'axios';
import FormData from 'form-data';

// ImgBB upload function - Better rate limits than Imgur
export async function uploadToImgBB(imageBuffer: Buffer): Promise<SteamUploadResponse> {
  try {
    const base64Image = imageBuffer.toString('base64');
    
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
      throw new Error('IMGBB_API_KEY environment variable not configured');
    }
    
    console.log('Using ImgBB API key (first 8 chars):', apiKey.substring(0, 8) + '...');
    
    // Create form data for ImgBB API - key goes in URL, not form data
    const formData = new FormData();
    formData.append('image', base64Image);
    
    const response = await axios.post(
      `https://api.imgbb.com/1/upload?key=${apiKey}`,
      formData,
      {
        headers: formData.getHeaders(),
        timeout: 30000
      }
    );

    if (response.data.success && response.data.data && response.data.data.url) {
      return {
        url: response.data.data.url,
        fileId: response.data.data.id
      };
    } else {
      throw new Error('ImgBB upload failed');
    }
  } catch (error) {
    console.error('ImgBB upload error:', error);
    throw new Error(`ImgBB upload failed: ${error.response?.data?.error?.message || error.message}`);
  }
}

// Imgur upload function - TTS can reliably access Imgur URLs (kept as fallback)
export async function uploadToImgur(imageBuffer: Buffer): Promise<SteamUploadResponse> {
  try {
    const base64Image = imageBuffer.toString('base64');
    
    const response = await axios.post(
      'https://api.imgur.com/3/image',
      {
        image: base64Image,
        type: 'base64'
      },
      {
        headers: {
          'Authorization': 'Client-ID 546c25a59c58ad7', // Public Imgur client ID
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    if (response.data.success) {
      return {
        url: response.data.data.link
      };
    } else {
      throw new Error('Imgur upload failed');
    }
  } catch (error) {
    console.error('Imgur upload error:', error);
    console.error('Imgur upload failed for image, error details:', error.response?.data || error.message);
    throw new Error(`Imgur upload failed: ${error.response?.data?.data?.error || error.message}`);
  }
}

export interface SteamUploadResponse {
  url: string;
  fileId?: string;
}

export async function uploadToSteamCloud(imageBuffer: Buffer, fileName: string = 'image.jpg'): Promise<SteamUploadResponse> {
  const steamApiKey = process.env.STEAM_API_KEY;
  const steamAppId = process.env.STEAM_APP_ID || '286160'; // Default to TTS app ID
  
  if (!steamApiKey) {
    // Fallback to Imgur when Steam isn't configured
    return await uploadToImgur(imageBuffer);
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

    // Use Steam Cloud for file upload - these URLs are accessible by TTS
    const response = await axios.post(
      'https://api.steampowered.com/ISteamRemoteStorage/UGCUpload/v1/',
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
    // Fallback to Imgur which TTS can access reliably
    return await uploadToImgur(imageBuffer);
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
  // Steam Workshop uploads require the Steamworks SDK's ISteamUGC interface
  // Web APIs cannot directly upload to Steam Workshop - this requires native integration
  console.log('Steam Workshop upload attempted, but web-based uploads are not supported by Steam');
  
  return {
    success: false,
    error: 'Direct Steam Workshop upload is not available through web browsers. Steam Workshop requires the Steamworks SDK. Please use the "Export TTS Plugin" button to download your game files, then manually upload to Steam Workshop using the Steam client.'
  };
}