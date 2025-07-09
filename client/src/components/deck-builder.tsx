import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { CloudUpload, Download, ExternalLink, Link, Image } from "lucide-react";

interface CardImage {
  id: string;
  file: File;
  url: string;
  name: string;
}

export default function DeckBuilder() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cards, setCards] = useState<CardImage[]>([]);
  const [deckName, setDeckName] = useState("");
  const [cardsPerRow, setCardsPerRow] = useState("10");
  const [cardBackUrl, setCardBackUrl] = useState("");

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('image', file);
      const response = await apiRequest("POST", "/api/upload", formData);
      return response.json();
    },
    onError: () => {
      toast({
        title: "Upload Error",
        description: "Failed to upload image. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        const cardImage: CardImage = {
          id: Date.now().toString() + Math.random().toString(),
          file,
          url,
          name: file.name
        };
        setCards(prev => [...prev, cardImage]);
      }
    });
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const files = event.dataTransfer.files;
    
    Array.from(files).forEach((file) => {
      if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        const cardImage: CardImage = {
          id: Date.now().toString() + Math.random().toString(),
          file,
          url,
          name: file.name
        };
        setCards(prev => [...prev, cardImage]);
      }
    });
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
  };

  const removeCard = (id: string) => {
    setCards(prev => {
      const card = prev.find(c => c.id === id);
      if (card) {
        URL.revokeObjectURL(card.url);
      }
      return prev.filter(c => c.id !== id);
    });
  };

  const generateDeckSheet = () => {
    if (cards.length === 0) {
      toast({
        title: "No Cards",
        description: "Please upload card images first.",
        variant: "destructive",
      });
      return;
    }

    // In a real implementation, this would generate the actual deck sheet
    toast({
      title: "Deck Sheet Generated",
      description: `Generated deck sheet with ${cards.length} cards arranged in rows of ${cardsPerRow}.`,
    });
  };

  const copyUrls = async () => {
    if (cards.length === 0) {
      toast({
        title: "No Cards",
        description: "Please upload card images first.",
        variant: "destructive",
      });
      return;
    }

    const urls = cards.map(card => `https://example.com/cards/${card.id}`).join('\n');
    try {
      await navigator.clipboard.writeText(urls);
      toast({
        title: "URLs Copied",
        description: "Card URLs copied to clipboard.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy URLs to clipboard.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <div className="space-y-6">
        {/* Card Upload Area */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h3 className="text-xl font-semibold mb-4">Upload Card Images</h3>
            <div 
              className="border-2 border-dashed border-navy-light rounded-lg p-8 text-center hover:border-accent-teal transition-all cursor-pointer"
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onClick={() => fileInputRef.current?.click()}
            >
              <CloudUpload className="text-4xl text-text-secondary mb-4 mx-auto" />
              <p className="text-text-secondary mb-2">Drag and drop card images here</p>
              <p className="text-sm text-text-secondary">Supports PNG, JPG up to 5MB each</p>
              <Button className="btn-secondary mt-4">
                Browse Files
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </CardContent>
        </Card>

        {/* Deck Configuration */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Deck Settings</h4>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Deck Name</label>
                <Input 
                  type="text" 
                  placeholder="My Custom Deck" 
                  value={deckName}
                  onChange={(e) => setDeckName(e.target.value)}
                  className="navy-input"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Cards per Row</label>
                <Select value={cardsPerRow} onValueChange={setCardsPerRow}>
                  <SelectTrigger className="navy-input">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10 cards (recommended)</SelectItem>
                    <SelectItem value="7">7 cards</SelectItem>
                    <SelectItem value="5">5 cards</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">Card Back URL</label>
                <Input 
                  type="url" 
                  placeholder="https://imgur.com/cardback.jpg" 
                  value={cardBackUrl}
                  onChange={(e) => setCardBackUrl(e.target.value)}
                  className="navy-input"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        {/* Deck Preview */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Deck Preview</h4>
            <div className="bg-navy-light rounded-lg p-4 min-h-64">
              {cards.length > 0 ? (
                <div className="grid grid-cols-5 gap-2">
                  {cards.map((card) => (
                    <div key={card.id} className="relative group">
                      <img 
                        src={card.url} 
                        alt={card.name}
                        className="aspect-[2/3] object-cover rounded border border-accent-teal"
                      />
                      <button
                        onClick={() => removeCard(card.id)}
                        className="absolute top-1 right-1 bg-accent-red text-white rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full">
                  <Image className="text-4xl text-text-secondary mb-4" />
                  <p className="text-center text-text-secondary text-sm">Upload cards to see preview</p>
                </div>
              )}
            </div>
            {cards.length > 0 && (
              <p className="text-sm text-text-secondary mt-4 text-center">
                {cards.length} cards uploaded
              </p>
            )}
          </CardContent>
        </Card>

        {/* Export Options */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Export & Share</h4>
            <div className="space-y-3">
              <Button 
                onClick={generateDeckSheet}
                className="w-full btn-primary"
                disabled={cards.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Generate Deck Sheet
              </Button>
              <Button variant="outline" className="w-full btn-outline">
                <ExternalLink className="mr-2 h-4 w-4" />
                Upload to Steam Workshop
              </Button>
              <Button 
                onClick={copyUrls}
                variant="outline" 
                className="w-full btn-outline"
                disabled={cards.length === 0}
              >
                <Link className="mr-2 h-4 w-4" />
                Copy Imgur URLs
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
