import { useRef, useEffect, useState } from 'react';
import { X, RotateCcw, ZoomIn, ZoomOut, RotateLeft, RotateRight, Move } from 'lucide-react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader';

interface ModelViewerProps {
  modelUrl: string;
  modelName: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ModelViewer({ modelUrl, modelName, isOpen, onClose }: ModelViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isRotating, setIsRotating] = useState(true);

  // Mouse interaction state
  const mouseState = useRef({
    isDown: false,
    previousX: 0,
    previousY: 0,
    rotationX: 0,
    rotationY: 0,
    zoom: 1,
    autoRotate: true
  });

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;

    initializeScene();
    loadModel();

    return () => {
      cleanup();
    };
  }, [isOpen, modelUrl]);

  const initializeScene = () => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.set(0, 0, 5);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ 
      canvas, 
      antialias: true,
      alpha: true 
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    rendererRef.current = renderer;

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    const directionalLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
    directionalLight2.position.set(-10, -10, -5);
    scene.add(directionalLight2);

    // Ground plane (optional)
    const groundGeometry = new THREE.PlaneGeometry(20, 20);
    const groundMaterial = new THREE.MeshLambertMaterial({ color: 0x333333, transparent: true, opacity: 0.3 });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Mouse controls
    setupMouseControls();

    // Start animation loop
    animate();
  };

  const setupMouseControls = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleMouseDown = (event: MouseEvent) => {
      mouseState.current.isDown = true;
      mouseState.current.previousX = event.clientX;
      mouseState.current.previousY = event.clientY;
      mouseState.current.autoRotate = false;
      setIsRotating(false);
    };

    const handleMouseUp = () => {
      mouseState.current.isDown = false;
    };

    const handleMouseMove = (event: MouseEvent) => {
      if (!mouseState.current.isDown || !modelRef.current) return;

      const deltaX = event.clientX - mouseState.current.previousX;
      const deltaY = event.clientY - mouseState.current.previousY;

      mouseState.current.rotationY += deltaX * 0.01;
      mouseState.current.rotationX += deltaY * 0.01;

      mouseState.current.rotationX = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, mouseState.current.rotationX));

      modelRef.current.rotation.y = mouseState.current.rotationY;
      modelRef.current.rotation.x = mouseState.current.rotationX;

      mouseState.current.previousX = event.clientX;
      mouseState.current.previousY = event.clientY;
    };

    const handleWheel = (event: WheelEvent) => {
      if (!cameraRef.current) return;
      
      const delta = event.deltaY * 0.001;
      mouseState.current.zoom = Math.max(0.5, Math.min(3, mouseState.current.zoom + delta));
      cameraRef.current.position.z = 5 * mouseState.current.zoom;
    };

    canvas.addEventListener('mousedown', handleMouseDown);
    canvas.addEventListener('mouseup', handleMouseUp);
    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('wheel', handleWheel);

    // Cleanup function
    return () => {
      canvas.removeEventListener('mousedown', handleMouseDown);
      canvas.removeEventListener('mouseup', handleMouseUp);
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('wheel', handleWheel);
    };
  };

  const loadModel = async () => {
    if (!sceneRef.current) return;

    setIsLoading(true);
    setLoadError(null);

    try {
      // Check if modelUrl is a task ID instead of a full URL
      const isTaskId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(modelUrl);
      
      let proxyUrl;
      if (isTaskId) {
        // Use the 3D model proxy endpoint for task IDs
        proxyUrl = `/api/3d-model-proxy/${modelUrl}`;
      } else {
        // Use the regular proxy for full URLs
        proxyUrl = `/api/proxy-model?url=${encodeURIComponent(modelUrl)}`;
      }
      
      // First, check what format we're dealing with
      const response = await fetch(proxyUrl);
      if (!response.ok) {
        throw new Error(`Failed to fetch model: ${response.status}`);
      }
      
      const arrayBuffer = await response.arrayBuffer();
      const dataView = new DataView(arrayBuffer);
      
      // Determine file format by checking content
      let isGLB = false;
      let isOBJ = false;
      
      // Check if it's a GLB file (magic number check)
      if (arrayBuffer.byteLength >= 12) {
        const magic = dataView.getUint32(0, true);
        const glbMagic = 0x46546C67; // 'glTF' in little-endian
        if (magic === glbMagic) {
          isGLB = true;
        }
      }
      
      // Check if it's an OBJ file (text-based, starts with comments or vertices)
      if (!isGLB) {
        const text = new TextDecoder().decode(arrayBuffer.slice(0, 1000));
        if (text.includes('v ') || text.includes('f ') || text.includes('#') || text.includes('mtllib')) {
          isOBJ = true;
        }
      }
      
      console.log(`File format detected: GLB=${isGLB}, OBJ=${isOBJ}, Size=${arrayBuffer.byteLength} bytes`);
      
      let model;
      if (isGLB) {
        // Load as GLB using GLTFLoader
        const blob = new Blob([arrayBuffer], { type: 'model/gltf-binary' });
        const blobUrl = URL.createObjectURL(blob);
        
        const loader = new GLTFLoader();
        const gltf = await new Promise<any>((resolve, reject) => {
          loader.load(
            blobUrl,
            resolve,
            (progress) => {
              console.log('GLB Loading progress:', progress);
            },
            (error) => {
              console.error('GLTFLoader error:', error);
              URL.revokeObjectURL(blobUrl);
              reject(error);
            }
          );
        });

        URL.revokeObjectURL(blobUrl);
        model = gltf.scene;
      } else if (isOBJ) {
        // Load as OBJ using OBJLoader
        const text = new TextDecoder().decode(arrayBuffer);
        const loader = new OBJLoader();
        
        model = await new Promise<THREE.Group>((resolve, reject) => {
          try {
            const obj = loader.parse(text);
            resolve(obj);
          } catch (error) {
            console.error('OBJLoader error:', error);
            reject(error);
          }
        });
      } else {
        throw new Error('Unsupported 3D model format. Expected GLB or OBJ file.');
      }

      // Clear previous model
      if (modelRef.current) {
        sceneRef.current.remove(modelRef.current);
      }

      modelRef.current = model;

      // Check if model has content
      if (!model.children || model.children.length === 0) {
        throw new Error('Model appears to be empty or invalid');
      }

      // Center and scale the model
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim === 0) {
        throw new Error('Model has no dimensions');
      }
      
      const scale = 2 / maxDim;
      model.scale.setScalar(scale);
      
      model.position.sub(center.multiplyScalar(scale));
      
      // Enable shadows
      model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      sceneRef.current.add(model);
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading model:', error);
      let errorMessage = 'Unable to load 3D model for preview. ';
      
      if (error.message?.includes('magic number')) {
        errorMessage += 'The file is not a valid OBJ format.';
      } else if (error.message?.includes('version')) {
        errorMessage += 'The OBJ version is not supported.';
      } else if (error.message?.includes('fetch')) {
        errorMessage += 'Network error accessing the model file.';
      } else if (error.message?.includes('empty') || error.message?.includes('dimensions')) {
        errorMessage += 'The model file appears to be empty or invalid.';
      } else {
        errorMessage += 'The file may be corrupted or in an unsupported format.';
      }
      
      errorMessage += ' You can still download the OBJ file directly for use in Tabletop Simulator.';
      
      setLoadError(errorMessage);
      setIsLoading(false);
    }
  };

  const animate = () => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current) return;

    // Auto-rotate if enabled
    if (mouseState.current.autoRotate && modelRef.current) {
      modelRef.current.rotation.y += 0.01;
    }

    rendererRef.current.render(sceneRef.current, cameraRef.current);
    animationFrameRef.current = requestAnimationFrame(animate);
  };

  const cleanup = () => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (rendererRef.current) {
      rendererRef.current.dispose();
    }
    if (sceneRef.current) {
      sceneRef.current.clear();
    }
  };

  const resetView = () => {
    mouseState.current.rotationX = 0;
    mouseState.current.rotationY = 0;
    mouseState.current.zoom = 1;
    mouseState.current.autoRotate = true;
    setIsRotating(true);
    
    if (modelRef.current) {
      modelRef.current.rotation.x = 0;
      modelRef.current.rotation.y = 0;
    }
    if (cameraRef.current) {
      cameraRef.current.position.z = 5;
    }
  };

  const toggleAutoRotate = () => {
    mouseState.current.autoRotate = !mouseState.current.autoRotate;
    setIsRotating(mouseState.current.autoRotate);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-navy border border-green-500/30 rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-green-500/20">
          <div>
            <h3 className="text-white font-semibold">{modelName}</h3>
            <p className="text-green-300 text-sm">Interactive 3D Model Viewer</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="space-y-4">
            {/* Model Info */}
            <div className="bg-black/30 rounded-lg p-4">
              <h4 className="text-white font-medium mb-2">3D Model Details</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Format:</span>
                  <span className="text-white ml-2">OBJ (Wavefront OBJ)</span>
                </div>
                <div>
                  <span className="text-gray-400">Compatibility:</span>
                  <span className="text-green-300 ml-2">Tabletop Simulator Ready</span>
                </div>
                <div>
                  <span className="text-gray-400">Status:</span>
                  <span className="text-blue-300 ml-2">Interactive Preview</span>
                </div>
              </div>
            </div>

            {/* 3D Viewer */}
            <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-lg border border-gray-700 relative overflow-hidden">
              <canvas
                ref={canvasRef}
                className="w-full h-96 cursor-grab active:cursor-grabbing"
                style={{ display: 'block' }}
              />
              
              {/* Loading overlay */}
              {isLoading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="text-center">
                    <div className="w-8 h-8 border-2 border-green-400 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    <p className="text-white text-sm">Loading 3D model...</p>
                  </div>
                </div>
              )}

              {/* Error overlay */}
              {loadError && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="text-center text-red-400">
                    <X className="w-8 h-8 mx-auto mb-2" />
                    <p className="text-sm">{loadError}</p>
                  </div>
                </div>
              )}

              {/* Controls overlay */}
              {!isLoading && !loadError && (
                <div className="absolute top-4 right-4 flex flex-col gap-2">
                  <button
                    onClick={toggleAutoRotate}
                    className={`p-2 rounded-lg transition-colors ${
                      isRotating 
                        ? 'bg-green-600 hover:bg-green-700 text-white' 
                        : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                    }`}
                    title={isRotating ? 'Stop auto-rotation' : 'Start auto-rotation'}
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={resetView}
                    className="p-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg transition-colors"
                    title="Reset view"
                  >
                    <Move className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Instructions */}
              <div className="absolute bottom-4 left-4 bg-black/60 backdrop-blur-sm rounded-lg p-3">
                <p className="text-white text-xs">
                  <strong>Controls:</strong> Click & drag to rotate • Scroll to zoom • Right panel for options
                </p>
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap gap-3">
              <button
                onClick={async () => {
                  try {
                    // Check if modelUrl is a task ID instead of a full URL
                    const isTaskId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(modelUrl);
                    
                    let downloadUrl;
                    if (isTaskId) {
                      downloadUrl = `/api/3d-model-proxy/${modelUrl}`;
                    } else {
                      downloadUrl = `/api/proxy-model?url=${encodeURIComponent(modelUrl)}`;
                    }
                    
                    // Fetch the actual file to ensure we get the full data
                    const response = await fetch(downloadUrl);
                    if (!response.ok) {
                      throw new Error(`Failed to fetch model: ${response.status}`);
                    }
                    
                    const blob = await response.blob();
                    console.log(`Downloading ${modelName} - File size: ${blob.size} bytes`);
                    
                    // Create download link with the blob
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `${modelName.replace(/\s+/g, '_')}.obj`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    
                    // Clean up
                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                  } catch (error) {
                    console.error('Download error:', error);
                    alert('Download failed. Please try again or check the console for details.');
                  }
                }}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
              >
                <ZoomIn className="w-4 h-4" />
                Download OBJ File
              </button>
            </div>

            {/* Usage Instructions */}
            <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
              <h4 className="text-blue-300 font-medium mb-2">How to Use in Tabletop Simulator</h4>
              <ol className="text-sm text-gray-300 space-y-1">
                <li>1. Preview the model above to ensure it looks correct</li>
                <li>2. Download the OBJ file using the button above</li>
                <li>3. In Tabletop Simulator, go to Objects → Components → Custom Model</li>
                <li>4. Upload your OBJ file or paste the model URL</li>
                <li>5. Adjust scale and positioning as needed</li>
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}