import axios from 'axios';

export interface ImgurUploadResponse {
  url: string;
  deleteHash?: string;
}

export async function uploadToImgur(imageBuffer: Buffer): Promise<ImgurUploadResponse> {
  const clientId = process.env.IMGUR_CLIENT_ID;
  
  if (!clientId) {
    // For now, return a base64 data URL when Imgur isn't configured
    const base64 = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg'; // We're using JPEG compression
    return {
      url: `data:${mimeType};base64,${base64}`
    };
  }

  try {
    const response = await axios.post(
      'https://api.imgur.com/3/image',
      {
        image: imageBuffer.toString('base64'),
        type: 'base64'
      },
      {
        headers: {
          'Authorization': `Client-ID ${clientId}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (response.data.success) {
      return {
        url: response.data.data.link,
        deleteHash: response.data.data.deletehash
      };
    } else {
      throw new Error('Imgur upload failed');
    }
  } catch (error) {
    console.error('Imgur upload error:', error);
    // Fallback to base64 data URL
    const base64 = imageBuffer.toString('base64');
    const mimeType = 'image/jpeg';
    return {
      url: `data:${mimeType};base64,${base64}`
    };
  }
}

export async function uploadGeneratedImageToImgur(imageUrl: string): Promise<string> {
  const clientId = process.env.IMGUR_CLIENT_ID;
  
  if (!clientId) {
    // Return the original URL when Imgur isn't configured
    return imageUrl;
  }

  try {
    // Download the image first
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(response.data);
    
    // Upload to Imgur
    const uploadResult = await uploadToImgur(imageBuffer);
    return uploadResult.url;
  } catch (error) {
    console.error('Failed to upload generated image to Imgur:', error);
    // Return original URL as fallback
    return imageUrl;
  }
}