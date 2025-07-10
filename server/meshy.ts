import axios from 'axios';

const MESHY_API_BASE = 'https://api.meshy.ai/openapi/v1';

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
  const maxAttempts = 180; // 15 minutes max (5 second intervals)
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
        console.log(`Image-to-3D completed for task ${taskId}, starting remesh to OBJ format...`);
        
        // Use Remesh API to convert to OBJ format for TTS compatibility
        try {
          const objTaskId = await remeshToOBJ(taskId);
          console.log(`Successfully remeshed to OBJ format, task ID: ${objTaskId}`);
          return objTaskId;
        } catch (remeshError) {
          console.log(`Remesh to OBJ failed: ${remeshError.message}, falling back to original GLB`);
          // Fallback to original task ID if remesh fails
          return taskId;
        }
      } else if (result.status === 'FAILED') {
        throw new Error(`3D model generation failed: ${result.task_error?.message || 'Unknown error'}`);
      }

      // Still in progress, wait and try again
      if (attempts % 12 === 0) { // Log every minute instead of every 5 seconds
        console.log(`3D generation status: ${result.status}, waiting... (${Math.floor(attempts * 5 / 60)} minutes elapsed)`);
      }
      await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
      attempts++;

    } catch (error: any) {
      if (error.response?.status === 404) {
        throw new Error('3D generation task not found');
      }
      throw error;
    }
  }

  throw new Error('3D model generation timed out after 15 minutes');
}

async function remeshToOBJ(originalTaskId: string): Promise<string> {
  try {
    // Start remesh task to convert to OBJ format
    const remeshResponse = await axios.post(
      `${MESHY_API_BASE}/remesh`,
      {
        input_task_id: originalTaskId,
        target_formats: ["obj"],
        topology: "triangle",
        target_polycount: 8000
      },
      {
        headers: {
          'Authorization': `Bearer ${process.env.MESHY_API_KEY}`,
          'Content-Type': 'application/json'
        }
      }
    );

    const remeshTaskId = remeshResponse.data.result;
    console.log(`Remesh task created: ${remeshTaskId}`);

    // Poll for remesh completion
    const maxAttempts = 120; // 10 minutes max for remesh (5 second intervals)
    let attempts = 0;

    while (attempts < maxAttempts) {
      try {
        const statusResponse = await axios.get(
          `${MESHY_API_BASE}/remesh/${remeshTaskId}`,
          {
            headers: {
              'Authorization': `Bearer ${process.env.MESHY_API_KEY}`
            }
          }
        );

        const remeshResult = statusResponse.data;

        if (remeshResult.status === 'SUCCEEDED') {
          if (remeshResult.model_urls?.obj) {
            console.log(`Remesh to OBJ completed: ${remeshResult.model_urls.obj}`);
            return remeshResult.model_urls.obj; // Return the actual OBJ URL, not task ID
          } else {
            throw new Error('Remesh completed but no OBJ file available');
          }
        } else if (remeshResult.status === 'FAILED') {
          throw new Error(`Remesh failed: ${remeshResult.task_error?.message || 'Unknown error'}`);
        }

        // Still in progress
        if (attempts % 12 === 0) { // Log every minute
          console.log(`Remesh status: ${remeshResult.status}, waiting... (${Math.floor(attempts * 5 / 60)} minutes elapsed)`);
        }
        await new Promise(resolve => setTimeout(resolve, 5000));
        attempts++;

      } catch (error: any) {
        if (error.response?.status === 404) {
          throw new Error('Remesh task not found');
        }
        throw error;
      }
    }

    throw new Error('Remesh to OBJ timed out after 10 minutes');
  } catch (error: any) {
    console.error('Remesh to OBJ error:', error.response?.data || error.message);
    throw new Error(`Failed to remesh to OBJ: ${error.response?.data?.message || error.message}`);
  }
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

// Function that saves models as they complete
export async function generateMultiple3DModelsWithSaving(request: Generate3DModelsRequest, projectId: number, userId: string): Promise<void> {
  const { storage } = await import('./storage');
  
  // Get current project
  const project = await storage.getProject(projectId);
  if (!project || project.userId !== userId) {
    throw new Error('Project not found or access denied');
  }
  
  const projectData = project.data as any;
  const miniature3DModels = projectData.miniature3DModels || {};
  const map3DModels = projectData.map3DModels || {};
  
  // Generate miniatures one by one, saving each completion with exact names
  for (const miniatureId of request.selectedMiniatures) {
    const imageUrl = request.miniatureArtwork[miniatureId];
    if (imageUrl && !miniature3DModels[miniatureId]) {
      try {
        console.log(`Starting 3D generation for miniature: ${miniatureId}`);
        const objUrl = await generateImageTo3D(imageUrl, 'miniature');
        // Use the exact miniatureId as the key to ensure name consistency
        miniature3DModels[miniatureId] = objUrl;
        
        // Get fresh project data to avoid overwriting other concurrent updates
        const currentProject = await storage.getProject(projectId);
        const currentData = currentProject?.data as any || {};
        
        // Save progress immediately with exact name
        await storage.updateProject(projectId, {
          data: { 
            ...currentData, 
            miniature3DModels: { 
              ...(currentData.miniature3DModels || {}), 
              [miniatureId]: objUrl 
            }
          }
        });
        console.log(`Saved 3D model for miniature: ${miniatureId} -> ${objUrl}`);
      } catch (error: any) {
        console.error(`Failed to generate 3D model for miniature ${miniatureId}:`, error);
      }
    }
  }
  
  // Maps remain as 2D table-sized boards - no 3D generation needed
  console.log(`Skipping 3D generation for ${request.selectedMaps.length} maps - using 2D table-sized boards instead`);
  
  console.log('3D model generation completed for all items');
}

export async function generateMultiple3DModels(request: Generate3DModelsRequest): Promise<Generate3DModelsResponse> {
  const miniature3DModels: { [key: string]: string } = {};
  const map3DModels: { [key: string]: string } = {};
  const errors: string[] = [];

  // Check if we have API key configured
  if (!process.env.MESHY_API_KEY) {
    errors.push('3D model generation requires a Meshy API key. Please configure MESHY_API_KEY in your environment.');
    return {
      miniature3DModels,
      map3DModels,
      status: 'failed',
      errors
    };
  }

  let planLimitReached = false;

  // Generate 3D models for selected miniatures
  for (const miniatureId of request.selectedMiniatures) {
    if (planLimitReached) break;
    
    const imageUrl = request.miniatureArtwork[miniatureId];
    if (imageUrl) {
      try {
        const objUrl = await generateImageTo3D(imageUrl, 'miniature');
        miniature3DModels[miniatureId] = objUrl;
      } catch (error: any) {
        console.error(`Error generating 3D model for miniature ${miniatureId}:`, error);
        
        // Handle specific Meshy API errors
        if (error.message && error.message.includes('free plan is no longer supported')) {
          errors.push('3D model generation requires a paid Meshy plan. The free plan no longer supports new tasks. Please upgrade at https://www.meshy.ai/settings/subscription');
          planLimitReached = true;
          break;
        } else if (error.message && error.message.includes('quota')) {
          errors.push('Meshy API quota exceeded. Please wait or upgrade your plan.');
          planLimitReached = true;
          break;
        } else {
          errors.push(`Failed to generate 3D model for miniature ${miniatureId}: ${error.message}`);
        }
      }
    }
  }

  // Maps remain as 2D table-sized boards - no 3D generation needed
  console.log(`Skipping 3D generation for ${request.selectedMaps.length} maps - using 2D table-sized boards instead`);

  const status = planLimitReached ? 'failed' : 
                 (errors.length === 0 ? 'completed' : 
                 (Object.keys(miniature3DModels).length > 0 || Object.keys(map3DModels).length > 0) ? 'partial' : 'failed');

  return {
    miniature3DModels,
    map3DModels,
    status,
    errors: errors.length > 0 ? errors : undefined
  };
}