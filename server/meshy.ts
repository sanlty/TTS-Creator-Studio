import axios from 'axios';

const MESHY_API_BASE = 'https://api.meshy.ai/v1';

interface MeshyImageTo3DRequest {
  image_url: string;
  enable_pbr: boolean;
  surface_mode: 'organic' | 'hard';
  target_polycount: number;
  topology: 'quad' | 'triangle';
}

interface MeshyImageTo3DResponse {
  result: string;
  id: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCEEDED' | 'FAILED';
  created_at: number;
  finished_at?: number;
  task_error?: {
    message: string;
  };
  thumbnail_url?: string;
  video_url?: string;
  model_urls?: {
    glb?: string;
    fbx?: string;
    usd?: string;
    obj?: string;
    mtl?: string;
  };
  texture_urls?: string[];
}

export async function generateImageTo3D(imageUrl: string, modelType: 'miniature' | 'map' | 'card' = 'miniature'): Promise<string> {
  if (!process.env.MESHY_API_KEY) {
    throw new Error('MESHY_API_KEY environment variable is required');
  }

  // Configure parameters based on model type
  const surfaceMode = modelType === 'miniature' ? 'organic' : 'hard';
  const targetPolycount = modelType === 'miniature' ? 8000 : 4000;

  const requestData: MeshyImageTo3DRequest = {
    image_url: imageUrl,
    enable_pbr: true,
    surface_mode: surfaceMode,
    target_polycount: targetPolycount,
    topology: 'triangle'
  };

  try {
    // Submit the 3D generation task
    const response = await axios.post(
      `${MESHY_API_BASE}/image-to-3d`,
      requestData,
      {
        headers: {
          'Authorization': `Bearer ${process.env.MESHY_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const taskId = response.data.result;
    console.log(`Meshy 3D generation task created: ${taskId}`);

    // Poll for completion
    return await pollForCompletion(taskId);
  } catch (error: any) {
    console.error('Error generating 3D model:', error.response?.data || error.message);
    throw new Error(`Failed to generate 3D model: ${error.response?.data?.message || error.message}`);
  }
}

async function pollForCompletion(taskId: string): Promise<string> {
  const maxAttempts = 60; // 5 minutes max (5 second intervals)
  let attempts = 0;

  while (attempts < maxAttempts) {
    try {
      const response = await axios.get<MeshyImageTo3DResponse>(
        `${MESHY_API_BASE}/image-to-3d/${taskId}`,
        {
          headers: {
            'Authorization': `Bearer ${process.env.MESHY_API_KEY}`
          }
        }
      );

      const result = response.data;

      if (result.status === 'SUCCEEDED') {
        if (result.model_urls?.obj) {
          console.log(`3D model generation completed: ${result.model_urls.obj}`);
          return result.model_urls.obj;
        } else {
          throw new Error('3D model generation completed but no OBJ file available');
        }
      } else if (result.status === 'FAILED') {
        throw new Error(`3D model generation failed: ${result.task_error?.message || 'Unknown error'}`);
      }

      // Still in progress, wait and try again
      console.log(`3D generation status: ${result.status}, waiting...`);
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      attempts++;

    } catch (error: any) {
      if (error.response?.status === 404) {
        throw new Error('3D generation task not found');
      }
      throw error;
    }
  }

  throw new Error('3D model generation timed out after 5 minutes');
}

export interface Generate3DModelsRequest {
  miniatureArtwork: { [key: string]: string };
  mapArtwork: { [key: string]: string };
  selectedMiniatures: string[];
  selectedMaps: string[];
}

export interface Generate3DModelsResponse {
  miniature3DModels: { [key: string]: string };
  map3DModels: { [key: string]: string };
  status: 'completed' | 'partial' | 'failed';
  errors?: string[];
}

export async function generateMultiple3DModels(request: Generate3DModelsRequest): Promise<Generate3DModelsResponse> {
  const miniature3DModels: { [key: string]: string } = {};
  const map3DModels: { [key: string]: string } = {};
  const errors: string[] = [];

  // Generate 3D models for selected miniatures
  for (const miniatureId of request.selectedMiniatures) {
    const imageUrl = request.miniatureArtwork[miniatureId];
    if (imageUrl) {
      try {
        const objUrl = await generateImageTo3D(imageUrl, 'miniature');
        miniature3DModels[miniatureId] = objUrl;
      } catch (error: any) {
        errors.push(`Failed to generate 3D model for miniature ${miniatureId}: ${error.message}`);
      }
    }
  }

  // Generate 3D models for selected maps (as terrain pieces)
  for (const mapId of request.selectedMaps) {
    const imageUrl = request.mapArtwork[mapId];
    if (imageUrl) {
      try {
        const objUrl = await generateImageTo3D(imageUrl, 'map');
        map3DModels[mapId] = objUrl;
      } catch (error: any) {
        errors.push(`Failed to generate 3D model for map ${mapId}: ${error.message}`);
      }
    }
  }

  const status = errors.length === 0 ? 'completed' : 
                 (Object.keys(miniature3DModels).length > 0 || Object.keys(map3DModels).length > 0) ? 'partial' : 'failed';

  return {
    miniature3DModels,
    map3DModels,
    status,
    errors: errors.length > 0 ? errors : undefined
  };
}