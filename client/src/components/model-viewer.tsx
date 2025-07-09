import { useEffect, useRef, useState } from 'react';
import { X, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface ModelViewerProps {
  modelUrl: string;
  modelName: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function ModelViewer({ modelUrl, modelName, isOpen, onClose }: ModelViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;

    // Simple 3D viewer using Three.js-like approach
    // For now, we'll create a fallback that shows the model URL and download option
    setIsLoading(false);
  }, [isOpen, modelUrl]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-navy border border-green-500/30 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-green-500/20">
          <div>
            <h3 className="text-white font-semibold">{modelName}</h3>
            <p className="text-green-300 text-sm">3D Model Viewer</p>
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
          {isLoading ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-white">Loading 3D model...</p>
              </div>
            </div>
          ) : error ? (
            <div className="flex items-center justify-center h-96">
              <div className="text-center">
                <p className="text-red-400 mb-4">Error loading 3D model</p>
                <p className="text-gray-400 text-sm">{error}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Model Info */}
              <div className="bg-black/30 rounded-lg p-4">
                <h4 className="text-white font-medium mb-2">3D Model Details</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400">Format:</span>
                    <span className="text-white ml-2">GLB (Binary glTF)</span>
                  </div>
                  <div>
                    <span className="text-gray-400">Compatibility:</span>
                    <span className="text-green-300 ml-2">Tabletop Simulator Ready</span>
                  </div>
                </div>
              </div>

              {/* Model Canvas Placeholder */}
              <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-lg h-96 flex items-center justify-center border border-gray-700">
                <div className="text-center">
                  <div className="w-16 h-16 bg-green-500/20 rounded-lg flex items-center justify-center mx-auto mb-4">
                    <RotateCcw className="w-8 h-8 text-green-400" />
                  </div>
                  <h4 className="text-white font-medium mb-2">3D Model Ready</h4>
                  <p className="text-gray-400 text-sm mb-4">
                    Your model has been generated and is ready for use in Tabletop Simulator.
                  </p>
                  <div className="text-xs text-gray-500">
                    Interactive 3D preview coming soon
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap gap-3">
                <a
                  href={modelUrl}
                  download={`${modelName.replace(/\s+/g, '_')}.glb`}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                >
                  <ZoomIn className="w-4 h-4" />
                  Download GLB File
                </a>
                <button
                  onClick={() => window.open(modelUrl, '_blank')}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2"
                >
                  <ZoomOut className="w-4 h-4" />
                  Open in New Tab
                </button>
              </div>

              {/* Usage Instructions */}
              <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
                <h4 className="text-blue-300 font-medium mb-2">How to Use in Tabletop Simulator</h4>
                <ol className="text-sm text-gray-300 space-y-1">
                  <li>1. Download the GLB file using the button above</li>
                  <li>2. In Tabletop Simulator, go to Objects → Components → Custom Model</li>
                  <li>3. Upload your GLB file or paste the model URL</li>
                  <li>4. Adjust scale and positioning as needed</li>
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}