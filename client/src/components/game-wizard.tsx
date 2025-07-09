import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import ModelViewer from './model-viewer';
import { 
  Wand2, 
  Sparkles, 
  FileText, 
  Image as ImageIcon, 
  Users, 
  Crown, 
  Map, 
  Save, 
  Download,
  RefreshCw,
  CheckCircle,
  Loader2,
  Edit,
  X,
  Check,
  Upload,
  Crop,
  RotateCw,
  ArrowRightLeft,
  Code,
  AlertTriangle
} from "lucide-react";

interface GameConcept {
  genre: string;
  theme: string;
  mechanics: string[];
  playerCount: string;
  duration: string;
  complexity: string;
  description: string;
}

interface GeneratedContent {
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

interface GeneratedArtwork {
  [key: string]: string; // id -> url mapping
}

interface Generated3DModels {
  [key: string]: string; // id -> 3D model URL mapping
}

interface GameWizardProps {
  initialData?: {
    concept: GameConcept;
    generatedContent: GeneratedContent;
    selectedCards: string[];
    selectedMiniatures: string[];
    selectedMaps: string[];
    cardArtwork: GeneratedArtwork;
    miniatureArtwork: GeneratedArtwork;
    mapArtwork: GeneratedArtwork;
    miniature3DModels?: Generated3DModels;
    map3DModels?: Generated3DModels;
    cardFrames?: GeneratedArtwork;
    currentStep: number;
    editableStory: string;
    generatedScript?: string;
    editableScript?: string;
    editableCardDescriptions?: Record<string, string>;
    projectId?: number;
  };
}

export default function GameWizard({ initialData }: GameWizardProps) {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(initialData?.currentStep || 0);
  const [generatedScript, setGeneratedScript] = useState<string>(initialData?.generatedScript || "");
  const [editableScript, setEditableScript] = useState<string>(initialData?.editableScript || initialData?.generatedScript || "");
  const [isEditingScript, setIsEditingScript] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  
  // Debug initial data loading
  if (initialData) {
    console.log("GameWizard loading with initial data:", {
      hasCardArtwork: !!initialData.cardArtwork,
      cardArtworkKeys: Object.keys(initialData.cardArtwork || {}),
      cardArtworkValues: Object.values(initialData.cardArtwork || {}),
      hasMiniatureArtwork: !!initialData.miniatureArtwork,
      miniatureArtworkKeys: Object.keys(initialData.miniatureArtwork || {}),
      hasMapArtwork: !!initialData.mapArtwork,
      mapArtworkKeys: Object.keys(initialData.mapArtwork || {}),
    });
  }
  
  // Form state - initialize from props if available
  const [concept, setConcept] = useState<GameConcept>(initialData?.concept || {
    genre: "",
    theme: "",
    mechanics: [],
    playerCount: "",
    duration: "",
    complexity: "",
    description: ""
  });
  
  // Generated content state - initialize from props if available
  const [generatedContent, setGeneratedContent] = useState<GeneratedContent | null>(initialData?.generatedContent || null);
  const [editableStory, setEditableStory] = useState<string>(initialData?.editableStory || "");
  const [isEditingStory, setIsEditingStory] = useState(false);
  const [editableRules, setEditableRules] = useState<string>("");
  const [isEditingRules, setIsEditingRules] = useState(false);
  const [cardArtwork, setCardArtwork] = useState<GeneratedArtwork>(initialData?.cardArtwork || {});
  const [miniatureArtwork, setMiniatureArtwork] = useState<GeneratedArtwork>(initialData?.miniatureArtwork || {});
  const [mapArtwork, setMapArtwork] = useState<GeneratedArtwork>(initialData?.mapArtwork || {});
  const [selectedCards, setSelectedCards] = useState<string[]>(initialData?.selectedCards || []);
  const [selectedMiniatures, setSelectedMiniatures] = useState<string[]>(initialData?.selectedMiniatures || []);
  const [selectedMaps, setSelectedMaps] = useState<string[]>(initialData?.selectedMaps || []);
  
  // 3D model state with persistence
  const [miniature3DModels, setMiniature3DModels] = useState<Generated3DModels>(initialData?.miniature3DModels || {});
  const [map3DModels, setMap3DModels] = useState<Generated3DModels>(initialData?.map3DModels || {});
  const [generating3DModels, setGenerating3DModels] = useState(false);
  const [modelGenerationProgress, setModelGenerationProgress] = useState(0);
  
  // Debug progress changes
  useEffect(() => {
    console.log('Progress value changed to:', modelGenerationProgress + '%');
  }, [modelGenerationProgress]);
  const [modelGenerationStartTime, setModelGenerationStartTime] = useState<number | null>(null);
  const [restoringGeneration, setRestoringGeneration] = useState(false);
  
  // Card frame state
  const [cardFrames, setCardFrames] = useState<GeneratedArtwork>(initialData?.cardFrames || {});
  const [masterFrameUrl, setMasterFrameUrl] = useState<string>('');
  const [frameColor, setFrameColor] = useState<string>('#8B5CF6'); // Default purple
  
  // Card finalization state
  const [finalizedCards, setFinalizedCards] = useState<Record<string, boolean>>({});
  const [editableCardDescriptions, setEditableCardDescriptions] = useState<Record<string, string>>(initialData?.editableCardDescriptions || {});
  
  // Project tracking state
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(initialData?.projectId || null);
  
  // Model viewer state
  const [selectedModel, setSelectedModel] = useState<{ name: string; url: string } | null>(null);

  // Debug component initialization
  useEffect(() => {
    console.log('GameWizard component initialized with:', {
      projectId: currentProjectId,
      initialDataProjectId: initialData?.projectId,
      hasInitialData: !!initialData,
      generating3DModels,
      modelGenerationProgress,
      modelGenerationStartTime
    });
    
    // Check localStorage immediately on mount
    if (currentProjectId) {
      const storedGenerating = localStorage.getItem(`3d-generation-${currentProjectId}`);
      const storedStartTime = localStorage.getItem(`3d-generation-start-${currentProjectId}`);
      console.log('Component mount - localStorage check:', {
        projectId: currentProjectId,
        storedGenerating,
        storedStartTime
      });
    }
  }, []);

  // Check for in-progress 3D generation on component load and when projectId changes
  useEffect(() => {
    const projectId = currentProjectId;
    if (!projectId) return;
    
    console.log('Checking for 3D generation state for project:', projectId);
    
    // Check if we should resume 3D generation based on persisted state
    const storedGenerating = localStorage.getItem(`3d-generation-${projectId}`);
    const storedStartTime = localStorage.getItem(`3d-generation-start-${projectId}`);
    
    console.log('Stored generation state:', { storedGenerating, storedStartTime });
    
    // Check if generation was explicitly cancelled
    const wasCancelled = localStorage.getItem(`3d-generation-cancelled-${projectId}`);
    
    if (storedGenerating === 'true' && storedStartTime && !wasCancelled) {
      const startTime = parseInt(storedStartTime);
      const elapsed = Date.now() - startTime;
      const maxTime = 15 * 60 * 1000; // 15 minutes
      
      console.log('Found stored 3D generation state:', { 
        projectId, 
        elapsed: Math.floor(elapsed / 1000) + 's',
        startTime: new Date(startTime).toLocaleTimeString(),
        maxTime: maxTime / 1000 + 's',
        wasCancelled
      });
      
      // Only resume if it hasn't timed out and wasn't cancelled
      if (elapsed < maxTime) {
        console.log('Resuming 3D generation from previous session');
        
        // Set restoration flag immediately to disable button
        setRestoringGeneration(true);
        
        // Calculate progress first
        const totalExpectedTime = 15 * 60 * 1000;
        const initialProgress = Math.min(95, (elapsed / totalExpectedTime) * 100);
        
        console.log('Restoring state - setting all values immediately:', {
          generating3DModels: true,
          startTime,
          progress: initialProgress
        });
        
        // Store the restored progress in localStorage too
        localStorage.setItem(`3d-generation-progress-${projectId}`, initialProgress.toString());
        
        // Set all state synchronously in correct order
        setModelGenerationStartTime(startTime);
        setModelGenerationProgress(initialProgress);
        setGenerating3DModels(true); // Set this last to trigger progress effect with correct values
        
        console.log('State restoration complete - values set:', {
          startTime,
          progress: initialProgress,
          generating: true
        });
        
        // Clear restoration flag after state is set
        setTimeout(() => {
          setRestoringGeneration(false);
          console.log('Restoration complete - normal progress tracking can resume');
        }, 1000);
        
        console.log('State restoration complete - progress should be:', initialProgress + '%');
        
        // Show immediate feedback to user
        toast({
          title: "Resuming 3D Generation",
          description: `Continuing 3D model generation (${Math.floor(elapsed / 60000)}m ${Math.floor((elapsed % 60000) / 1000)}s elapsed)`,
        });
        
        // Start checking for completion status immediately
        setTimeout(() => {
          checkGenerationStatus();
        }, 2000);
        
        // Check for completion periodically
        const checkInterval = setInterval(async () => {
          try {
            const response = await apiRequest("GET", `/api/ai/3d-generation-status/${projectId}`);
            const status = await response.json();
            
            console.log('3D generation status check:', status);
            
            if (status.completed) {
              console.log('3D generation completed - cleaning up state');
              setGenerating3DModels(false);
              setRestoringGeneration(false);
              setMiniature3DModels(status.miniature3DModels || {});
              setMap3DModels(status.map3DModels || {});
              setModelGenerationProgress(100);
              localStorage.removeItem(`3d-generation-${projectId}`);
              localStorage.removeItem(`3d-generation-start-${projectId}`);
              localStorage.removeItem(`3d-generation-progress-${projectId}`);
              clearInterval(checkInterval);
              
              toast({
                title: "3D Models Completed!",
                description: "Your 3D models finished generating while you were away.",
              });
            }
          } catch (error) {
            console.log('3D generation status check failed:', error);
          }
        }, 10000); // Check every 10 seconds
        
        // Clear interval after max time
        const timeoutId = setTimeout(() => {
          console.log('3D generation timed out - cleaning up');
          clearInterval(checkInterval);
          setGenerating3DModels(false);
          setRestoringGeneration(false);
          setModelGenerationProgress(0);
          setModelGenerationStartTime(null);
          localStorage.removeItem(`3d-generation-${projectId}`);
          localStorage.removeItem(`3d-generation-start-${projectId}`);
          localStorage.removeItem(`3d-generation-progress-${projectId}`);
        }, maxTime - elapsed);
        
        // Store cleanup function
        return () => {
          clearInterval(checkInterval);
          clearTimeout(timeoutId);
        };
      } else {
        console.log('Stored 3D generation expired - cleaning up');
        localStorage.removeItem(`3d-generation-${projectId}`);
        localStorage.removeItem(`3d-generation-start-${projectId}`);
      }
    } else {
      console.log('No stored 3D generation state found');
    }
  }, [currentProjectId]);

  // Initialize editable descriptions when content is generated
  useEffect(() => {
    if (generatedContent?.cardIdeas) {
      const descriptions: Record<string, string> = {};
      generatedContent.cardIdeas.forEach(card => {
        descriptions[card.name] = card.description;
      });
      setEditableCardDescriptions(descriptions);
    }
  }, [generatedContent]);
  
  // Save As dialog state
  const [showSaveAsDialog, setShowSaveAsDialog] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");
  
  // Image editing state
  const [editingImage, setEditingImage] = useState<{
    type: 'card' | 'miniature' | 'map';
    name: string;
    currentUrl: string;
  } | null>(null);
  const [cropSettings, setCropSettings] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [resizeSettings, setResizeSettings] = useState({ width: 512, height: 512 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 100, height: 100 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const generateGameMutation = useMutation({
    mutationFn: async (concept: GameConcept) => {
      console.log("Sending concept to API:", concept); // Debug log
      const response = await apiRequest("POST", "/api/ai/generate-game", concept);
      const data = await response.json();
      console.log("Raw API response data:", data);
      return data;
    },
    onSuccess: (data) => {
      console.log("Generated content received:", data); // Debug log
      console.log("Data type:", typeof data);
      console.log("Data keys:", data ? Object.keys(data) : "no data");
      console.log("Story content:", data?.story); // Debug log
      console.log("Story length:", data?.story?.length || 0);
      
      // Force set the content
      if (data) {
        setGeneratedContent(data);
        setEditableStory(data.story || "");
        setEditableRules(data.rules || "");
        console.log("Set generatedContent to:", data);
        console.log("Set editableStory to:", data.story || "");
      }
      
      setCurrentStep(1);
      toast({
        title: "Game Content Generated!",
        description: "Your game concept has been developed with AI assistance.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Failed to generate game content. Please try again.",
        variant: "destructive",
      });
    },
  });

  const generateArtworkMutation = useMutation({
    mutationFn: async ({ type, name, description, theme }: { type: string; name: string; description: string; theme: string }) => {
      console.log("Generating artwork for:", { type, name, description, theme });
      
      const endpoint = type === 'card' ? '/api/ai/generate-card-art' : 
                     type === 'miniature' ? '/api/ai/generate-miniature-art' : 
                     '/api/ai/generate-map-art';
      
      const body = type === 'card' ? { cardName: name, cardDescription: description, theme } :
                   type === 'miniature' ? { miniatureName: name, miniatureDescription: description, theme } :
                   { mapName: name, mapDescription: description, theme };
      
      console.log("Artwork API request:", { endpoint, body });
      
      const response = await apiRequest("POST", endpoint, body);
      const data = await response.json();
      console.log("Artwork API response:", data);
      return data;
    },
    onSuccess: (data, variables) => {
      console.log("Artwork success callback:", { data, variables });
      const { type, name } = variables;
      
      if (data && data.url) {
        if (type === 'card') {
          setCardArtwork(prev => ({ ...prev, [name]: data.url }));
        } else if (type === 'miniature') {
          setMiniatureArtwork(prev => ({ ...prev, [name]: data.url }));
        } else {
          setMapArtwork(prev => ({ ...prev, [name]: data.url }));
        }
        
        toast({
          title: "Artwork Generated!",
          description: `Created artwork for ${name}`,
        });
      } else {
        console.error("Invalid artwork response:", data);
        toast({
          title: "Artwork Generation Issue", 
          description: `Received invalid response for ${name}`,
          variant: "destructive",
        });
      }
    },
    onError: (error, variables) => {
      console.error("Artwork generation error:", error, variables);
      toast({
        title: "Artwork Generation Failed", 
        description: `Failed to generate artwork for ${variables.name}: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const regenerateStoryMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/regenerate-story", {
        concept,
        currentStory: editableStory
      });
      const data = await response.json();
      console.log("Story regeneration response:", data);
      return data;
    },
    onSuccess: (data) => {
      setEditableStory(data.story);
      toast({
        title: "Story Regenerated!",
        description: "A new story has been generated for your game.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to regenerate story. Please try again.",
        variant: "destructive",
      });
    },
  });

  const regenerateRulesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/regenerate-rules", {
        concept,
        currentRules: editableRules || generatedContent?.rules || ""
      });
      const data = await response.json();
      return data;
    },
    onSuccess: (data) => {
      setEditableRules(data.rules);
      if (generatedContent) {
        setGeneratedContent({ 
          ...generatedContent, 
          rules: data.rules,
          componentList: data.componentList 
        });
      }
      
      // Auto-sync assets with the new rules and component list
      if (data.componentList) {
        syncAssetsWithComponentList(data.componentList);
      }
      
      toast({
        title: "Rules Regenerated!",
        description: "New rules and component list generated. Syncing assets...",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to regenerate rules. Please try again.",
        variant: "destructive",
      });
    },
  });

  const syncAssetsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/ai/sync-assets", {
        rules: editableRules || generatedContent?.rules || "",
        currentAssets: generatedContent
      });
      const data = await response.json();
      return data;
    },
    onSuccess: (data) => {
      setGeneratedContent(data);
      // Clear artwork to force regeneration with new assets
      setCardArtwork({});
      setMiniatureArtwork({});
      setMapArtwork({});
      // Reset selections
      setSelectedCards([]);
      setSelectedMiniatures([]);
      setSelectedMaps([]);
      toast({
        title: "Assets Synced!",
        description: "All cards, miniatures, and maps now match the rules.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to sync assets with rules. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Helper function to sync assets with component list
  const syncAssetsWithComponentList = (componentList: {decks: Array<{deckName: string, cards: Array<{name: string, quantity: number}>}>, miniatures: string[], maps: string[]}) => {
    if (!generatedContent) return;
    
    // Create card assets based on deck structure
    const newCardIdeas = componentList.decks.flatMap(deck => 
      deck.cards.map(card => ({
        name: card.name,
        type: "component",
        description: `A game component from ${deck.deckName} referenced in the rules`,
        mechanics: "As described in the rules",
        deckName: deck.deckName
      }))
    );
    
    const newMiniatureIdeas = componentList.miniatures.map(name => ({
      name,
      type: "component",
      description: `A game piece referenced in the rules`,
      role: "As described in the rules"
    }));
    
    const newMapIdeas = componentList.maps.map(name => ({
      name,
      type: "component",
      description: `A game location referenced in the rules`,
      features: ["As described in the rules"]
    }));
    
    // Update generated content with new assets
    setGeneratedContent({
      ...generatedContent,
      componentList,
      cardIdeas: newCardIdeas,
      miniatureIdeas: newMiniatureIdeas,
      mapIdeas: newMapIdeas
    });
    
    // Clear artwork to force regeneration
    setCardArtwork({});
    setMiniatureArtwork({});
    setMapArtwork({});
    
    // Reset selections
    setSelectedCards([]);
    setSelectedMiniatures([]);
    setSelectedMaps([]);
  };

  const saveProjectMutation = useMutation({
    mutationFn: async (finalSave = false) => {
      const projectData = {
        name: `${concept.genre} Game - ${concept.theme}`,
        description: concept.description,
        type: "wizard-generated",
        data: {
          concept,
          generatedContent: {
            ...generatedContent,
            story: editableStory, // Use the edited story
            rules: editableRules || generatedContent?.rules || "" // Use the edited rules
          },
          selectedCards,
          selectedMiniatures,
          selectedMaps,
          cardArtwork,
          miniatureArtwork,
          mapArtwork,
          miniature3DModels,
          map3DModels,
          currentStep,
          editableStory, // Include the editable story at top level for easier access
          generatedScript,
          editableScript,
          cardFrames,
          editableCardDescriptions, // Include edited card descriptions
          wizardProgress: {
            conceptComplete: !!generatedContent,
            contentReviewed: currentStep >= 1,
            artworkGenerated: currentStep >= 2,
            modelsGenerated: currentStep >= 3 && (Object.keys(miniature3DModels).length > 0 || Object.keys(map3DModels).length > 0),
            scriptGenerated: currentStep >= 4 && !!generatedScript,
            gameFinalized: finalSave
          },
          projectId: currentProjectId
        }
      };
      
      console.log("Saving project data with artwork:", {
        cardArtwork,
        miniatureArtwork,
        mapArtwork
      });
      
      // If we have a project ID, update existing project; otherwise create new
      if (currentProjectId) {
        return apiRequest("PUT", `/api/projects/${currentProjectId}`, projectData);
      } else {
        const response = await apiRequest("POST", "/api/projects", projectData);
        const newProject = await response.json();
        setCurrentProjectId(newProject.id);
        return newProject;
      }
    },
    onSuccess: (_, finalSave) => {
      toast({
        title: finalSave ? "Project Saved!" : "Progress Saved!",
        description: finalSave 
          ? "Your generated game has been saved to your projects."
          : "Your Game Wizard progress has been saved. You can continue later from My Projects.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
  });

  const saveAsProjectMutation = useMutation({
    mutationFn: async (newName: string) => {
      if (!currentProjectId) {
        throw new Error("No project to save as");
      }
      
      const response = await apiRequest("POST", `/api/projects/${currentProjectId}/save-as`, { name: newName });
      const newProject = await response.json();
      setCurrentProjectId(newProject.id);
      return newProject;
    },
    onSuccess: (newProject) => {
      toast({
        title: "Saved as New Project!",
        description: `Created "${newProject.name}" as a new project version.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
    },
    onError: () => {
      toast({
        title: "Save As Failed",
        description: "Failed to save as new project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Auto-save progress function
  const saveProgress = () => {
    if (concept.genre && concept.theme) {
      saveProjectMutation.mutate(false);
    }
  };

  // Save As dialog functions
  const handleSaveAs = () => {
    if (saveAsName.trim()) {
      saveAsProjectMutation.mutate(saveAsName.trim());
      setShowSaveAsDialog(false);
      setSaveAsName("");
    }
  };

  const openSaveAsDialog = () => {
    setSaveAsName(`${concept.genre} Game - ${concept.theme} (Copy)`);
    setShowSaveAsDialog(true);
  };

  // Script generation mutation
  const generateScriptMutation = useMutation({
    mutationFn: async () => {
      const rules = editableRules || generatedContent?.rules || "";
      const response = await apiRequest("POST", "/api/ai/generate-script", {
        gameRules: rules,
        components: generatedContent,
        concept
      });
      const data = await response.json();
      console.log("Script generation API response:", data);
      return data;
    },
    onSuccess: (data) => {
      console.log("Script generation success:", { hasScript: !!data.script, scriptLength: data.script?.length || 0 });
      setGeneratedScript(data.script);
      setEditableScript(data.script);
      toast({
        title: "Script Generated!",
        description: "TTS Lua script has been generated for your game.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Failed to generate TTS script. Please try again.",
        variant: "destructive",
      });
    },
  });

  // 3D Model Generation mutation with timeout handling
  const generateIndividual3DMutation = useMutation({
    mutationFn: async (miniatureName: string) => {
      if (!currentProjectId || !miniatureArtwork[miniatureName]) {
        throw new Error("Missing project ID or miniature artwork");
      }
      
      const response = await apiRequest("POST", "/api/ai/generate-3d-model", {
        miniatureName,
        miniatureImageUrl: miniatureArtwork[miniatureName],
        projectId: currentProjectId
      });
      
      return response.json();
    },
    onSuccess: (data, miniatureName) => {
      toast({
        title: "3D Generation Started",
        description: `3D model generation started for ${miniatureName}. This may take 5-15 minutes.`,
      });
      
      // Start polling for completion
      const pollInterval = setInterval(async () => {
        if (!currentProjectId) return;
        
        try {
          const response = await apiRequest("GET", `/api/ai/3d-generation-status/${currentProjectId}`);
          const statusData = await response.json();
          
          if (statusData.miniature3DModels[miniatureName]) {
            // Model is ready
            setMiniature3DModels(prev => ({
              ...prev,
              [miniatureName]: statusData.miniature3DModels[miniatureName]
            }));
            
            clearInterval(pollInterval);
            
            toast({
              title: "3D Model Ready!",
              description: `3D model for ${miniatureName} has been generated successfully.`,
            });
          }
        } catch (error) {
          console.error("Error polling 3D status:", error);
        }
      }, 10000); // Poll every 10 seconds
      
      // Stop polling after 20 minutes
      setTimeout(() => clearInterval(pollInterval), 20 * 60 * 1000);
    },
    onError: (error) => {
      toast({
        title: "Generation Failed",
        description: "Failed to start 3D model generation. Please try again.",
        variant: "destructive",
      });
    },
  });

  const generate3DModelsMutation = useMutation({
    mutationFn: async () => {
      const request = {
        miniatureArtwork,
        mapArtwork,
        selectedMiniatures,
        selectedMaps,
        projectId: currentProjectId
      };
      
      // Set a client-side timeout of 10 minutes for better UX
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('3D model generation is taking longer than expected. You can skip this step and continue.')), 600000); // 10 minutes
      });
      
      const apiPromise = apiRequest("POST", "/api/ai/generate-3d-models", request).then(res => res.json());
      
      return Promise.race([apiPromise, timeoutPromise]);
    },
    onSuccess: (data) => {
      if (data.status === 'started') {
        // Background generation started successfully
        toast({
          title: "3D Generation Started",
          description: `Generating ${data.miniatures} miniatures and ${data.maps} maps in background. Use "Check for Completed Models" to see progress.`,
          duration: 8000,
        });
        
        // Start monitoring progress with localStorage tracking
        setGenerating3DModels(true);
        setModelGenerationStartTime(Date.now());
        setModelGenerationProgress(10); // Show some initial progress
        
        if (currentProjectId) {
          localStorage.setItem(`3d-generation-${currentProjectId}`, 'true');
          localStorage.setItem(`3d-generation-start-${currentProjectId}`, Date.now().toString());
          localStorage.setItem(`3d-generation-progress-${currentProjectId}`, '10');
        }
      } else {
        // Legacy handling for direct completion (shouldn't happen with new system)
        setMiniature3DModels(data.miniature3DModels || {});
        setMap3DModels(data.map3DModels || {});
        setGenerating3DModels(false);
        setModelGenerationProgress(100);
      }
    },
    onError: (error) => {
      setGenerating3DModels(false);
      setModelGenerationProgress(0);
      setModelGenerationStartTime(null);
      
      // Clear localStorage on error
      if (currentProjectId) {
        localStorage.removeItem(`3d-generation-${currentProjectId}`);
        localStorage.removeItem(`3d-generation-start-${currentProjectId}`);
        localStorage.removeItem(`3d-generation-progress-${currentProjectId}`);
      }
      
      toast({
        title: "3D Model Generation Issue",
        description: error.message || "3D model generation is taking longer than expected. You can skip this step and continue with your game.",
        variant: "destructive",
      });
    },
  });

  // Progress tracking effect for 3D model generation
  useEffect(() => {
    let progressInterval: NodeJS.Timeout | null = null;
    
    console.log('Progress tracking effect triggered:', {
      generating3DModels,
      mutationPending: generate3DModelsMutation.isPending,
      modelGenerationStartTime,
      currentProgress: modelGenerationProgress,
      restoringGeneration
    });
    
    if (generating3DModels || generate3DModelsMutation.isPending) {
      // Use existing start time or restore from localStorage
      let startTime = modelGenerationStartTime;
      
      if (!startTime && currentProjectId) {
        const storedStartTime = localStorage.getItem(`3d-generation-start-${currentProjectId}`);
        startTime = storedStartTime ? parseInt(storedStartTime) : Date.now();
        console.log('Restored start time from localStorage:', new Date(startTime).toLocaleTimeString());
        setModelGenerationStartTime(startTime);
      } else if (!startTime) {
        startTime = Date.now();
        console.log('Setting new start time:', new Date(startTime).toLocaleTimeString());
        setModelGenerationStartTime(startTime);
      }
      
      // Calculate initial progress
      const elapsed = Date.now() - startTime;
      const totalExpectedTime = 15 * 60 * 1000; // 15 minutes in milliseconds
      const initialProgress = Math.min(95, (elapsed / totalExpectedTime) * 100);
      
      console.log('Progress calculation:', {
        elapsed: elapsed / 1000 + 's',
        initialProgress: initialProgress + '%',
        startTime: new Date(startTime).toLocaleTimeString()
      });
      
      // Always check for stored progress from restoration (persistent across all effect runs)
      const storedProgress = localStorage.getItem(`3d-generation-progress-${currentProjectId}`);
      const restoredProgress = storedProgress ? parseFloat(storedProgress) : 0;
      
      // Priority: stored progress > current progress > calculated progress
      if (restoredProgress > modelGenerationProgress) {
        console.log('Restoring progress from localStorage (persistent):', restoredProgress + '%');
        setModelGenerationProgress(restoredProgress);
        // Don't start interval during restoration
        if (restoringGeneration) {
          console.log('Skipping interval during active restoration');
          return;
        }
      } else if (modelGenerationProgress === 0 && initialProgress > 0) {
        console.log('Setting initial progress in tracking effect:', initialProgress);
        setModelGenerationProgress(initialProgress);
      } else if (modelGenerationProgress > 0) {
        console.log('Progress already set, not overriding:', modelGenerationProgress);
      } else {
        console.log('Progress tracking: current=' + modelGenerationProgress + '%, calculated=' + initialProgress + '%');
      }
      
      // Start progress interval (but respect stored progress)
      progressInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const calculatedProgress = Math.min(95, (elapsed / totalExpectedTime) * 100); // Cap at 95% until completion
        
        // Check if we have stored progress that's higher than calculated
        const storedProgress = localStorage.getItem(`3d-generation-progress-${currentProjectId}`);
        const restoredProgress = storedProgress ? parseFloat(storedProgress) : 0;
        
        const finalProgress = Math.max(calculatedProgress, restoredProgress);
        
        console.log('Progress interval update:', finalProgress + '%', 'elapsed:', Math.floor(elapsed/1000) + 's', 'stored:', restoredProgress + '%');
        setModelGenerationProgress(finalProgress);
        
        // Update stored progress to the latest value
        if (currentProjectId) {
          localStorage.setItem(`3d-generation-progress-${currentProjectId}`, finalProgress.toString());
        }
      }, 1000);
    } else if (!generating3DModels && !generate3DModelsMutation.isPending && modelGenerationProgress < 100) {
      // Only reset if we're not completing
      console.log('Resetting progress tracking');
      setModelGenerationProgress(0);
      setModelGenerationStartTime(null);
    }
    
    return () => {
      if (progressInterval) {
        clearInterval(progressInterval);
      }
    };
  }, [generating3DModels, generate3DModelsMutation.isPending, modelGenerationStartTime, restoringGeneration]);

  // Steam Workshop Guide mutation - shows instructions instead of uploading
  const uploadToWorkshopMutation = useMutation({
    mutationFn: async () => {
      // Just trigger the guide instead of actual upload
      return { success: false, showGuide: true };
    },
    onSuccess: () => {
      toast({
        title: "Steam Workshop Upload Guide",
        description: "Steam Workshop uploads require manual steps. Use 'Export TTS Plugin' first, then follow the Steam Workshop upload process.",
        variant: "default",
      });
    },
    onError: () => {
      // This shouldn't happen for the guide
    },
  });

  // TTS Plugin Export mutation
  const exportTTSPluginMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/export-tts-plugin", {
        concept,
        generatedContent,
        editableRules: editableRules || generatedContent?.rules || "",
        editableStory,
        generatedScript: editableScript || generatedScript,
        cardArtwork,
        miniatureArtwork,
        mapArtwork,
        selectedCards,
        selectedMiniatures,
        selectedMaps,
        miniature3DModels,
        map3DModels,
        editableCardDescriptions
      });
      const data = await response.json();
      return data;
    },
    onSuccess: (data) => {
      if (data.downloadUrl) {
        // Create a temporary link to download the plugin
        const link = document.createElement('a');
        link.href = data.downloadUrl;
        link.download = data.filename || `${concept.genre}_${concept.theme}_TTS_Complete.json`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast({
          title: "TTS Plugin Exported!",
          description: `Complete game package downloaded with ${data.componentCount?.totalAssets || 0} assets and full Lua script.`,
        });

        console.log("TTS Plugin export successful:", {
          filename: data.filename,
          size: data.size,
          components: data.componentCount
        });
      }
    },
    onError: () => {
      toast({
        title: "Export Failed",
        description: "Failed to export TTS plugin. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Image upload mutation
  const uploadImageMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      
      const response = await fetch('/api/upload-image', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Failed to upload image');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      if (editingImage && data.url) {
        const { type, name } = editingImage;
        
        // Update the appropriate artwork state
        if (type === 'card') {
          setCardArtwork(prev => ({ ...prev, [name]: data.url }));
        } else if (type === 'miniature') {
          setMiniatureArtwork(prev => ({ ...prev, [name]: data.url }));
        } else {
          setMapArtwork(prev => ({ ...prev, [name]: data.url }));
        }
        
        setEditingImage(null);
        toast({
          title: "Image Uploaded!",
          description: "Your custom artwork has been uploaded successfully.",
        });
      }
    },
    onError: () => {
      toast({
        title: "Upload Failed",
        description: "Failed to upload image. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Image processing functions
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && editingImage) {
      uploadImageMutation.mutate(file);
    }
  };

  const handleImageLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
    // Initialize crop box to center quarter of image
    setCropBox({
      x: img.naturalWidth * 0.25,
      y: img.naturalHeight * 0.25,
      width: img.naturalWidth * 0.5,
      height: img.naturalHeight * 0.5
    });
  };

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!imageRef.current) return;
    
    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = imageSize.width / rect.width;
    const scaleY = imageSize.height / rect.height;
    
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    
    setIsDragging(true);
    setDragStart({ x, y });
    setCropBox({ x, y, width: 0, height: 0 });
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !imageRef.current) return;
    
    event.preventDefault();
    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = imageSize.width / rect.width;
    const scaleY = imageSize.height / rect.height;
    
    const currentX = Math.max(0, Math.min(imageSize.width, (event.clientX - rect.left) * scaleX));
    const currentY = Math.max(0, Math.min(imageSize.height, (event.clientY - rect.top) * scaleY));
    
    setCropBox({
      x: Math.min(dragStart.x, currentX),
      y: Math.min(dragStart.y, currentY),
      width: Math.abs(currentX - dragStart.x),
      height: Math.abs(currentY - dragStart.y)
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleCropImage = async () => {
    if (!editingImage || !cropBox.width || !cropBox.height) return;
    
    try {
      const response = await apiRequest("POST", "/api/crop-image", {
        imageUrl: editingImage.currentUrl,
        x: Math.round(cropBox.x),
        y: Math.round(cropBox.y),
        width: Math.round(cropBox.width),
        height: Math.round(cropBox.height)
      });
      
      const data = await response.json();
      
      if (data.url) {
        const { type, name } = editingImage;
        
        if (type === 'card') {
          setCardArtwork(prev => ({ ...prev, [name]: data.url }));
        } else if (type === 'miniature') {
          setMiniatureArtwork(prev => ({ ...prev, [name]: data.url }));
        } else {
          setMapArtwork(prev => ({ ...prev, [name]: data.url }));
        }
        
        setEditingImage(null);
        
        // Auto-save progress after crop
        setTimeout(() => {
          if (concept.genre && concept.theme) {
            saveProjectMutation.mutate(false);
          }
        }, 500);
        
        toast({
          title: "Image Cropped!",
          description: "Your artwork has been cropped and saved successfully.",
        });
      }
    } catch (error) {
      toast({
        title: "Crop Failed",
        description: "Failed to crop image. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleResizeImage = async () => {
    if (!editingImage) return;
    
    try {
      const response = await apiRequest("POST", "/api/resize-image", {
        imageUrl: editingImage.currentUrl,
        width: resizeSettings.width,
        height: resizeSettings.height,
      });
      
      const data = await response.json();
      
      if (data.url) {
        const { type, name } = editingImage;
        
        if (type === 'card') {
          setCardArtwork(prev => ({ ...prev, [name]: data.url }));
        } else if (type === 'miniature') {
          setMiniatureArtwork(prev => ({ ...prev, [name]: data.url }));
        } else {
          setMapArtwork(prev => ({ ...prev, [name]: data.url }));
        }
        
        setEditingImage(null);
        
        // Auto-save progress after resize
        setTimeout(() => {
          if (concept.genre && concept.theme) {
            saveProjectMutation.mutate(false);
          }
        }, 500);
        
        toast({
          title: "Image Resized!",
          description: "Your artwork has been resized and saved successfully.",
        });
      }
    } catch (error) {
      toast({
        title: "Resize Failed",
        description: "Failed to resize image. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleMechanicToggle = (mechanic: string) => {
    setConcept(prev => ({
      ...prev,
      mechanics: prev.mechanics.includes(mechanic)
        ? prev.mechanics.filter(m => m !== mechanic)
        : [...prev.mechanics, mechanic]
    }));
  };

  const handleGenerateGame = () => {
    if (!concept.genre || !concept.theme || !concept.description) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields before generating.",
        variant: "destructive",
      });
      return;
    }
    generateGameMutation.mutate(concept);
  };

  const handleGenerateArtwork = (type: string, name: string, description: string) => {
    generateArtworkMutation.mutate({ 
      type, 
      name, 
      description, 
      theme: concept.theme 
    });
  };

  const handleCardSelection = (cardName: string) => {
    setSelectedCards(prev => 
      prev.includes(cardName) 
        ? prev.filter(c => c !== cardName)
        : [...prev, cardName]
    );
  };

  const handleMiniatureSelection = (miniatureName: string) => {
    setSelectedMiniatures(prev => 
      prev.includes(miniatureName) 
        ? prev.filter(m => m !== miniatureName)
        : [...prev, miniatureName]
    );
  };

  const handleMapSelection = (mapName: string) => {
    setSelectedMaps(prev => 
      prev.includes(mapName) 
        ? prev.filter(m => m !== mapName)
        : [...prev, mapName]
    );
  };

  const generateIndividual3DModel = (miniatureName: string) => {
    generateIndividual3DMutation.mutate(miniatureName);
  };

  // Function to check generation status
  const checkGenerationStatus = async () => {
    if (!currentProjectId) return;
    
    try {
      const response = await apiRequest("GET", `/api/ai/3d-generation-status/${currentProjectId}`);
      const statusData = await response.json();
      
      console.log('Generation status check:', statusData);
      
      if (statusData.completed && (Object.keys(statusData.miniature3DModels || {}).length > 0 || Object.keys(statusData.map3DModels || {}).length > 0)) {
        // Generation is complete, update state
        setMiniature3DModels(statusData.miniature3DModels || {});
        setMap3DModels(statusData.map3DModels || {});
        setGenerating3DModels(false);
        setModelGenerationProgress(100);
        
        // Clear localStorage
        localStorage.removeItem(`3d-generation-${currentProjectId}`);
        localStorage.removeItem(`3d-generation-start-${currentProjectId}`);
        localStorage.removeItem(`3d-generation-progress-${currentProjectId}`);
        
        const modelCount = Object.keys(statusData.miniature3DModels || {}).length + Object.keys(statusData.map3DModels || {}).length;
        
        toast({
          title: "🎉 3D Models Completed!",
          description: `${modelCount} 3D models are now ready to view and use.`,
          duration: 5000,
        });
        
        // Scroll to models section
        setTimeout(() => {
          const modelsSection = document.querySelector('[data-3d-models-section]');
          if (modelsSection) {
            modelsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 500);
      }
    } catch (error) {
      console.error('Failed to check generation status:', error);
    }
  };

  // Function to start 3D model generation with progress tracking
  const start3DModelGeneration = () => {
    console.log('start3DModelGeneration called with state:', {
      currentProjectId,
      generating3DModels,
      selectedMiniatures: selectedMiniatures.length,
      selectedMaps: selectedMaps.length,
      mutationPending: generate3DModelsMutation.isPending
    });
    
    if (selectedMiniatures.length === 0 && selectedMaps.length === 0) {
      toast({
        title: "No Assets Selected",
        description: "Please select miniatures or maps to generate 3D models for.",
        variant: "destructive",
      });
      return;
    }
    
    // Check if generation is already in progress or restoring
    if (currentProjectId) {
      const isAlreadyGenerating = localStorage.getItem(`3d-generation-${currentProjectId}`);
      console.log('Checking existing generation state:', { isAlreadyGenerating, generating3DModels, restoringGeneration });
      
      if (isAlreadyGenerating === 'true' || generating3DModels || restoringGeneration) {
        console.log('3D generation already in progress or restoring for this project, skipping new request');
        toast({
          title: "Generation Already in Progress",
          description: "3D models are already being generated for this project.",
          variant: "destructive",
        });
        return;
      }
    }
    
    const startTime = Date.now();
    console.log('Starting new 3D generation for project', currentProjectId, 'at', new Date(startTime).toLocaleTimeString());
    
    setGenerating3DModels(true);
    setModelGenerationProgress(0);
    setModelGenerationStartTime(startTime);
    
    // Store generation state in localStorage and clear any cancelled flag
    if (currentProjectId) {
      localStorage.setItem(`3d-generation-${currentProjectId}`, 'true');
      localStorage.setItem(`3d-generation-start-${currentProjectId}`, startTime.toString());
      localStorage.removeItem(`3d-generation-cancelled-${currentProjectId}`);
    }
    
    generate3DModelsMutation.mutate();
  };

  // Card frame generation mutation
  const generateCardFrameMutation = useMutation({
    mutationFn: async ({ cardName, cardDescription, cardType, frameColor: customFrameColor }: { cardName: string; cardDescription: string; cardType: string; frameColor?: string }) => {
      const response = await apiRequest("POST", "/api/ai/generate-card-frame", {
        cardName,
        cardDescription,
        theme: concept.theme,
        cardType,
        frameColor: customFrameColor || frameColor
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      const { cardName } = variables;
      setCardFrames(prev => ({ ...prev, [cardName]: data.url }));
      toast({
        title: "Card Frame Generated!",
        description: `Frame for "${cardName}" has been created.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Frame Generation Failed",
        description: error.message || "Failed to generate card frame. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Card finalization mutation
  const finalizeCardMutation = useMutation({
    mutationFn: async ({ cardName, cardArtwork, cardFrame, cardDescription, cardType }: { 
      cardName: string; 
      cardArtwork: string; 
      cardFrame: string; 
      cardDescription: string; 
      cardType: string; 
    }) => {
      const response = await apiRequest("POST", "/api/finalize-card", {
        cardName,
        cardArtwork,
        cardFrame,
        cardDescription,
        cardType,
        theme: concept.theme
      });
      return response.json();
    },
    onSuccess: (data, variables) => {
      const { cardName } = variables;
      setFinalizedCards(prev => ({ ...prev, [cardName]: true }));
      toast({
        title: "Card Finalized!",
        description: `"${cardName}" has been saved and uploaded to Steam Cloud.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Finalization Failed",
        description: error.message || "Failed to finalize card. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Apply master frame to all cards
  const applyMasterFrameToAll = () => {
    if (!masterFrameUrl) return;
    
    const frameUpdates: GeneratedArtwork = {};
    selectedCards.forEach(cardName => {
      frameUpdates[cardName] = masterFrameUrl;
    });
    
    setCardFrames(prev => ({ ...prev, ...frameUpdates }));
    toast({
      title: "Master Frame Applied!",
      description: `Applied the same frame to all ${selectedCards.length} cards.`,
    });
  };

  // Check if assets match rules
  const checkAssetRulesAlignment = () => {
    const currentRules = editableRules || generatedContent?.rules || "";
    const lowercaseRules = currentRules.toLowerCase();
    
    const cardMatches = generatedContent?.cardIdeas?.filter(card => 
      lowercaseRules.includes(card.name.toLowerCase()) || 
      lowercaseRules.includes(card.type.toLowerCase())
    ) || [];
    
    const miniatureMatches = generatedContent?.miniatureIdeas?.filter(mini => 
      lowercaseRules.includes(mini.name.toLowerCase()) || 
      lowercaseRules.includes(mini.type.toLowerCase())
    ) || [];
    
    const mapMatches = generatedContent?.mapIdeas?.filter(map => 
      lowercaseRules.includes(map.name.toLowerCase()) || 
      lowercaseRules.includes(map.type.toLowerCase())
    ) || [];
    
    return {
      cardMatches,
      miniatureMatches,
      mapMatches,
      totalMatches: cardMatches.length + miniatureMatches.length + mapMatches.length,
      totalAssets: (generatedContent?.cardIdeas?.length || 0) + 
                   (generatedContent?.miniatureIdeas?.length || 0) + 
                   (generatedContent?.mapIdeas?.length || 0)
    };
  };

  const genres = [
    "Fantasy", "Sci-Fi", "Horror", "Mystery", "Adventure", "Strategy", 
    "Social Deduction", "Cooperative", "Economic", "War", "Racing", "Party"
  ];

  const mechanics = [
    "Deck Building", "Area Control", "Hand Management", "Tile Placement",
    "Resource Management", "Worker Placement", "Dice Rolling", "Set Collection",
    "Engine Building", "Drafting", "Bluffing", "Auction", "Cooperative Play"
  ];

  const steps = [
    { title: "Game Concept", icon: Wand2 },
    { title: "Review Content", icon: FileText },
    { title: "Generate Artwork", icon: ImageIcon },
    { title: "Generate 3D Miniatures", icon: Crown },
    { title: "Generate Scripts", icon: Code },
    { title: "Finalize Game", icon: CheckCircle }
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Progress Header */}
      <Card className="navy-card border rounded-xl">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl bg-gradient-to-r from-accent-teal to-accent-red bg-clip-text text-transparent">
                AI Game Creation Wizard
              </CardTitle>
              <p className="text-text-secondary mt-2">
                Transform your game idea into a complete TTS experience with AI assistance
              </p>
            </div>
            <Sparkles className="text-accent-teal text-3xl" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4">
            {steps.map((step, index) => (
              <div key={index} className="flex items-center">
                <button
                  onClick={() => {
                    // Allow navigation to any step that has content or is the next logical step
                    if (index === 0 || // Always allow going to concept
                        (index === 1 && generatedContent) || // Content step if content exists
                        (index === 2 && generatedContent) || // Artwork step if content exists
                        (index === 3 && (selectedMiniatures.length > 0 || selectedMaps.length > 0)) || // 3D step if items selected
                        (index === 4 && (generatedScript || editableScript))) { // Scripts step if script exists
                      setCurrentStep(index);
                    }
                  }}
                  disabled={!(
                    index === 0 || // Always allow going to concept
                    (index === 1 && generatedContent) || // Content step if content exists
                    (index === 2 && generatedContent) || // Artwork step if content exists
                    (index === 3 && (selectedMiniatures.length > 0 || selectedMaps.length > 0)) || // 3D step if items selected
                    (index === 4 && (generatedScript || editableScript)) // Scripts step if script exists
                  )}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
                    index === currentStep 
                      ? 'bg-accent-teal text-navy-dark shadow-lg shadow-accent-teal/25 scale-110' 
                      : index < currentStep 
                        ? 'bg-accent-teal/70 text-navy-dark hover:bg-accent-teal hover:scale-105 cursor-pointer' 
                        : !(
                            index === 0 || 
                            (index === 1 && generatedContent) || 
                            (index === 2 && generatedContent) || 
                            (index === 3 && (selectedMiniatures.length > 0 || selectedMaps.length > 0)) || 
                            (index === 4 && (generatedScript || editableScript))
                          )
                          ? 'bg-navy-light text-text-secondary cursor-not-allowed opacity-50'
                          : 'bg-navy-light text-text-secondary hover:bg-navy-light/70 hover:scale-105 cursor-pointer'
                  }`}
                  title={`${step.title}${
                    !(
                      index === 0 || 
                      (index === 1 && generatedContent) || 
                      (index === 2 && generatedContent) || 
                      (index === 3 && (selectedMiniatures.length > 0 || selectedMaps.length > 0)) || 
                      (index === 4 && (generatedScript || editableScript))
                    ) ? ' (Complete previous steps first)' : ''
                  }`}
                >
                  <step.icon className="h-5 w-5" />
                </button>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-1 mx-2 transition-all duration-200 ${
                    index < currentStep ? 'bg-accent-teal' : 'bg-navy-light'
                  }`}></div>
                )}
              </div>
            ))}
          </div>
          <div className="text-center">
            <p className="text-sm text-text-secondary">
              Step {currentStep + 1} of {steps.length}: {steps[currentStep].title}
            </p>
            <p className="text-xs text-text-secondary/60 mt-1">
              Click any available step to navigate
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Step Content */}
      {currentStep === 0 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="text-accent-teal" />
              Define Your Game Concept
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Genre *</label>
                  <Select value={concept.genre} onValueChange={(value) => setConcept(prev => ({ ...prev, genre: value }))}>
                    <SelectTrigger className="navy-input">
                      <SelectValue placeholder="Select game genre" />
                    </SelectTrigger>
                    <SelectContent>
                      {genres.map(genre => (
                        <SelectItem key={genre} value={genre}>{genre}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Theme *</label>
                  <Input
                    placeholder="e.g., Medieval kingdoms, Space exploration, Zombie apocalypse"
                    value={concept.theme}
                    onChange={(e) => setConcept(prev => ({ ...prev, theme: e.target.value }))}
                    className="navy-input"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Player Count</label>
                  <Select value={concept.playerCount} onValueChange={(value) => setConcept(prev => ({ ...prev, playerCount: value }))}>
                    <SelectTrigger className="navy-input">
                      <SelectValue placeholder="Number of players" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-2">1-2 Players</SelectItem>
                      <SelectItem value="2-4">2-4 Players</SelectItem>
                      <SelectItem value="3-6">3-6 Players</SelectItem>
                      <SelectItem value="4-8">4-8 Players</SelectItem>
                      <SelectItem value="6+">6+ Players</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Game Duration</label>
                  <Select value={concept.duration} onValueChange={(value) => setConcept(prev => ({ ...prev, duration: value }))}>
                    <SelectTrigger className="navy-input">
                      <SelectValue placeholder="Expected play time" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15-30 mins">15-30 minutes</SelectItem>
                      <SelectItem value="30-60 mins">30-60 minutes</SelectItem>
                      <SelectItem value="60-90 mins">60-90 minutes</SelectItem>
                      <SelectItem value="90+ mins">90+ minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Complexity</label>
                  <Select value={concept.complexity} onValueChange={(value) => setConcept(prev => ({ ...prev, complexity: value }))}>
                    <SelectTrigger className="navy-input">
                      <SelectValue placeholder="Game complexity" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Light">Light (Easy to learn)</SelectItem>
                      <SelectItem value="Medium">Medium (Moderate complexity)</SelectItem>
                      <SelectItem value="Heavy">Heavy (Complex strategy)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Game Mechanics</label>
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {mechanics.map(mechanic => (
                      <div key={mechanic} className="flex items-center space-x-2">
                        <Checkbox
                          checked={concept.mechanics.includes(mechanic)}
                          onCheckedChange={() => handleMechanicToggle(mechanic)}
                        />
                        <label className="text-sm">{mechanic}</label>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Game Description *</label>
                  <Textarea
                    placeholder="Describe your game idea, what makes it unique, target audience, key features..."
                    value={concept.description}
                    onChange={(e) => setConcept(prev => ({ ...prev, description: e.target.value }))}
                    className="navy-input min-h-32"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button 
                onClick={handleGenerateGame}
                disabled={generateGameMutation.isPending}
                className="btn-primary px-8 py-3"
              >
                {generateGameMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Generating Game...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-5 w-5" />
                    Generate Game with AI
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === 1 && generatedContent && (
        <div className="space-y-6">
          <Card className="navy-card border rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="text-accent-teal" />
                Generated Game Content
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="story" className="w-full">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="story">Story</TabsTrigger>
                  <TabsTrigger value="rules">Rules</TabsTrigger>
                  <TabsTrigger value="cards">Cards ({generatedContent.cardIdeas?.length || 0})</TabsTrigger>
                  <TabsTrigger value="miniatures">Miniatures ({generatedContent.miniatureIdeas?.length || 0})</TabsTrigger>
                  <TabsTrigger value="maps">Maps ({generatedContent.mapIdeas?.length || 0})</TabsTrigger>
                </TabsList>

                <TabsContent value="story" className="mt-6">
                  <div className="story-section">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-bold">Game Story & Theme</h3>
                      <div className="flex items-center space-x-2">
                        {!isEditingStory ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                console.log("Edit clicked - editableStory:", editableStory);
                                console.log("Edit clicked - generatedContent?.story:", generatedContent?.story);
                                setIsEditingStory(true);
                                // Ensure the editable story is properly initialized
                                if (!editableStory && generatedContent?.story) {
                                  setEditableStory(generatedContent.story);
                                  console.log("Set editable story to:", generatedContent.story);
                                }
                              }}
                              className="flex items-center space-x-2"
                            >
                              <Edit className="h-4 w-4" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => regenerateStoryMutation.mutate()}
                              disabled={regenerateStoryMutation.isPending}
                              className="flex items-center space-x-2"
                            >
                              {regenerateStoryMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                              <span>Regenerate</span>
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setIsEditingStory(false);
                                setEditableStory(generatedContent?.story || "");
                              }}
                              className="flex items-center space-x-2"
                            >
                              <X className="h-4 w-4" />
                              <span>Cancel</span>
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => setIsEditingStory(false)}
                              className="flex items-center space-x-2 bg-green-600 hover:bg-green-700"
                            >
                              <Check className="h-4 w-4" />
                              <span>Save</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {isEditingStory ? (
                      <Textarea
                        value={editableStory || generatedContent?.story || ""}
                        onChange={(e) => {
                          console.log("Textarea onChange:", e.target.value);
                          setEditableStory(e.target.value);
                        }}
                        className="min-h-48 w-full text-content bg-navy-medium border-gray-600"
                        placeholder="Edit your game story..."
                      />
                    ) : (
                      <div className="whitespace-pre-line story-content">
                        {editableStory || generatedContent?.story || "No story content available"}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="rules" className="mt-6">
                  <div className="rules-section">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center space-x-4">
                        <h3 className="text-xl font-bold">Game Rules</h3>
                        {generatedContent && (
                          <div className="flex items-center space-x-2 text-sm text-text-secondary">
                            <span>Asset Alignment:</span>
                            <span className={`font-medium ${
                              checkAssetRulesAlignment().totalMatches === checkAssetRulesAlignment().totalAssets 
                                ? 'text-green-600' 
                                : checkAssetRulesAlignment().totalMatches > checkAssetRulesAlignment().totalAssets * 0.6 
                                  ? 'text-yellow-600' 
                                  : 'text-red-600'
                            }`}>
                              {checkAssetRulesAlignment().totalMatches}/{checkAssetRulesAlignment().totalAssets}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center space-x-2">
                        {!isEditingRules ? (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setIsEditingRules(true);
                                if (!editableRules && generatedContent?.rules) {
                                  setEditableRules(generatedContent.rules);
                                }
                              }}
                              className="flex items-center space-x-2"
                            >
                              <Edit className="h-4 w-4" />
                              <span>Edit</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => regenerateRulesMutation.mutate()}
                              disabled={regenerateRulesMutation.isPending}
                              className="flex items-center space-x-2"
                            >
                              {regenerateRulesMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RefreshCw className="h-4 w-4" />
                              )}
                              <span>Regenerate</span>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => syncAssetsMutation.mutate()}
                              disabled={syncAssetsMutation.isPending}
                              className="flex items-center space-x-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300"
                            >
                              {syncAssetsMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <ArrowRightLeft className="h-4 w-4" />
                              )}
                              <span>Sync Assets</span>
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setIsEditingRules(false);
                                setEditableRules(generatedContent?.rules || "");
                              }}
                              className="flex items-center space-x-2"
                            >
                              <X className="h-4 w-4" />
                              <span>Cancel</span>
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                setIsEditingRules(false);
                                if (generatedContent) {
                                  setGeneratedContent({ ...generatedContent, rules: editableRules });
                                }
                              }}
                              className="flex items-center space-x-2 bg-green-600 hover:bg-green-700"
                            >
                              <Check className="h-4 w-4" />
                              <span>Save</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                    {isEditingRules ? (
                      <Textarea
                        value={editableRules || generatedContent?.rules || ""}
                        onChange={(e) => setEditableRules(e.target.value)}
                        className="min-h-48 w-full text-content bg-navy-medium border-gray-600"
                        placeholder="Edit your game rules..."
                      />
                    ) : (
                      <div className="space-y-6">
                        <div className="whitespace-pre-line rules-content">
                          {editableRules || generatedContent?.rules || "No rules content available"}
                        </div>
                        
                        {/* Component List Display */}
                        {generatedContent?.componentList && (
                          <div className="bg-navy-light p-4 rounded-lg border border-gray-600">
                            <h4 className="font-semibold mb-3 text-foreground">Required Components:</h4>
                            <div className="grid grid-cols-1 gap-4">
                              {generatedContent.componentList.decks && generatedContent.componentList.decks.length > 0 && (
                                <div>
                                  <h5 className="font-medium text-sm text-muted-foreground mb-2">Card Decks</h5>
                                  <div className="space-y-3">
                                    {generatedContent.componentList.decks.map((deck, deckIndex) => (
                                      <div key={deckIndex} className="bg-navy-medium p-3 rounded border border-gray-600">
                                        <h6 className="font-medium text-accent-teal mb-2">{deck.deckName}</h6>
                                        <ul className="text-sm text-foreground space-y-1">
                                          {deck.cards.map((card, cardIndex) => (
                                            <li key={cardIndex} className="flex items-center justify-between">
                                              <div className="flex items-center space-x-2">
                                                <span className="w-1 h-1 bg-blue-500 rounded-full"></span>
                                                <span>{card.name}</span>
                                              </div>
                                              <span className="text-xs bg-accent-teal text-navy-dark px-2 py-1 rounded">x{card.quantity}</span>
                                            </li>
                                          ))}
                                        </ul>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              
                              {generatedContent.componentList.miniatures && generatedContent.componentList.miniatures.length > 0 && (
                                <div>
                                  <h5 className="font-medium text-sm text-muted-foreground mb-2">Miniatures ({generatedContent.componentList.miniatures.length})</h5>
                                  <ul className="text-sm text-foreground space-y-1">
                                    {generatedContent.componentList.miniatures.map((miniature, index) => (
                                      <li key={index} className="flex items-center space-x-2">
                                        <span className="w-1 h-1 bg-green-500 rounded-full"></span>
                                        <span>{miniature}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              
                              {generatedContent.componentList.maps && generatedContent.componentList.maps.length > 0 && (
                                <div>
                                  <h5 className="font-medium text-sm text-muted-foreground mb-2">Maps ({generatedContent.componentList.maps.length})</h5>
                                  <ul className="text-sm text-foreground space-y-1">
                                    {generatedContent.componentList.maps.map((map, index) => (
                                      <li key={index} className="flex items-center space-x-2">
                                        <span className="w-1 h-1 bg-purple-500 rounded-full"></span>
                                        <span>{map}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="cards" className="mt-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(generatedContent.cardIdeas || []).map((card, index) => (
                      <Card key={index} className={`navy-card border cursor-pointer transition-all ${
                        selectedCards.includes(card.name) ? 'border-accent-teal' : ''
                      }`} onClick={() => handleCardSelection(card.name)}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">{card.name}</h4>
                            <span className="text-xs bg-accent-teal text-navy-dark px-2 py-1 rounded">
                              {card.type}
                            </span>
                          </div>
                          <p className="text-sm text-text-secondary mb-2">{card.description}</p>
                          <p className="text-xs text-accent-teal">{card.mechanics}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="miniatures" className="mt-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(generatedContent.miniatureIdeas || []).map((miniature, index) => (
                      <Card key={index} className={`navy-card border cursor-pointer transition-all ${
                        selectedMiniatures.includes(miniature.name) ? 'border-accent-teal' : ''
                      }`} onClick={() => handleMiniatureSelection(miniature.name)}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">{miniature.name}</h4>
                            <span className="text-xs bg-accent-red text-white px-2 py-1 rounded">
                              {miniature.type}
                            </span>
                          </div>
                          <p className="text-sm text-text-secondary mb-2">{miniature.description}</p>
                          <p className="text-xs text-accent-teal">{miniature.role}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="maps" className="mt-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(generatedContent.mapIdeas || []).map((map, index) => (
                      <Card key={index} className={`navy-card border cursor-pointer transition-all ${
                        selectedMaps.includes(map.name) ? 'border-accent-teal' : ''
                      }`} onClick={() => handleMapSelection(map.name)}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-semibold">{map.name}</h4>
                            <span className="text-xs bg-purple-600 text-white px-2 py-1 rounded">
                              {map.type}
                            </span>
                          </div>
                          <p className="text-sm text-text-secondary mb-2">{map.description}</p>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {map.features.map((feature, idx) => (
                              <span key={idx} className="text-xs bg-navy-light text-text-secondary px-2 py-1 rounded">
                                {feature}
                              </span>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex justify-between mt-6">
                <Button 
                  onClick={() => setCurrentStep(0)}
                  variant="outline"
                  className="btn-outline"
                >
                  Back to Concept
                </Button>
                <div className="flex gap-3">
                  <Button 
                    onClick={saveProgress}
                    variant="outline"
                    disabled={saveProjectMutation.isPending}
                    className="btn-outline"
                  >
                    {saveProjectMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save Progress
                  </Button>
                  <Button 
                    onClick={() => {
                      // Auto-select all items for artwork generation
                      setSelectedCards(generatedContent.cardIdeas?.map(card => card.name) || []);
                      setSelectedMiniatures(generatedContent.miniatureIdeas?.map(miniature => miniature.name) || []);
                      setSelectedMaps(generatedContent.mapIdeas?.map(map => map.name) || []);
                      setCurrentStep(2);
                    }}
                    className="btn-primary"
                  >
                    Generate Artwork
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {currentStep === 2 && generatedContent && (
        <div className="space-y-6">
          <Card className="navy-card border rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="text-accent-teal" />
                Generate AI Artwork
              </CardTitle>
              <p className="text-text-secondary">
                Create custom artwork for your selected cards, miniatures, and maps. Images are automatically uploaded to Steam Cloud for perfect Tabletop Simulator integration.
              </p>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="cards" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="cards">Cards ({selectedCards.length})</TabsTrigger>
                  <TabsTrigger value="miniatures">Miniatures ({selectedMiniatures.length})</TabsTrigger>
                  <TabsTrigger value="maps">Maps ({generatedContent.mapIdeas?.length || 0})</TabsTrigger>
                </TabsList>

                <TabsContent value="cards" className="mt-6">
                  <div className="space-y-6">
                    {/* Master Frame Controls */}
                    <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                      <h3 className="font-semibold text-purple-700 mb-3">Card Frame Options</h3>
                      <p className="text-sm text-purple-600 mb-3">
                        Create customizable border frames with text overlays. Pick a color and see the complete card preview with artwork, frame, name, description, and type.
                      </p>
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2">
                            <Label className="text-sm">Frame Color:</Label>
                            <input
                              type="color"
                              value={frameColor}
                              onChange={(e) => setFrameColor(e.target.value)}
                              className="w-10 h-8 border rounded cursor-pointer"
                            />
                          </div>
                          
                          <Button
                            onClick={() => {
                              if (selectedCards.length > 0) {
                                const firstCard = selectedCards[0];
                                const cardIdea = generatedContent.cardIdeas?.find(c => c.name === firstCard);
                                if (cardIdea) {
                                  generateCardFrameMutation.mutate({
                                    cardName: firstCard,
                                    cardDescription: cardIdea.description,
                                    cardType: cardIdea.type,
                                    frameColor: frameColor
                                  });
                                }
                              }
                            }}
                            disabled={generateCardFrameMutation.isPending || selectedCards.length === 0}
                            className="btn-secondary"
                          >
                            {generateCardFrameMutation.isPending ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                Generating...
                              </>
                            ) : (
                              <>
                                <Wand2 className="h-4 w-4 mr-2" />
                                Generate Master Frame
                              </>
                            )}
                          </Button>
                          
                          {Object.values(cardFrames).length > 0 && (
                            <Button
                              onClick={applyMasterFrameToAll}
                              disabled={!masterFrameUrl}
                              className="btn-primary"
                            >
                              Apply Same Frame to All Cards
                            </Button>
                          )}
                        </div>
                        
                        {Object.values(cardFrames).length > 0 && (
                          <div className="flex gap-2">
                            <Label className="text-sm">Master Frame:</Label>
                            <select
                              value={masterFrameUrl}
                              onChange={(e) => setMasterFrameUrl(e.target.value)}
                              className="text-sm border rounded px-2 py-1"
                            >
                              <option value="">Select a frame...</option>
                              {Object.entries(cardFrames).map(([cardName, frameUrl]) => (
                                <option key={cardName} value={frameUrl}>{cardName} Frame</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {generatedContent.componentList?.decks?.map((deck, deckIndex) => (
                      <div key={deckIndex} className="space-y-4">
                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                          <h3 className="font-semibold text-blue-700 mb-2">{deck.deckName}</h3>
                          <p className="text-sm text-gray-600">
                            {deck.cards.reduce((total, card) => total + card.quantity, 0)} total cards across {deck.cards.length} unique types
                          </p>
                        </div>
                        
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {deck.cards.map((deckCard, cardIndex) => {
                            const cardIdea = generatedContent.cardIdeas?.find(c => c.name === deckCard.name);
                            if (!cardIdea || !selectedCards.includes(deckCard.name)) return null;
                            
                            return (
                              <Card key={cardIndex} className="navy-card border">
                                <CardContent className="p-4">
                                  <div className="flex items-center justify-between mb-2">
                                    <h4 className="font-semibold">{deckCard.name}</h4>
                                    <span className="text-xs bg-blue-100 px-2 py-1 rounded">x{deckCard.quantity}</span>
                                  </div>
                                  <p className="text-xs text-gray-600 mb-2">{cardIdea.description}</p>
                                  {cardArtwork[deckCard.name] ? (
                                    <img 
                                      src={cardArtwork[deckCard.name]} 
                                      alt={deckCard.name}
                                      className="w-full aspect-[2/3] object-cover rounded mb-2"
                                    />
                                  ) : (
                                    <div className="w-full aspect-[2/3] bg-navy-light rounded mb-2 flex items-center justify-center">
                                      <ImageIcon className="text-text-secondary" />
                                    </div>
                                  )}
                                  <div className="space-y-2">
                                    <div className="flex gap-2">
                                      <Button
                                        onClick={() => handleGenerateArtwork('card', deckCard.name, cardIdea.description)}
                                        disabled={generateArtworkMutation.isPending}
                                        className="flex-1 btn-secondary text-sm"
                                      >
                                        {generateArtworkMutation.isPending ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : cardArtwork[deckCard.name] ? (
                                          "✓ Generated"
                                        ) : (
                                          "Generate Art"
                                        )}
                                      </Button>
                                      
                                      {cardArtwork[deckCard.name] && (
                                        <Dialog>
                                          <DialogTrigger asChild>
                                            <Button
                                              onClick={() => setEditingImage({
                                                type: 'card',
                                                name: deckCard.name,
                                                currentUrl: cardArtwork[deckCard.name]
                                              })}
                                              className="btn-outline text-sm px-2"
                                            >
                                              <Edit className="h-4 w-4" />
                                            </Button>
                                          </DialogTrigger>
                                          <DialogContent className="max-w-4xl">
                                            <DialogHeader>
                                              <DialogTitle>Edit Artwork: {deckCard.name}</DialogTitle>
                                            </DialogHeader>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                              <div className="space-y-4">
                                                <div className="space-y-2">
                                                  <Label>Click and drag to select crop area</Label>
                                                  <div 
                                                    className="relative aspect-[2/3] bg-navy-light rounded border-2 border-dashed border-gray-300 overflow-hidden cursor-crosshair"
                                                    onMouseDown={handleMouseDown}
                                                    onMouseMove={handleMouseMove}
                                                    onMouseUp={handleMouseUp}
                                                    onMouseLeave={handleMouseUp}
                                                  >
                                                    <img 
                                                      ref={imageRef}
                                                      src={cardArtwork[deckCard.name]} 
                                                      alt={deckCard.name}
                                                      className="w-full h-full object-cover"
                                                      onLoad={handleImageLoad}
                                                    />
                                                    {/* Crop selection overlay - always visible when crop area is defined */}
                                                    {(cropBox.width > 0 || cropBox.height > 0) && (
                                                      <div 
                                                        className="absolute border-2 border-red-500 bg-red-200 bg-opacity-30 pointer-events-none"
                                                        style={{
                                                          left: `${(cropBox.x / imageSize.width) * 100}%`,
                                                          top: `${(cropBox.y / imageSize.height) * 100}%`,
                                                          width: `${(cropBox.width / imageSize.width) * 100}%`,
                                                          height: `${(cropBox.height / imageSize.height) * 100}%`
                                                        }}
                                                      />
                                                    )}
                                                  </div>
                                                </div>
                                                
                                                <div className="space-y-2">
                                                  <div className="flex gap-2">
                                                    <Button 
                                                      onClick={handleCropImage} 
                                                      className="flex-1"
                                                      disabled={cropBox.width === 0 || cropBox.height === 0}
                                                    >
                                                      <Crop className="h-4 w-4 mr-2" />
                                                      Apply Crop
                                                    </Button>
                                                    <Button 
                                                      onClick={() => setCropBox({ x: 0, y: 0, width: 0, height: 0 })}
                                                      variant="outline"
                                                      disabled={cropBox.width === 0 || cropBox.height === 0}
                                                    >
                                                      Clear
                                                    </Button>
                                                  </div>
                                                  <div className="text-sm text-gray-600">
                                                    Selected: {Math.round(cropBox.width)} x {Math.round(cropBox.height)} pixels
                                                  </div>
                                                  <div className="text-xs text-gray-500">
                                                    Click and drag on the image to select crop area
                                                  </div>
                                                </div>
                                                
                                                <div className="space-y-2">
                                                  <Label>Or upload a new image</Label>
                                                  <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={handleFileUpload}
                                                    className="hidden"
                                                  />
                                                  <Button 
                                                    onClick={() => fileInputRef.current?.click()}
                                                    variant="outline"
                                                    className="w-full"
                                                  >
                                                    <Upload className="h-4 w-4 mr-2" />
                                                    Upload New Image
                                                  </Button>
                                                </div>
                                              </div>
                                              
                                              <div className="space-y-4">
                                                <div className="space-y-2">
                                                  <Label>Resize Settings</Label>
                                                  <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                      <Label className="text-sm">Width (px)</Label>
                                                      <Input
                                                        type="number"
                                                        value={resizeSettings.width}
                                                        onChange={(e) => setResizeSettings(prev => ({ ...prev, width: parseInt(e.target.value) || 512 }))}
                                                        min="64"
                                                        max="2048"
                                                      />
                                                    </div>
                                                    <div>
                                                      <Label className="text-sm">Height (px)</Label>
                                                      <Input
                                                        type="number"
                                                        value={resizeSettings.height}
                                                        onChange={(e) => setResizeSettings(prev => ({ ...prev, height: parseInt(e.target.value) || 512 }))}
                                                        min="64"
                                                        max="2048"
                                                      />
                                                    </div>
                                                  </div>
                                                  <Button onClick={handleResizeImage} className="w-full">
                                                    <RotateCw className="h-4 w-4 mr-2" />
                                                    Apply Resize
                                                  </Button>
                                                </div>
                                              </div>
                                            </div>
                                          </DialogContent>
                                        </Dialog>
                                      )}
                                      
                                      <Button
                                        onClick={() => generateCardFrameMutation.mutate({
                                          cardName: deckCard.name,
                                          cardDescription: cardIdea.description,
                                          cardType: cardIdea.type,
                                          frameColor: frameColor
                                        })}
                                        disabled={generateCardFrameMutation.isPending}
                                        className="flex-1 btn-secondary text-sm"
                                      >
                                        {generateCardFrameMutation.isPending ? (
                                          <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : cardFrames[deckCard.name] ? (
                                          "✓ Frame Ready"
                                        ) : (
                                          "Generate Frame"
                                        )}
                                      </Button>
                                    </div>
                                    
                                    {/* Complete card preview with artwork, frame, and description overlay */}
                                    {cardFrames[deckCard.name] && (
                                      <div className="text-xs text-center">
                                        {cardFrames[deckCard.name].startsWith('css-frame:') ? (
                                          <div className="relative">
                                            <div className="relative w-full aspect-[2/3] rounded overflow-hidden">
                                              {/* Background artwork */}
                                              {cardArtwork[deckCard.name] ? (
                                                <img 
                                                  src={cardArtwork[deckCard.name]} 
                                                  alt={deckCard.name}
                                                  className="w-full h-full object-cover"
                                                />
                                              ) : (
                                                <div className="w-full h-full bg-gray-200 flex items-center justify-center text-gray-500">
                                                  Card artwork will appear here
                                                </div>
                                              )}
                                              
                                              {/* Frame overlay */}
                                              <div 
                                                className="absolute inset-0 border-4 rounded pointer-events-none"
                                                style={{ 
                                                  borderColor: JSON.parse(cardFrames[deckCard.name].replace('css-frame:', '')).color
                                                }}
                                              />
                                              
                                              {/* Card name overlay - top */}
                                              <div className="absolute top-1 left-1 right-1 bg-black bg-opacity-75 text-white text-center py-1 px-2 rounded text-xs font-semibold">
                                                {deckCard.name}
                                              </div>
                                              
                                              {/* Description overlay - bottom */}
                                              <div className="absolute bottom-1 left-1 right-1 bg-black bg-opacity-75 text-white text-center py-1 px-2 rounded text-xs leading-tight">
                                                {editableCardDescriptions[deckCard.name] || cardIdea.description}
                                              </div>
                                              
                                              {/* Card type badge - top right */}
                                              <div className="absolute top-1 right-1 bg-blue-600 text-white text-xs px-2 py-1 rounded">
                                                {cardIdea.type}
                                              </div>
                                            </div>
                                            <p className="text-purple-600 mt-1">Complete card preview</p>
                                          </div>
                                        ) : (
                                          <div>
                                            <img 
                                              src={cardFrames[deckCard.name]} 
                                              alt={`${deckCard.name} frame`}
                                              className="w-full aspect-[2/3] object-cover rounded border-2 border-purple-300"
                                            />
                                            <p className="text-purple-600 mt-1">Transparent border overlay ready</p>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    
                                    {/* Editable description */}
                                    {cardArtwork[deckCard.name] && cardFrames[deckCard.name] && !finalizedCards[deckCard.name] && (
                                      <div className="space-y-2">
                                        <Label className="text-sm">Card Description:</Label>
                                        <Textarea
                                          value={editableCardDescriptions[deckCard.name] || cardIdea.description}
                                          onChange={(e) => setEditableCardDescriptions(prev => ({
                                            ...prev,
                                            [deckCard.name]: e.target.value
                                          }))}
                                          placeholder="Edit card description..."
                                          className="text-sm h-20 resize-none"
                                        />
                                      </div>
                                    )}
                                    
                                    {/* Finalize button */}
                                    {cardArtwork[deckCard.name] && cardFrames[deckCard.name] && (
                                      <Button
                                        onClick={() => finalizeCardMutation.mutate({
                                          cardName: deckCard.name,
                                          cardArtwork: cardArtwork[deckCard.name],
                                          cardFrame: cardFrames[deckCard.name],
                                          cardDescription: editableCardDescriptions[deckCard.name] || cardIdea.description,
                                          cardType: cardIdea.type
                                        })}
                                        disabled={finalizeCardMutation.isPending || finalizedCards[deckCard.name]}
                                        className={`w-full text-sm ${
                                          finalizedCards[deckCard.name] 
                                            ? 'btn-success' 
                                            : 'btn-primary'
                                        }`}
                                      >
                                        {finalizeCardMutation.isPending ? (
                                          <>
                                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                            Finalizing...
                                          </>
                                        ) : finalizedCards[deckCard.name] ? (
                                          <>
                                            <Check className="h-4 w-4 mr-2" />
                                            Finalized & Saved
                                          </>
                                        ) : (
                                          <>
                                            <Upload className="h-4 w-4 mr-2" />
                                            Finalize Card
                                          </>
                                        )}
                                      </Button>
                                    )}
                                  </div>
                              
                                    {/* Edit artwork dialog */}
                              
                                    {cardArtwork[deckCard.name] && (
                                      <Dialog>
                                        <DialogTrigger asChild>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setEditingImage({
                                              type: 'card',
                                              name: deckCard.name,
                                              currentUrl: cardArtwork[deckCard.name]
                                            })}
                                          >
                                            <Edit className="h-4 w-4" />
                                          </Button>
                                        </DialogTrigger>
                                        <DialogContent className="max-w-4xl">
                                          <DialogHeader>
                                            <DialogTitle>Edit Artwork: {deckCard.name}</DialogTitle>
                                          </DialogHeader>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                      <div className="space-y-4">
                                        <div className="space-y-2">
                                          <Label>Click and drag to select crop area</Label>
                                          <div 
                                            className="relative aspect-[2/3] bg-navy-light rounded border-2 border-dashed border-gray-300 overflow-hidden cursor-crosshair"
                                            onMouseDown={handleMouseDown}
                                            onMouseMove={handleMouseMove}
                                            onMouseUp={handleMouseUp}
                                            onMouseLeave={handleMouseUp}
                                          >
                                            <img 
                                              ref={imageRef}
                                              src={cardArtwork[deckCard.name]} 
                                              alt={deckCard.name}
                                              className="w-full h-full object-cover"
                                              onLoad={handleImageLoad}
                                              draggable={false}
                                            />
                                            {/* Crop selection overlay */}
                                            {imageRef.current && cropBox.width > 0 && cropBox.height > 0 && (
                                              <div
                                                className="absolute border-2 border-blue-500 bg-blue-500 bg-opacity-20 pointer-events-none"
                                                style={{
                                                  left: `${(cropBox.x / imageSize.width) * 100}%`,
                                                  top: `${(cropBox.y / imageSize.height) * 100}%`,
                                                  width: `${(cropBox.width / imageSize.width) * 100}%`,
                                                  height: `${(cropBox.height / imageSize.height) * 100}%`
                                                }}
                                              />
                                            )}
                                          </div>
                                        </div>
                                        
                                        <div className="space-y-2">
                                          <Label>Upload New Image</Label>
                                          <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileUpload}
                                            className="hidden"
                                          />
                                          <Button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full"
                                            variant="outline"
                                          >
                                            <Upload className="h-4 w-4 mr-2" />
                                            Upload Custom Image
                                          </Button>
                                        </div>
                                      </div>
                                      
                                      <div className="space-y-6">
                                        <div className="space-y-3">
                                          <Label className="text-lg font-semibold">Crop Selection</Label>
                                          <div className="text-sm text-gray-600 space-y-1">
                                            <p>Selected area: {Math.round(cropBox.width)} × {Math.round(cropBox.height)} pixels</p>
                                            <p>Position: ({Math.round(cropBox.x)}, {Math.round(cropBox.y)})</p>
                                          </div>
                                          <Button 
                                            onClick={handleCropImage} 
                                            className="w-full"
                                            disabled={!cropBox.width || !cropBox.height}
                                          >
                                            <Crop className="h-4 w-4 mr-2" />
                                            Apply Crop
                                          </Button>
                                        </div>
                                        
                                        {/* Resize Controls */}
                                        <div className="space-y-3">
                                          <Label className="text-lg font-semibold">Resize Settings</Label>
                                          <div className="grid grid-cols-2 gap-3">
                                            <div>
                                              <Label className="text-sm">Width (px)</Label>
                                              <Input
                                                type="number"
                                                value={resizeSettings.width}
                                                onChange={(e) => setResizeSettings(prev => ({ ...prev, width: parseInt(e.target.value) || 512 }))}
                                                min="64"
                                                max="2048"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-sm">Height (px)</Label>
                                              <Input
                                                type="number"
                                                value={resizeSettings.height}
                                                onChange={(e) => setResizeSettings(prev => ({ ...prev, height: parseInt(e.target.value) || 512 }))}
                                                min="64"
                                                max="2048"
                                              />
                                            </div>
                                          </div>
                                          <Button onClick={handleResizeImage} className="w-full">
                                            <RotateCw className="h-4 w-4 mr-2" />
                                            Apply Resize
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>
                              )}
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="miniatures" className="mt-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {selectedMiniatures.map(miniatureName => {
                      const miniature = (generatedContent.miniatureIdeas || []).find(m => m.name === miniatureName);
                      if (!miniature) return null;
                      
                      return (
                        <Card key={miniatureName} className="navy-card border">
                          <CardContent className="p-4">
                            <h4 className="font-semibold mb-2">{miniature.name}</h4>
                            {miniatureArtwork[miniatureName] ? (
                              <img 
                                src={miniatureArtwork[miniatureName]} 
                                alt={miniature.name}
                                className="w-full aspect-square object-cover rounded mb-2"
                              />
                            ) : (
                              <div className="w-full aspect-square bg-navy-light rounded mb-2 flex items-center justify-center">
                                <Crown className="text-text-secondary" />
                              </div>
                            )}
                            <div className="flex gap-2">
                              <Button
                                onClick={() => handleGenerateArtwork('miniature', miniature.name, miniature.description)}
                                disabled={generateArtworkMutation.isPending}
                                className="flex-1 btn-secondary text-sm"
                              >
                                {generateArtworkMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : miniatureArtwork[miniatureName] ? (
                                  "✓ Generated"
                                ) : (
                                  "Generate Art"
                                )}
                              </Button>
                              
                              {miniatureArtwork[miniatureName] && (
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setEditingImage({
                                        type: 'miniature',
                                        name: miniatureName,
                                        currentUrl: miniatureArtwork[miniatureName]
                                      })}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent className="max-w-4xl">
                                    <DialogHeader>
                                      <DialogTitle>Edit Artwork: {miniature.name}</DialogTitle>
                                    </DialogHeader>
                                    
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                      <div className="space-y-4">
                                        <div className="space-y-2">
                                          <Label>Click and drag to select crop area</Label>
                                          <div 
                                            className="relative aspect-square bg-navy-light rounded border-2 border-dashed border-gray-300 overflow-hidden cursor-crosshair"
                                            onMouseDown={handleMouseDown}
                                            onMouseMove={handleMouseMove}
                                            onMouseUp={handleMouseUp}
                                            onMouseLeave={handleMouseUp}
                                          >
                                            <img 
                                              ref={imageRef}
                                              src={miniatureArtwork[miniatureName]} 
                                              alt={miniature.name}
                                              className="w-full h-full object-cover"
                                              onLoad={handleImageLoad}
                                              draggable={false}
                                            />
                                            {/* Crop selection overlay */}
                                            {imageRef.current && cropBox.width > 0 && cropBox.height > 0 && (
                                              <div
                                                className="absolute border-2 border-blue-500 bg-blue-500 bg-opacity-20 pointer-events-none"
                                                style={{
                                                  left: `${(cropBox.x / imageSize.width) * 100}%`,
                                                  top: `${(cropBox.y / imageSize.height) * 100}%`,
                                                  width: `${(cropBox.width / imageSize.width) * 100}%`,
                                                  height: `${(cropBox.height / imageSize.height) * 100}%`
                                                }}
                                              />
                                            )}
                                          </div>
                                        </div>
                                        
                                        <div className="space-y-2">
                                          <Label>Upload New Image</Label>
                                          <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileUpload}
                                            className="hidden"
                                          />
                                          <Button
                                            onClick={() => fileInputRef.current?.click()}
                                            className="w-full"
                                            variant="outline"
                                          >
                                            <Upload className="h-4 w-4 mr-2" />
                                            Upload Custom Image
                                          </Button>
                                        </div>
                                      </div>
                                      
                                      <div className="space-y-6">
                                        <div className="space-y-3">
                                          <Label className="text-lg font-semibold">Crop Selection</Label>
                                          <div className="text-sm text-gray-600 space-y-1">
                                            <p>Selected area: {Math.round(cropBox.width)} × {Math.round(cropBox.height)} pixels</p>
                                            <p>Position: ({Math.round(cropBox.x)}, {Math.round(cropBox.y)})</p>
                                          </div>
                                          <Button 
                                            onClick={handleCropImage} 
                                            className="w-full"
                                            disabled={!cropBox.width || !cropBox.height}
                                          >
                                            <Crop className="h-4 w-4 mr-2" />
                                            Apply Crop
                                          </Button>
                                        </div>
                                        
                                        <div className="space-y-3">
                                          <Label className="text-lg font-semibold">Resize Settings</Label>
                                          <div className="grid grid-cols-2 gap-3">
                                            <div>
                                              <Label className="text-sm">Width (px)</Label>
                                              <Input
                                                type="number"
                                                value={resizeSettings.width}
                                                onChange={(e) => setResizeSettings(prev => ({ ...prev, width: parseInt(e.target.value) || 512 }))}
                                                min="64"
                                                max="2048"
                                              />
                                            </div>
                                            <div>
                                              <Label className="text-sm">Height (px)</Label>
                                              <Input
                                                type="number"
                                                value={resizeSettings.height}
                                                onChange={(e) => setResizeSettings(prev => ({ ...prev, height: parseInt(e.target.value) || 512 }))}
                                                min="64"
                                                max="2048"
                                              />
                                            </div>
                                          </div>
                                          <Button onClick={handleResizeImage} className="w-full">
                                            <RotateCw className="h-4 w-4 mr-2" />
                                            Apply Resize
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>
                              )}
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </TabsContent>

                <TabsContent value="maps" className="mt-6">
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(generatedContent.mapIdeas || []).map((map, index) => (
                      <Card key={index} className="navy-card border">
                        <CardContent className="p-4">
                          <h4 className="font-semibold mb-2">{map.name}</h4>
                          {mapArtwork[map.name] ? (
                            <img 
                              src={mapArtwork[map.name]} 
                              alt={map.name}
                              className="w-full aspect-square object-cover rounded mb-2"
                            />
                          ) : (
                            <div className="w-full aspect-square bg-navy-light rounded mb-2 flex items-center justify-center">
                              <Map className="text-text-secondary" />
                            </div>
                          )}
                          <div className="flex gap-2">
                            <Button
                              onClick={() => handleGenerateArtwork('map', map.name, map.description)}
                              disabled={generateArtworkMutation.isPending}
                              className="flex-1 btn-secondary text-sm"
                            >
                              {generateArtworkMutation.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : mapArtwork[map.name] ? (
                                "✓ Generated"
                              ) : (
                                "Generate Art"
                              )}
                            </Button>
                            
                            {mapArtwork[map.name] && (
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setEditingImage({
                                      type: 'map',
                                      name: map.name,
                                      currentUrl: mapArtwork[map.name]
                                    })}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-4xl">
                                  <DialogHeader>
                                    <DialogTitle>Edit Artwork: {map.name}</DialogTitle>
                                  </DialogHeader>
                                  
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-4">
                                      <div className="space-y-2">
                                        <Label>Click and drag to select crop area</Label>
                                        <div 
                                          className="relative aspect-square bg-navy-light rounded border-2 border-dashed border-gray-300 overflow-hidden cursor-crosshair"
                                          onMouseDown={handleMouseDown}
                                          onMouseMove={handleMouseMove}
                                          onMouseUp={handleMouseUp}
                                          onMouseLeave={handleMouseUp}
                                        >
                                          <img 
                                            ref={imageRef}
                                            src={mapArtwork[map.name]} 
                                            alt={map.name}
                                            className="w-full h-full object-cover"
                                            onLoad={handleImageLoad}
                                            draggable={false}
                                          />
                                          {/* Crop selection overlay */}
                                          {imageRef.current && cropBox.width > 0 && cropBox.height > 0 && (
                                            <div
                                              className="absolute border-2 border-blue-500 bg-blue-500 bg-opacity-20 pointer-events-none"
                                              style={{
                                                left: `${(cropBox.x / imageSize.width) * 100}%`,
                                                top: `${(cropBox.y / imageSize.height) * 100}%`,
                                                width: `${(cropBox.width / imageSize.width) * 100}%`,
                                                height: `${(cropBox.height / imageSize.height) * 100}%`
                                              }}
                                            />
                                          )}
                                        </div>
                                      </div>
                                      
                                      <div className="space-y-2">
                                        <Label>Upload New Image</Label>
                                        <input
                                          ref={fileInputRef}
                                          type="file"
                                          accept="image/*"
                                          onChange={handleFileUpload}
                                          className="hidden"
                                        />
                                        <Button
                                          onClick={() => fileInputRef.current?.click()}
                                          className="w-full"
                                          variant="outline"
                                        >
                                          <Upload className="h-4 w-4 mr-2" />
                                          Upload Custom Image
                                        </Button>
                                      </div>
                                    </div>
                                    
                                    <div className="space-y-6">
                                      <div className="space-y-3">
                                        <Label className="text-lg font-semibold">Crop Selection</Label>
                                        <div className="text-sm text-gray-600 space-y-1">
                                          <p>Selected area: {Math.round(cropBox.width)} × {Math.round(cropBox.height)} pixels</p>
                                          <p>Position: ({Math.round(cropBox.x)}, {Math.round(cropBox.y)})</p>
                                        </div>
                                        <Button 
                                          onClick={handleCropImage} 
                                          className="w-full"
                                          disabled={!cropBox.width || !cropBox.height}
                                        >
                                          <Crop className="h-4 w-4 mr-2" />
                                          Apply Crop
                                        </Button>
                                      </div>
                                      
                                      <div className="space-y-3">
                                        <Label className="text-lg font-semibold">Resize Settings</Label>
                                        <div className="grid grid-cols-2 gap-3">
                                          <div>
                                            <Label className="text-sm">Width (px)</Label>
                                            <Input
                                              type="number"
                                              value={resizeSettings.width}
                                              onChange={(e) => setResizeSettings(prev => ({ ...prev, width: parseInt(e.target.value) || 512 }))}
                                              min="64"
                                              max="2048"
                                            />
                                          </div>
                                          <div>
                                            <Label className="text-sm">Height (px)</Label>
                                            <Input
                                              type="number"
                                              value={resizeSettings.height}
                                              onChange={(e) => setResizeSettings(prev => ({ ...prev, height: parseInt(e.target.value) || 512 }))}
                                              min="64"
                                              max="2048"
                                            />
                                          </div>
                                        </div>
                                        <Button onClick={handleResizeImage} className="w-full">
                                          <RotateCw className="h-4 w-4 mr-2" />
                                          Apply Resize
                                        </Button>
                                      </div>
                                    </div>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>

              <div className="flex justify-between mt-6">
                <Button 
                  onClick={() => setCurrentStep(1)}
                  variant="outline"
                  className="btn-outline"
                >
                  Back to Content
                </Button>
                <div className="flex gap-3">
                  <Button 
                    onClick={saveProgress}
                    variant="outline"
                    disabled={saveProjectMutation.isPending}
                    className="btn-outline"
                  >
                    {saveProjectMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save Progress
                  </Button>
                  <Button 
                    onClick={() => {
                      // Show a helpful message about individual generation
                      toast({
                        title: "Artwork Generation Tip",
                        description: "For best results, generate artwork individually using the 'Generate Art' buttons on each item.",
                      });
                    }}
                    variant="outline"
                    className="btn-outline"
                  >
                    💡 Generation Tips
                  </Button>
                  <Button 
                    onClick={() => setCurrentStep(3)}
                    className="btn-primary"
                  >
                    Continue to 3D Models
                    <Crown className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {currentStep === 3 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="text-accent-teal" />
              Generate 3D Miniatures
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-navy-light rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3">3D Miniature Generation</h3>
              <p className="text-text-secondary mb-4">
                Transform your 2D miniature artwork into 3D models for enhanced Tabletop Simulator gameplay. Maps will remain as 2D table-sized boards optimized for strategic gameplay.
              </p>
              
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-4">
                  <h4 className="font-medium">Selected Miniatures ({selectedMiniatures.length})</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedMiniatures.map(miniatureName => (
                      <div key={miniatureName} className="flex items-center justify-between bg-navy rounded p-3">
                        <div className="flex items-center gap-3">
                          {miniatureArtwork[miniatureName] && (
                            <img 
                              src={miniatureArtwork[miniatureName]} 
                              alt={miniatureName}
                              className="w-12 h-12 object-cover rounded"
                            />
                          )}
                          <span className="text-sm">{miniatureName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {miniature3DModels[miniatureName] ? (
                            <span className="text-green-400 text-xs">✓ 3D Model Ready</span>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => generateIndividual3DModel(miniatureName)}
                              disabled={!miniatureArtwork[miniatureName] || generateIndividual3DMutation.isPending}
                              className="btn-primary-sm text-xs h-6 px-2"
                            >
                              {generateIndividual3DMutation.isPending ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                "Generate 3D"
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                    {selectedMiniatures.length === 0 && (
                      <p className="text-text-secondary text-sm">No miniatures selected for 3D generation</p>
                    )}
                  </div>
                </div>
                
                <div className="space-y-4">
                  <h4 className="font-medium">Table-Sized Maps ({selectedMaps.length})</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedMaps.map(mapName => (
                      <div key={mapName} className="flex items-center justify-between bg-navy rounded p-3">
                        <div className="flex items-center gap-3">
                          {mapArtwork[mapName] && (
                            <img 
                              src={mapArtwork[mapName]} 
                              alt={mapName}
                              className="w-12 h-12 object-cover rounded"
                            />
                          )}
                          <span className="text-sm">{mapName}</span>
                        </div>
                        <div className="text-xs">
                          <span className="text-blue-400">✓ 2D Battle Map</span>
                        </div>
                      </div>
                    ))}
                    {selectedMaps.length === 0 && (
                      <p className="text-text-secondary text-sm">No maps selected for your game</p>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="bg-navy rounded-lg p-4 mb-4">
                <h4 className="font-medium mb-2">3D Miniature Benefits:</h4>
                <ul className="text-sm text-text-secondary space-y-1">
                  <li>• Enhanced visual gameplay with dimensional miniatures</li>
                  <li>• Automatic physics and collision detection</li>
                  <li>• Professional appearance in Tabletop Simulator</li>
                  <li>• Maps remain as 2D table-sized boards for strategic gameplay</li>
                </ul>
              </div>
              
              <div className="space-y-3">
                <Button
                  onClick={start3DModelGeneration}
                  disabled={generating3DModels || generate3DModelsMutation.isPending || restoringGeneration || selectedMiniatures.length === 0}
                  className="btn-primary w-full"
                >
                  {restoringGeneration ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Restoring Generation...
                    </>
                  ) : generating3DModels || generate3DModelsMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating 3D Miniatures... (This may take 5-15 minutes)
                    </>
                  ) : (
                    <>
                      <Crown className="mr-2 h-4 w-4" />
                      Generate 3D Miniatures
                    </>
                  )}
                </Button>
                
                {/* Force Check Completed Models Button */}
                <Button
                  onClick={() => {
                    // Force check for completed models
                    console.log('Force checking for completed 3D models');
                    console.log('Current state before check:');
                    console.log('- miniature3DModels keys:', Object.keys(miniature3DModels));
                    console.log('- map3DModels keys:', Object.keys(map3DModels));
                    console.log('- selectedMiniatures:', selectedMiniatures);
                    console.log('- selectedMaps:', selectedMaps);
                    
                    if (currentProjectId) {
                      fetch(`/api/ai/3d-generation-status/${currentProjectId}`)
                        .then(res => res.json())
                        .then(data => {
                          console.log('Force check result:', data);
                          console.log('- Server miniature3DModels keys:', data.miniature3DModels ? Object.keys(data.miniature3DModels) : 'none');
                          console.log('- Server map3DModels keys:', data.map3DModels ? Object.keys(data.map3DModels) : 'none');
                          console.log('- Server miniature3DModels data:', data.miniature3DModels);
                          console.log('- Server map3DModels data:', data.map3DModels);
                          
                          if (data.completed && (data.miniature3DModels || data.map3DModels)) {
                            setMiniature3DModels(data.miniature3DModels || {});
                            setMap3DModels(data.map3DModels || {});
                            setGenerating3DModels(false);
                            setModelGenerationProgress(100);
                            
                            // Clear localStorage
                            localStorage.removeItem(`3d-generation-${currentProjectId}`);
                            localStorage.removeItem(`3d-generation-start-${currentProjectId}`);
                            localStorage.removeItem(`3d-generation-progress-${currentProjectId}`);
                            
                            const totalModels = Object.keys(data.miniature3DModels || {}).length + Object.keys(data.map3DModels || {}).length;
                            
                            toast({
                              title: "🎉 3D Models Found!",
                              description: `Found ${totalModels} completed 3D models. Scroll down to view them.`,
                              duration: 6000,
                            });
                            
                            // Scroll to models
                            setTimeout(() => {
                              const modelsSection = document.querySelector('[data-3d-models-section]');
                              if (modelsSection) {
                                modelsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                              }
                            }, 1000);
                          } else {
                            toast({
                              title: "No Completed Models",
                              description: "3D models are still being generated or haven't been started yet.",
                            });
                          }
                        })
                        .catch(err => {
                          console.error('Error checking models:', err);
                          toast({
                            title: "Check Failed",
                            description: "Unable to check model status. Please try again.",
                            variant: "destructive",
                          });
                        });
                    }
                  }}
                  variant="outline"
                  className="w-full text-sm"
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Check for Completed Models
                </Button>
                
                {/* Clear All 3D Models Button */}
                {(Object.keys(miniature3DModels).length > 0 || Object.keys(map3DModels).length > 0) && (
                  <Button
                    onClick={async () => {
                      if (!currentProjectId) return;
                      
                      try {
                        const response = await fetch(`/api/ai/clear-3d-models/${currentProjectId}`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' }
                        });
                        
                        if (response.ok) {
                          // Force clear all 3D model state
                          setMiniature3DModels({});
                          setMap3DModels({});
                          setGenerating3DModels(false);
                          setModelGenerationProgress(0);
                          setModelGenerationStartTime(null);
                          
                          // Clear localStorage progress data
                          if (currentProjectId) {
                            localStorage.removeItem(`3d-generation-progress-${currentProjectId}`);
                            localStorage.removeItem(`3d-generation-start-${currentProjectId}`);
                          }
                          
                          // Force project save to clear any cached data
                          if (currentProjectId) {
                            await apiRequest(`/api/projects/${currentProjectId}`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                data: {
                                  ...concept,
                                  ...generatedContent,
                                  selectedCards,
                                  selectedMiniatures,
                                  selectedMaps,
                                  cardArtwork,
                                  miniatureArtwork,
                                  mapArtwork,
                                  cardFrames,
                                  miniature3DModels: {},
                                  map3DModels: {},
                                  currentStep,
                                  editableStory,
                                  generatedScript,
                                  editableScript,
                                  editableCardDescriptions
                                }
                              })
                            });
                          }
                          
                          toast({
                            title: "Models Cleared",
                            description: "All 3D models have been removed from the project.",
                          });
                        } else {
                          throw new Error('Failed to clear models');
                        }
                      } catch (error) {
                        console.error('Clear error:', error);
                        toast({
                          title: "Clear Failed",
                          description: "Unable to clear 3D models. Please try again.",
                          variant: "destructive",
                        });
                      }
                    }}
                    variant="outline"
                    className="w-full text-sm bg-red-900/20 border-red-500/20 hover:bg-red-900/30 text-red-300"
                  >
                    <X className="mr-2 h-4 w-4" />
                    Clear All 3D Models
                  </Button>
                )}
              </div>
                
                {(generating3DModels || generate3DModelsMutation.isPending) && (
                  <div className="bg-amber-900/20 border border-amber-500/20 rounded-lg p-4">
                    <h4 className="text-amber-400 font-medium mb-2">3D Model Generation in Progress</h4>
                    <p className="text-amber-300/80 text-sm mb-3">
                      3D model generation typically takes 5-15 minutes per model. Please be patient or you can skip this step to continue.
                    </p>
                    
                    {/* Progress Bar */}
                    <div className="mb-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm text-amber-300">Progress: {Math.round(modelGenerationProgress)}%</span>
                        <span className="text-sm text-amber-300">
                          {(() => {
                            // Use modelGenerationStartTime or fallback to localStorage
                            let startTime = modelGenerationStartTime;
                            if (!startTime && currentProjectId) {
                              const storedStartTime = localStorage.getItem(`3d-generation-start-${currentProjectId}`);
                              startTime = storedStartTime ? parseInt(storedStartTime) : null;
                            }
                            
                            if (startTime) {
                              const elapsed = Date.now() - startTime;
                              return `${Math.floor(elapsed / 60000)}m ${Math.floor((elapsed % 60000) / 1000)}s`;
                            }
                            return '0s';
                          })()}
                        </span>
                      </div>
                      <Progress value={modelGenerationProgress} className="w-full" />
                      <div className="text-xs text-amber-300/60 mt-1">
                        Estimated time: 5-15 minutes total
                      </div>
                    </div>
                    
                    <Button
                      onClick={async () => {
                        // Force cancel all 3D generation
                        setGenerating3DModels(false);
                        setModelGenerationProgress(0);
                        setModelGenerationStartTime(null);
                        generate3DModelsMutation.reset();
                        
                        // Clear localStorage completely to prevent restoration and mark as cancelled
                        if (currentProjectId) {
                          localStorage.removeItem(`3d-generation-progress-${currentProjectId}`);
                          localStorage.removeItem(`3d-generation-start-${currentProjectId}`);
                          localStorage.removeItem(`3d-generation-${currentProjectId}`);
                          localStorage.setItem(`3d-generation-cancelled-${currentProjectId}`, 'true');
                        }
                        
                        // Also update the project to clear generation state
                        if (currentProjectId) {
                          try {
                            await apiRequest(`/api/projects/${currentProjectId}`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                data: {
                                  ...concept,
                                  ...generatedContent,
                                  selectedCards,
                                  selectedMiniatures,
                                  selectedMaps,
                                  cardArtwork,
                                  miniatureArtwork,
                                  mapArtwork,
                                  cardFrames,
                                  miniature3DModels,
                                  map3DModels,
                                  currentStep,
                                  editableStory,
                                  generatedScript,
                                  editableScript,
                                  editableCardDescriptions,
                                  generating3DModels: false,
                                  modelGenerationProgress: 0,
                                  modelGenerationStartTime: null
                                }
                              })
                            });
                          } catch (error) {
                            console.error('Error saving cancel state:', error);
                          }
                        }
                        
                        toast({
                          title: "Generation Cancelled",
                          description: "3D model generation was cancelled and will not resume when returning to the project.",
                        });
                      }}
                      variant="outline"
                      size="sm"
                      className="btn-outline"
                    >
                      Cancel Generation
                    </Button>
                  </div>
                )}
              </div>
              
              {(Object.keys(miniature3DModels).length > 0 || Object.keys(map3DModels).length > 0) && (
                <div className="bg-green-900/20 border border-green-500/20 rounded-lg p-6" data-3d-models-section>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-green-400 font-bold text-lg mb-1">3D Models Successfully Generated!</h4>
                      <p className="text-green-300/80 text-sm">
                        Created {Object.keys(miniature3DModels).length} miniature models and {Object.keys(map3DModels).length} map models ready for TTS
                      </p>
                    </div>
                    <div className="flex items-center text-green-400">
                      <Crown className="h-6 w-6 mr-2" />
                      <span className="text-sm font-medium">Premium 3D Content</span>
                    </div>
                  </div>
                  
                  {/* 3D Model Gallery */}
                  <div className="space-y-6">
                    {Object.keys(miniature3DModels).length > 0 && (
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <h5 className="text-green-400 font-medium">Miniature 3D Models</h5>
                          <span className="bg-green-500/20 text-green-300 px-2 py-1 rounded-full text-xs">
                            {Object.keys(miniature3DModels).length} Models
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {Object.entries(miniature3DModels).map(([name, url]) => (
                            <div key={name} className="bg-navy rounded-lg border border-green-500/30 overflow-hidden hover:border-green-400/50 transition-colors">
                              {/* Enhanced Model Preview */}
                              <div 
                                className="aspect-square bg-gradient-to-br from-green-900/20 to-green-800/20 flex items-center justify-center relative group cursor-pointer"
                                onClick={() => setSelectedModel({ name, url })}
                              >
                                {miniatureArtwork[name] ? (
                                  <img 
                                    src={miniatureArtwork[name]} 
                                    alt={name}
                                    className="w-full h-full object-cover opacity-90 group-hover:opacity-75 transition-opacity"
                                  />
                                ) : (
                                  <div className="w-16 h-16 bg-green-500/20 rounded-lg flex items-center justify-center">
                                    <Crown className="w-8 h-8 text-green-400" />
                                  </div>
                                )}
                                
                                {/* 3D Model Indicator */}
                                <div className="absolute top-2 right-2">
                                  <div className="bg-green-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                    <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                                    3D
                                  </div>
                                </div>
                                
                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <div className="text-center text-white">
                                    <Crown className="w-8 h-8 mx-auto mb-2" />
                                    <div className="text-sm font-medium">Download GLB File</div>
                                    <div className="text-xs opacity-75">Click to access model</div>
                                  </div>
                                </div>
                                
                                <div className="absolute bottom-2 left-2 right-2 bg-black/80 backdrop-blur-sm rounded p-2">
                                  <div className="text-white text-xs font-medium truncate">{name}</div>
                                  <div className="text-green-300 text-xs">3D Model Ready</div>
                                </div>
                              </div>
                              
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {Object.keys(map3DModels).length > 0 && (
                      <div>
                        <div className="flex items-center gap-2 mb-3">
                          <h5 className="text-green-400 font-medium">Map 3D Models</h5>
                          <span className="bg-green-500/20 text-green-300 px-2 py-1 rounded-full text-xs">
                            {Object.keys(map3DModels).length} Models
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {Object.entries(map3DModels).map(([name, url]) => (
                            <div key={name} className="bg-navy rounded-lg border border-green-500/30 overflow-hidden hover:border-green-400/50 transition-colors">
                              {/* Enhanced Model Preview */}
                              <div 
                                className="aspect-video bg-gradient-to-br from-green-900/20 to-green-800/20 flex items-center justify-center relative group cursor-pointer"
                                onClick={() => setSelectedModel({ name, url })}
                              >
                                {mapArtwork[name] ? (
                                  <img 
                                    src={mapArtwork[name]} 
                                    alt={name}
                                    className="w-full h-full object-cover opacity-90 group-hover:opacity-75 transition-opacity"
                                  />
                                ) : (
                                  <div className="w-16 h-16 bg-green-500/20 rounded-lg flex items-center justify-center">
                                    <Crown className="w-8 h-8 text-green-400" />
                                  </div>
                                )}
                                
                                {/* 3D Model Indicator */}
                                <div className="absolute top-2 right-2">
                                  <div className="bg-green-500 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                    <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                                    3D
                                  </div>
                                </div>
                                
                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <div className="text-center text-white">
                                    <Crown className="w-8 h-8 mx-auto mb-2" />
                                    <div className="text-sm font-medium">Download GLB File</div>
                                    <div className="text-xs opacity-75">Click to access model</div>
                                  </div>
                                </div>
                                
                                <div className="absolute bottom-2 left-2 right-2 bg-black/80 backdrop-blur-sm rounded p-2">
                                  <div className="text-white text-xs font-medium truncate">{name}</div>
                                  <div className="text-green-300 text-xs">3D Terrain Ready</div>
                                </div>
                              </div>
                              

                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  {/* Usage Instructions */}
                  <div className="mt-6 bg-green-900/10 border border-green-500/20 rounded-lg p-4">
                    <h6 className="text-green-400 font-medium mb-2">How to Use Your 3D Models:</h6>
                    <ul className="text-green-300/80 text-sm space-y-1">
                      <li>• Click any model preview to download the GLB file</li>
                      <li>• Copy URLs for direct use in Tabletop Simulator</li>
                      <li>• Models are in GLB format for optimal TTS compatibility</li>
                      <li>• 3D models will be included in your TTS export package</li>
                    </ul>
                  </div>
                </div>
              )}
            </CardContent>
        </Card>
      )}
            
      {currentStep === 4 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code className="text-accent-teal" />
              Generate TTS Scripts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-navy-light rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3">Automated Script Generation</h3>
              <p className="text-text-secondary mb-4">
                Generate comprehensive Tabletop Simulator Lua scripts that automate the game mechanics described in your rules.
              </p>
              
              <div className="space-y-4">
                {!generatedScript && !editableScript && (
                  <div className="bg-navy rounded-lg p-4">
                    <h4 className="font-medium mb-2">Script Features:</h4>
                    <ul className="text-sm text-text-secondary space-y-1">
                      <li>• Game setup and component spawning</li>
                      <li>• Turn management and player actions</li>
                      <li>• Card mechanics and deck management</li>
                      <li>• Miniature movement and combat</li>
                      <li>• Victory condition checking</li>
                      <li>• UI elements for game state tracking</li>
                    </ul>
                  </div>
                )}
                
                <Button
                  onClick={() => generateScriptMutation.mutate()}
                  disabled={generateScriptMutation.isPending}
                  className="btn-primary w-full"
                >
                  {generateScriptMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating TTS Scripts...
                    </>
                  ) : (
                    <>
                      <Code className="mr-2 h-4 w-4" />
                      Generate TTS Scripts
                    </>
                  )}
                </Button>
                
                {/* Script display area */}
                <div className="bg-navy rounded-lg p-4 border border-gray-600">
                  <h4 className="font-medium mb-3">Generated TTS Script</h4>
                  <Textarea
                    value={editableScript || generatedScript || ""}
                    onChange={(e) => setEditableScript(e.target.value)}
                    className="min-h-96 font-mono text-sm bg-black/50 text-green-400 border-gray-600"
                    placeholder="Generated TTS script will appear here..."
                  />
                  
                  {(editableScript || generatedScript) && (
                    <div className="flex gap-2 mt-3">
                      <Button
                        onClick={() => {
                          const script = editableScript || generatedScript || "";
                          navigator.clipboard.writeText(script);
                          toast({
                            title: "Script Copied!",
                            description: "TTS script copied to clipboard. Paste it into Tabletop Simulator.",
                          });
                        }}
                        variant="outline"
                        size="sm"
                        className="btn-outline"
                      >
                        <Copy className="h-4 w-4 mr-2" />
                        Copy Script
                      </Button>
                      
                      <Button
                        onClick={saveProgress}
                        variant="outline"
                        size="sm"
                        disabled={saveProjectMutation.isPending}
                        className="btn-outline"
                      >
                        {saveProjectMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            <div className="flex justify-between">
              <Button 
                onClick={() => setCurrentStep(3)}
                variant="outline"
                className="btn-outline"
              >
                Back to 3D Models
              </Button>
              <div className="flex gap-3">
                <Button 
                  onClick={saveProgress}
                  variant="outline"
                  disabled={saveProjectMutation.isPending}
                  className="btn-outline"
                >
                  {saveProjectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save Progress
                </Button>
                <Button 
                  onClick={() => setCurrentStep(5)}
                  className="btn-primary"
                >
                  Continue to Export
                  <Crown className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      
      {currentStep === 5 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="text-accent-teal" />
              Export & Share
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-navy-light rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3">Export Complete Game</h3>
              <p className="text-text-secondary mb-4">
                Download a complete TTS save file with all your generated content ready for Tabletop Simulator.
              </p>
              
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-3">
                  <h4 className="font-medium">Package Contents:</h4>
                  <ul className="text-sm text-text-secondary space-y-1">
                    <li>• Complete TTS save file (.json)</li>
                    <li>• All card artwork and layouts</li>
                    <li>• Miniature 3D models (if generated)</li>
                    <li>• Map assets and components</li>
                    <li>• Automated Lua scripts</li>
                    <li>• Setup instructions</li>
                  </ul>
                </div>
                
                <div className="space-y-3">
                  <h4 className="font-medium">Asset Summary:</h4>
                  <div className="bg-navy rounded p-3 text-sm">
                    <div className="flex justify-between">
                      <span>Cards:</span>
                      <span className="text-accent-teal">{selectedCards.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Miniatures:</span>
                      <span className="text-accent-teal">{selectedMiniatures.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Maps:</span>
                      <span className="text-accent-teal">{selectedMaps.length}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>3D Models:</span>
                      <span className="text-accent-teal">
                        {Object.keys(miniature3DModels).length + Object.keys(map3DModels).length}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-gray-600 pt-2 mt-2">
                      <span className="font-medium">Script Size:</span>
                      <span className="text-accent-teal">
                        {generatedScript ? `${Math.round(generatedScript.length / 1024)}KB` : '0KB'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    const saveData = {
                      SaveName: concept.description.substring(0, 50),
                      GameMode: concept.genre,
                      Date: new Date().toISOString().split('T')[0],
                      Table: "Table_Custom",
                      Sky: "Sky_Museum",
                      Note: generatedContent.story,
                      Rules: generatedContent.rules,
                      Script: editableScript || generatedScript || "",
                      ObjectStates: [
                        // Cards
                        ...selectedCards.map((cardName, index) => ({
                          GUID: `card_${index.toString(16).padStart(6, '0')}`,
                          Name: "Card",
                          Transform: {
                            posX: -2 + (index % 4) * 1,
                            posY: 1,
                            posZ: -2 + Math.floor(index / 4) * 1.5,
                            rotX: 0,
                            rotY: 180,
                            rotZ: 0,
                            scaleX: 1,
                            scaleY: 1,
                            scaleZ: 1
                          },
                          Nickname: cardName,
                          Description: generatedContent.cardIdeas.find(c => c.name === cardName)?.description || "",
                          CardID: index + 1,
                          SidewaysCard: false,
                          CustomDeck: {
                            [Math.floor(index / 52) + 1]: {
                              FaceURL: cardArtwork[cardName] || "",
                              BackURL: "https://steamusercontent-a.akamaihd.net/ugc/1290538444336752361/1E1C2AC9FD113BB6CB160F5DB99B03B3925A428F/",
                              NumWidth: 1,
                              NumHeight: 1,
                              BackIsHidden: false,
                              UniqueBack: false
                            }
                          }
                        })),
                        // Miniatures  
                        ...selectedMiniatures.map((miniatureName, index) => ({
                          GUID: `mini_${index.toString(16).padStart(6, '0')}`,
                          Name: "Figurine_Custom",
                          Transform: {
                            posX: 2 + (index % 3) * 2,
                            posY: 1,
                            posZ: -2 + Math.floor(index / 3) * 2,
                            rotX: 0,
                            rotY: 0,
                            rotZ: 0,
                            scaleX: 1,
                            scaleY: 1,
                            scaleZ: 1
                          },
                          Nickname: miniatureName,
                          Description: generatedContent.miniatureIdeas.find(m => m.name === miniatureName)?.description || "",
                          CustomMesh: {
                            MeshURL: miniature3DModels[miniatureName] || "",
                            DiffuseURL: miniatureArtwork[miniatureName] || "",
                            ColliderURL: "",
                            Convex: true,
                            MaterialIndex: 0,
                            TypeIndex: 1,
                            CustomShader: {
                              SpecularColor: { r: 0.9, g: 0.9, b: 0.9 },
                              SpecularIntensity: 0,
                              SpecularSharpness: 2,
                              FresnelStrength: 0.1
                            },
                            CastShadows: true
                          }
                        })),
                        // Maps
                        ...selectedMaps.map((mapName, index) => ({
                          GUID: `map_${index.toString(16).padStart(6, '0')}`,
                          Name: "Custom_Board",
                          Transform: {
                            posX: 0,
                            posY: 0.98,
                            posZ: 0 + index * 15,
                            rotX: 0,
                            rotY: 0,
                            rotZ: 0,
                            scaleX: 1,
                            scaleY: 1,
                            scaleZ: 1
                          },
                          Nickname: mapName,
                          Description: generatedContent.mapIdeas.find(m => m.name === mapName)?.description || "",
                          CustomImage: {
                            ImageURL: mapArtwork[mapName] || "",
                            ImageSecondaryURL: "",
                            WidthScale: 0,
                            CustomTile: {
                              Type: 0,
                              Thickness: 0.1,
                              Stackable: false,
                              Stretch: true
                            }
                          }
                        }))
                      ].filter(obj => obj !== null),
                      TabStates: {},
                      VersionNumber: "13.3.0"
                    };

                    const blob = new Blob([JSON.stringify(saveData, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${concept.description.substring(0, 30).replace(/[^a-zA-Z0-9]/g, '_')}_TTS_Save.json`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);

                    toast({
                      title: "TTS Save File Downloaded!",
                      description: `Complete game package downloaded. Import via Games → Saved Games → Import in Tabletop Simulator.`,
                      duration: 6000,
                    });
                  }}
                  className="btn-primary flex-1"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download TTS Save File
                </Button>
              </div>
              
              <div className="bg-blue-900/20 border border-blue-500/20 rounded-lg p-4 mt-4">
                <h5 className="text-blue-400 font-medium mb-2">Import Instructions:</h5>
                <ol className="text-blue-300/80 text-sm space-y-1">
                  <li>1. Open Tabletop Simulator</li>
                  <li>2. Go to Games → Saved Games → Import</li>
                  <li>3. Select the downloaded .json file</li>
                  <li>4. Your complete game will load with all assets and scripts</li>
                </ol>
              </div>
            </div>
            
            <div className="flex justify-between">
              <Button 
                onClick={() => setCurrentStep(4)}
                variant="outline"
                className="btn-outline"
              >
                Back to Scripts
              </Button>
              <div className="flex gap-3">
                <Button 
                  onClick={saveProgress}
                  variant="outline"
                  disabled={saveProjectMutation.isPending}
                  className="btn-outline"
                >
                  {saveProjectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  Save Progress
                </Button>
                <Button 
                  onClick={() => {
                    // Reset to step 1 to create another game
                    toast({
                      title: "Ready for New Game!",
                      description: "You can now create another game or save this project with a new name.",
                    });
                  }}
                  className="btn-primary"
                >
                  Create Another Game
                  <Sparkles className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === 4 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code className="text-accent-teal" />
              Generate TTS Scripts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-navy-light rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-3">Automated Script Generation</h3>
              <p className="text-text-secondary mb-4">
                Generate comprehensive Tabletop Simulator Lua scripts that automate the game mechanics described in your rules.
              </p>
              
              <div className="space-y-4">
                {!generatedScript && !editableScript && (
                  <div className="bg-navy rounded-lg p-4">
                    <h4 className="font-medium mb-2">Script Features:</h4>
                    <ul className="text-sm text-text-secondary space-y-1">
                      <li>• Game setup and component spawning</li>
                      <li>• Turn management and player actions</li>
                      <li>• Card mechanics and deck management</li>
                      <li>• Miniature movement and combat</li>
                      <li>• Victory condition checking</li>
                      <li>• UI elements for game state tracking</li>
                    </ul>
                  </div>
                )}
                
                <Button
                  onClick={() => generateScriptMutation.mutate()}
                  disabled={generateScriptMutation.isPending}
                  className="btn-primary w-full"
                >
                  {generateScriptMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating TTS Scripts...
                    </>
                  ) : (
                    <>
                      <Code className="mr-2 h-4 w-4" />
                      Generate TTS Scripts
                    </>
                  )}
                </Button>
                
                {/* Script display area */}
                <div className="bg-navy rounded-lg p-4 border border-gray-600">
                  <h4 className="font-medium mb-3">Generated TTS Script</h4>
                  <Textarea
                    value={editableScript || generatedScript || ""}
                    onChange={(e) => setEditableScript(e.target.value)}
                    className="min-h-96 font-mono text-sm bg-black/50 text-green-400 border-gray-600"
                    placeholder="Generated TTS Lua script will appear here..."
                    readOnly={!isEditingScript}
                  />
                  <div className="text-xs text-gray-400 mt-2">
                    Debug: Script length: {(editableScript || generatedScript || "").length} characters
                    <br />
                    Has generatedScript: {!!generatedScript} | Has editableScript: {!!editableScript}
                    <br />
                    Generated preview: {generatedScript ? generatedScript.substring(0, 50) + "..." : "none"}
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditingScript(!isEditingScript)}
                    >
                      {isEditingScript ? (
                        <>
                          <Check className="h-4 w-4 mr-1" />
                          Save Edits
                        </>
                      ) : (
                        <>
                          <Edit className="h-4 w-4 mr-1" />
                          Edit Script
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const scriptToCopy = editableScript || generatedScript;
                        navigator.clipboard.writeText(scriptToCopy);
                        toast({
                          title: "Copied!",
                          description: "Script copied to clipboard.",
                        });
                      }}
                      disabled={!generatedScript && !editableScript}
                    >
                      Copy Script
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        console.log("Debug script state:", { generatedScript, editableScript });
                        setEditableScript("-- Test script content\nfunction onLoad()\n    print('Hello TTS!')\nend");
                      }}
                    >
                      Test Script
                    </Button>
                  </div>
                </div>
              </div>
              
              {(generatedScript || editableScript) && (
                <div className="space-y-4">
                  <div className="bg-green-900/20 border border-green-500/20 rounded-lg p-4">
                    <h4 className="text-green-400 font-medium mb-2">Scripts Generated Successfully!</h4>
                    <p className="text-green-300/80 text-sm">
                      TTS Lua scripts have been generated based on your game rules and components.
                    </p>
                  </div>
                  
                  <div className="bg-navy rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium">Generated Script</h4>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (isEditingScript) {
                              // Save edits and trigger save
                              setIsEditingScript(false);
                              saveProgress();
                              toast({
                                title: "Script Saved!",
                                description: "Your script edits have been saved.",
                              });
                            } else {
                              setIsEditingScript(true);
                            }
                          }}
                        >
                          {isEditingScript ? (
                            <>
                              <Check className="h-4 w-4 mr-1" />
                              Save Edits
                            </>
                          ) : (
                            <>
                              <Edit className="h-4 w-4 mr-1" />
                              Edit Script
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const scriptToCopy = editableScript || generatedScript;
                            navigator.clipboard.writeText(scriptToCopy);
                            toast({
                              title: "Copied!",
                              description: "Script copied to clipboard.",
                            });
                          }}
                        >
                          Copy Script
                        </Button>
                      </div>
                    </div>
                    
                    {isEditingScript ? (
                      <Textarea
                        value={editableScript || generatedScript}
                        onChange={(e) => setEditableScript(e.target.value)}
                        className="min-h-96 font-mono text-sm bg-black/50 text-green-400 border-navy-light"
                        placeholder="Edit your TTS Lua script..."
                      />
                    ) : (
                      <div className="max-h-96 overflow-y-auto border border-gray-600 rounded">
                        <pre className="text-xs bg-black/50 rounded p-3 text-green-400 font-mono whitespace-pre-wrap">
                          {editableScript || generatedScript || "No script generated yet"}
                        </pre>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex gap-3">
                    <Button
                      onClick={() => generateScriptMutation.mutate()}
                      disabled={generateScriptMutation.isPending}
                      variant="outline"
                      className="btn-outline"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Regenerate Scripts
                    </Button>
                    <Button 
                      onClick={saveProgress}
                      variant="outline"
                      disabled={saveProjectMutation.isPending}
                      className="btn-outline"
                    >
                      {saveProjectMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Save className="h-4 w-4 mr-2" />
                      )}
                      Save Progress
                    </Button>
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex justify-between">
              <Button
                onClick={() => setCurrentStep(3)}
                variant="outline"
                className="btn-outline"
              >
                Back to 3D Models
              </Button>
              <Button
                onClick={() => setCurrentStep(5)}
                className="btn-primary"
                disabled={!generatedScript && !editableScript}
              >
                Continue to Final Review
                <CheckCircle className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {currentStep === 5 && (
        <Card className="navy-card border rounded-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="text-accent-teal" />
              Your Game is Ready!
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-navy-light rounded-lg p-6">
              <h3 className="text-xl font-semibold mb-4">Game Summary</h3>
              <div className="grid md:grid-cols-2 gap-4 text-sm">
                <div>
                  <p><strong>Genre:</strong> {concept.genre}</p>
                  <p><strong>Theme:</strong> {concept.theme}</p>
                  <p><strong>Players:</strong> {concept.playerCount}</p>
                  <p><strong>Duration:</strong> {concept.duration}</p>
                </div>
                <div>
                  <p><strong>Selected Cards:</strong> {selectedCards.length}</p>
                  <p><strong>Selected Miniatures:</strong> {selectedMiniatures.length}</p>
                  <p><strong>Map Designs:</strong> {generatedContent?.mapIdeas?.length || 0}</p>
                  <p><strong>Artwork Generated:</strong> {Object.keys(cardArtwork).length + Object.keys(miniatureArtwork).length + Object.keys(mapArtwork).length}</p>
                  <p><strong>3D Models:</strong> {Object.keys(miniature3DModels).length + Object.keys(map3DModels).length}</p>
                </div>
              </div>
            </div>

            {/* Export preview */}
            <div className="bg-navy rounded-lg p-4 border border-gray-600">
              <h4 className="font-medium mb-3">TTS Plugin Package Contents</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-blue-400 font-medium">Game Data</div>
                  <div className="text-gray-300">
                    • Complete game information<br/>
                    • Rules and story content<br/>
                    • Component specifications
                  </div>
                </div>
                <div>
                  <div className="text-green-400 font-medium">TTS Save File</div>
                  <div className="text-gray-300">
                    • Complete TTS save file format<br/>
                    • Import directly into Tabletop Simulator<br/>
                    • Includes all objects, scripts, and artwork<br/>
                    • Ready-to-play game setup
                  </div>
                </div>
                <div>
                  <div className="text-purple-400 font-medium">Artwork & 3D Assets</div>
                  <div className="text-gray-300">
                    • {Object.keys(cardArtwork).length} card images<br/>
                    • {Object.keys(miniatureArtwork).length} miniature images<br/>
                    • {Object.keys(mapArtwork).length} map images<br/>
                    • {Object.keys(miniature3DModels).length + Object.keys(map3DModels).length} 3D models
                  </div>
                </div>
                <div>
                  <div className="text-orange-400 font-medium">Documentation</div>
                  <div className="text-gray-300">
                    • Complete rules document<br/>
                    • Setup instructions<br/>
                    • Component list ({selectedCards.length + selectedMiniatures.length + selectedMaps.length} items)
                  </div>
                </div>
              </div>
            </div>

            {/* Manual Upload Instructions */}
            <div className="bg-amber-900/30 rounded-lg p-4 border border-amber-600/50">
              <h4 className="font-medium text-amber-300 mb-2">📤 Steam Workshop Sharing</h4>
              <p className="text-sm text-gray-300 mb-2">
                Export your game files and manually upload to Steam Workshop for sharing with the TTS community.
              </p>
              <div className="text-xs text-amber-200">
                • Use "Download TTS Save File" to get your game<br/>
                • Import directly: Games → Saved Games → Import<br/>
                • Upload to Workshop manually through Steam client<br/>
                • Includes complete TTS save with all objects
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <Button 
                onClick={() => saveProjectMutation.mutate()}
                disabled={saveProjectMutation.isPending}
                className="btn-primary"
              >
                <Save className="mr-2 h-4 w-4" />
                Save to Projects
              </Button>
              
              {currentProjectId && (
                <Button 
                  onClick={openSaveAsDialog}
                  disabled={saveAsProjectMutation.isPending}
                  variant="outline"
                  className="btn-outline"
                >
                  <Save className="mr-2 h-4 w-4" />
                  Save As...
                </Button>
              )}
              <Button 
                onClick={() => exportTTSPluginMutation.mutate()}
                disabled={exportTTSPluginMutation.isPending}
                variant="outline" 
                className="btn-outline"
              >
                {exportTTSPluginMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Download TTS Save File
              </Button>
              <Button 
                onClick={() => uploadToWorkshopMutation.mutate()}
                disabled={uploadToWorkshopMutation.isPending || !generatedScript}
                className="btn-primary"
              >
                {uploadToWorkshopMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="mr-2 h-4 w-4" />
                )}
                Workshop Upload Guide
              </Button>
              <Button 
                onClick={() => {
                  setCurrentStep(0);
                  setGeneratedContent(null);
                  setConcept({
                    genre: "",
                    theme: "",
                    mechanics: [],
                    playerCount: "",
                    duration: "",
                    complexity: "",
                    description: ""
                  });
                }}
                variant="outline" 
                className="btn-outline"
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Create Another Game
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      
      {/* Save As Dialog */}
      <Dialog open={showSaveAsDialog} onOpenChange={setShowSaveAsDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Save As New Project</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="saveAsName">Project Name</Label>
              <Input
                id="saveAsName"
                value={saveAsName}
                onChange={(e) => setSaveAsName(e.target.value)}
                placeholder="Enter new project name"
                onKeyPress={(e) => e.key === 'Enter' && handleSaveAs()}
              />
            </div>
            <div className="flex justify-end space-x-2">
              <Button 
                variant="outline" 
                onClick={() => setShowSaveAsDialog(false)}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSaveAs}
                disabled={!saveAsName.trim() || saveAsProjectMutation.isPending}
              >
                {saveAsProjectMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Save As
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      
      {/* 3D Model Viewer Modal */}
      <ModelViewer
        modelUrl={selectedModel?.url || ''}
        modelName={selectedModel?.name || ''}
        isOpen={!!selectedModel}
        onClose={() => setSelectedModel(null)}
      />
    </div>
  );
}