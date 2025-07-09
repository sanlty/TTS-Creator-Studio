import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { FileText, Download, Copy } from "lucide-react";

interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  sections: string[];
}

interface RuleComponent {
  id: string;
  name: string;
  content: string;
  enabled: boolean;
}

export default function RulesGenerator() {
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<RuleTemplate | null>(null);
  const [gameTitle, setGameTitle] = useState("");
  const [ruleComponents, setRuleComponents] = useState<RuleComponent[]>([
    { id: "setup", name: "Game Setup", content: "Each player receives 7 cards from the deck. Place the remaining cards face-down as the draw pile. Turn the top card face-up to start the discard pile. Randomly determine the starting player.", enabled: true },
    { id: "turns", name: "Turn Structure", content: "1. Draw a card from the draw pile\n2. Play a card that matches the color or number\n3. If unable to play, draw cards until you can play\n4. End your turn", enabled: true },
    { id: "victory", name: "Victory Conditions", content: "The first player to empty their hand wins the game.", enabled: true },
    { id: "abilities", name: "Special Abilities", content: "Special cards have unique effects that can change the game flow.", enabled: false }
  ]);

  const templates: RuleTemplate[] = [
    {
      id: "card-game",
      name: "Card Game Rules",
      description: "Turn-based card games, deck building, hand management",
      sections: ["Game Setup", "Turn Structure", "Victory Conditions", "Special Cards"]
    },
    {
      id: "board-game",
      name: "Board Game Rules",
      description: "Territory control, resource management, victory conditions",
      sections: ["Game Setup", "Player Actions", "Resource Management", "Victory Conditions"]
    },
    {
      id: "rpg-campaign",
      name: "RPG Campaign Rules",
      description: "Character creation, skill checks, combat systems",
      sections: ["Character Creation", "Skill Checks", "Combat System", "Experience Points"]
    },
    {
      id: "custom",
      name: "Custom Rules",
      description: "Start from scratch with modular components",
      sections: ["Custom Section 1", "Custom Section 2", "Custom Section 3"]
    }
  ];

  const handleTemplateSelect = (template: RuleTemplate) => {
    setSelectedTemplate(template);
    setGameTitle("");
    
    // Update rule components based on template
    const updatedComponents = ruleComponents.map(component => {
      const shouldEnable = template.sections.some(section => 
        section.toLowerCase().includes(component.name.toLowerCase()) ||
        component.name.toLowerCase().includes(section.toLowerCase())
      );
      return { ...component, enabled: shouldEnable };
    });
    setRuleComponents(updatedComponents);
  };

  const toggleComponent = (id: string) => {
    setRuleComponents(prev => 
      prev.map(component => 
        component.id === id 
          ? { ...component, enabled: !component.enabled }
          : component
      )
    );
  };

  const generateRulesText = () => {
    const enabledComponents = ruleComponents.filter(c => c.enabled);
    const title = gameTitle || "Game Rules";
    
    let rulesText = `# ${title}\n\n`;
    
    enabledComponents.forEach(component => {
      rulesText += `## ${component.name}\n\n${component.content}\n\n`;
    });
    
    return rulesText;
  };

  const handleExportPDF = () => {
    toast({
      title: "PDF Export",
      description: "PDF export functionality would be implemented here.",
    });
  };

  const handleExportDOCX = () => {
    toast({
      title: "DOCX Export",
      description: "DOCX export functionality would be implemented here.",
    });
  };

  const handleCopyToClipboard = async () => {
    const rulesText = generateRulesText();
    try {
      await navigator.clipboard.writeText(rulesText);
      toast({
        title: "Copied",
        description: "Rules copied to clipboard.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy rules to clipboard.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      <div className="space-y-6">
        {/* Rule Template Selection */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h3 className="text-xl font-semibold mb-4">Choose Rule Template</h3>
            <div className="space-y-3">
              {templates.map((template) => (
                <div
                  key={template.id}
                  onClick={() => handleTemplateSelect(template)}
                  className={`p-4 rounded-lg cursor-pointer transition-all border-l-4 ${
                    selectedTemplate?.id === template.id
                      ? 'bg-accent-teal text-navy-dark border-accent-teal'
                      : 'bg-navy-light hover:bg-accent-teal hover:text-navy-dark border-accent-teal'
                  }`}
                >
                  <div className="font-medium">{template.name}</div>
                  <div className={`text-sm ${selectedTemplate?.id === template.id ? 'text-navy-dark' : 'text-text-secondary'}`}>
                    {template.description}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Rule Components */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Rule Components</h4>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Game Title</label>
                <Input 
                  type="text" 
                  placeholder="Enter game title" 
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  className="navy-input"
                />
              </div>
              {ruleComponents.map((component) => (
                <div key={component.id} className="flex items-center justify-between p-3 bg-navy-light rounded-lg">
                  <span>{component.name}</span>
                  <Checkbox
                    checked={component.enabled}
                    onCheckedChange={() => toggleComponent(component.id)}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        {/* Rules Preview */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Rules Preview</h4>
            <div className="bg-white text-navy-dark rounded-lg p-6 min-h-96 overflow-y-auto">
              <h1 className="text-2xl font-bold mb-4 text-center">
                {gameTitle || "Game Rules"}
              </h1>
              
              {ruleComponents.filter(c => c.enabled).map((component) => (
                <div key={component.id} className="mb-6">
                  <h2 className="text-lg font-semibold mb-2">{component.name}</h2>
                  <div className="whitespace-pre-line">
                    {component.content}
                  </div>
                </div>
              ))}
              
              {ruleComponents.filter(c => c.enabled).length === 0 && (
                <p className="text-center text-gray-500 italic">
                  Select rule components to see preview
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Export Options */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Export Rules</h4>
            <div className="space-y-3">
              <Button 
                onClick={handleExportPDF}
                className="w-full btn-primary"
              >
                <FileText className="mr-2 h-4 w-4" />
                Export as PDF
              </Button>
              <Button 
                onClick={handleExportDOCX}
                className="w-full btn-secondary"
              >
                <Download className="mr-2 h-4 w-4" />
                Export as DOCX
              </Button>
              <Button 
                onClick={handleCopyToClipboard}
                variant="outline" 
                className="w-full btn-outline"
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy to Clipboard
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
