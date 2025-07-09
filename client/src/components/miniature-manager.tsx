import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Miniature } from "@shared/schema";
import { Crop, Palette, Eraser, Diff, Save, Image as ImageIcon } from "lucide-react";

export default function MiniatureManager() {
  const { toast } = useToast();
  const [selectedMiniature, setSelectedMiniature] = useState<Miniature | null>(null);
  const [miniatureName, setMiniatureName] = useState("");
  const [miniatureType, setMiniatureType] = useState("character");
  const [miniatureScale, setMiniatureScale] = useState("25mm (1:1)");
  const [miniatureTags, setMiniatureTags] = useState("");

  const { data: miniatures = [], isLoading } = useQuery<Miniature[]>({
    queryKey: ["/api/miniatures"],
  });

  const saveMiniatureMutation = useMutation({
    mutationFn: async (data: any) => {
      if (selectedMiniature) {
        return apiRequest("PUT", `/api/miniatures/${selectedMiniature.id}`, data);
      } else {
        return apiRequest("POST", "/api/miniatures", data);
      }
    },
    onSuccess: () => {
      toast({
        title: "Miniature Saved",
        description: "Your miniature has been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/miniatures"] });
      resetForm();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save miniature. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setSelectedMiniature(null);
    setMiniatureName("");
    setMiniatureType("character");
    setMiniatureScale("25mm (1:1)");
    setMiniatureTags("");
  };

  const handleMiniatureSelect = (miniature: Miniature) => {
    setSelectedMiniature(miniature);
    setMiniatureName(miniature.name);
    setMiniatureType(miniature.type);
    setMiniatureScale(miniature.scale);
    setMiniatureTags(miniature.tags?.join(", ") || "");
  };

  const handleSave = () => {
    if (!miniatureName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a miniature name.",
        variant: "destructive",
      });
      return;
    }

    const tags = miniatureTags.split(",").map(tag => tag.trim()).filter(Boolean);
    
    saveMiniatureMutation.mutate({
      name: miniatureName,
      type: miniatureType,
      scale: miniatureScale,
      imageUrl: selectedMiniature?.imageUrl || "https://example.com/placeholder.jpg",
      tags,
      metadata: {}
    });
  };

  const placeholderImages = [
    "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=300&h=300",
    "https://images.unsplash.com/photo-1578662996442-48f60103fc96?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=300&h=300",
    "https://images.unsplash.com/photo-1551698618-1dfe5d97d256?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=300&h=300"
  ];

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2">
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h3 className="text-xl font-semibold mb-4">Miniature Editor</h3>
            <div className="bg-navy-light rounded-lg p-6 mb-6">
              {/* Image editing canvas area */}
              <div className="aspect-square bg-navy-dark rounded-lg flex items-center justify-center border-2 border-dashed border-accent-teal">
                {selectedMiniature ? (
                  <img 
                    src={selectedMiniature.imageUrl} 
                    alt={selectedMiniature.name}
                    className="w-full h-full object-cover rounded-lg" 
                  />
                ) : (
                  <div className="text-center">
                    <ImageIcon className="text-4xl text-text-secondary mb-4 mx-auto" />
                    <p className="text-text-secondary">Select a miniature to edit</p>
                  </div>
                )}
              </div>
            </div>
            
            {/* Editing Tools */}
            <div className="flex flex-wrap gap-3 mb-4">
              <Button variant="outline" className="btn-outline">
                <Crop className="mr-2 h-4 w-4" />
                Crop
              </Button>
              <Button variant="outline" className="btn-outline">
                <Diff className="mr-2 h-4 w-4" />
                Brightness
              </Button>
              <Button variant="outline" className="btn-outline">
                <Palette className="mr-2 h-4 w-4" />
                Color
              </Button>
              <Button variant="outline" className="btn-outline">
                <Eraser className="mr-2 h-4 w-4" />
                Background Remove
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
      <div className="space-y-6">
        {/* Miniature Properties */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Miniature Properties</h4>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Name</label>
                <Input 
                  type="text" 
                  placeholder="Orc Warrior" 
                  value={miniatureName}
                  onChange={(e) => setMiniatureName(e.target.value)}
                  className="navy-input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Type</label>
                <Select value={miniatureType} onValueChange={setMiniatureType}>
                  <SelectTrigger className="navy-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="character">Character</SelectItem>
                    <SelectItem value="monster">Monster</SelectItem>
                    <SelectItem value="npc">NPC</SelectItem>
                    <SelectItem value="token">Token</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Scale</label>
                <Select value={miniatureScale} onValueChange={setMiniatureScale}>
                  <SelectTrigger className="navy-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="25mm (1:1)">25mm (1:1)</SelectItem>
                    <SelectItem value="28mm (1.12:1)">28mm (1.12:1)</SelectItem>
                    <SelectItem value="32mm (1.28:1)">32mm (1.28:1)</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Tags</label>
                <Input 
                  type="text" 
                  placeholder="fantasy, orc, warrior" 
                  value={miniatureTags}
                  onChange={(e) => setMiniatureTags(e.target.value)}
                  className="navy-input"
                />
              </div>
              <Button 
                onClick={handleSave}
                disabled={saveMiniatureMutation.isPending}
                className="w-full btn-primary"
              >
                <Save className="mr-2 h-4 w-4" />
                {selectedMiniature ? 'Update' : 'Save'} Miniature
              </Button>
              {selectedMiniature && (
                <Button 
                  onClick={resetForm}
                  variant="outline"
                  className="w-full btn-outline"
                >
                  Create New
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Asset Library */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Asset Library</h4>
            {isLoading ? (
              <div className="grid grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="aspect-square bg-navy-light rounded-lg animate-pulse"></div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {miniatures.length > 0 ? (
                  miniatures.map((miniature) => (
                    <img 
                      key={miniature.id}
                      src={miniature.imageUrl} 
                      alt={miniature.name}
                      className="aspect-square object-cover rounded-lg cursor-pointer hover:ring-2 hover:ring-accent-teal transition-all"
                      onClick={() => handleMiniatureSelect(miniature)}
                    />
                  ))
                ) : (
                  placeholderImages.map((src, index) => (
                    <img 
                      key={index}
                      src={src} 
                      alt={`Placeholder ${index + 1}`}
                      className="aspect-square object-cover rounded-lg cursor-pointer hover:ring-2 hover:ring-accent-teal transition-all"
                    />
                  ))
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
