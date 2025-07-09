import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ScriptTemplate, Project } from "@shared/schema";
import { Download, ExternalLink, Copy, Save } from "lucide-react";

export default function ScriptGenerator() {
  const { toast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState<ScriptTemplate | null>(null);
  const [customCode, setCustomCode] = useState("");
  const [projectName, setProjectName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const { data: templates = [], isLoading: templatesLoading } = useQuery<ScriptTemplate[]>({
    queryKey: ["/api/script-templates", selectedCategory !== "all" ? `?category=${selectedCategory}` : ""],
  });

  const saveProjectMutation = useMutation({
    mutationFn: async (data: { name: string; code: string }) => {
      return apiRequest("POST", "/api/projects", {
        name: data.name,
        description: "Lua script project",
        type: "script",
        data: { code: data.code, template: selectedTemplate?.name }
      });
    },
    onSuccess: () => {
      toast({
        title: "Project Saved",
        description: "Your script project has been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      setProjectName("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save project. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleTemplateSelect = (template: ScriptTemplate) => {
    setSelectedTemplate(template);
    setCustomCode(template.code);
  };

  const handleSaveProject = () => {
    if (!projectName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a project name.",
        variant: "destructive",
      });
      return;
    }

    saveProjectMutation.mutate({
      name: projectName,
      code: customCode || selectedTemplate?.code || ""
    });
  };

  const handleCopyCode = async () => {
    const code = customCode || selectedTemplate?.code || "";
    try {
      await navigator.clipboard.writeText(code);
      toast({
        title: "Copied",
        description: "Code copied to clipboard.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy code to clipboard.",
        variant: "destructive",
      });
    }
  };

  const handleDownloadScript = () => {
    const code = customCode || selectedTemplate?.code || "";
    const blob = new Blob([code], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${projectName || selectedTemplate?.name || "script"}.lua`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const categories = [
    { value: "all", label: "All Templates" },
    { value: "object", label: "Object Scripts" },
    { value: "global", label: "Global Scripts" },
    { value: "ui", label: "UI Components" },
    { value: "event", label: "Event Handlers" }
  ];

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2">
        <Card className="navy-card border rounded-xl">
          <div className="p-6 border-b border-navy-light">
            <h3 className="text-xl font-semibold mb-4">Lua Script Generator</h3>
            <div className="flex flex-wrap gap-3 mb-4">
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-48 navy-input">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.value} value={category.value}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <CardContent className="p-6">
            {/* Code Editor Area */}
            <div className="bg-black rounded-lg p-4 font-mono text-sm mb-4">
              <Textarea
                value={customCode || selectedTemplate?.code || "-- Select a template or write your own Lua script"}
                onChange={(e) => setCustomCode(e.target.value)}
                placeholder="-- Select a template or write your own Lua script"
                className="min-h-96 bg-transparent border-0 text-green-300 resize-none focus:ring-0 font-mono"
              />
            </div>
            <div className="flex gap-3 flex-wrap">
              <Button onClick={handleDownloadScript} className="btn-primary">
                <Download className="mr-2 h-4 w-4" />
                Export Script
              </Button>
              <Button onClick={handleCopyCode} className="btn-secondary">
                <Copy className="mr-2 h-4 w-4" />
                Copy Code
              </Button>
              <Button variant="outline" className="btn-outline">
                <ExternalLink className="mr-2 h-4 w-4" />
                Send to TTS
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
      <div className="space-y-6">
        {/* Save Project */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Save Project</h4>
            <div className="space-y-3">
              <Input
                placeholder="Project name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="navy-input"
              />
              <Button 
                onClick={handleSaveProject} 
                disabled={saveProjectMutation.isPending}
                className="w-full btn-primary"
              >
                <Save className="mr-2 h-4 w-4" />
                Save Project
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Template Library */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Script Templates</h4>
            {templatesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-3 bg-navy-light rounded-lg animate-pulse">
                    <div className="h-4 bg-navy-dark rounded w-3/4 mb-2"></div>
                    <div className="h-3 bg-navy-dark rounded w-1/2"></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {templates.map((template) => (
                  <div
                    key={template.id}
                    onClick={() => handleTemplateSelect(template)}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      selectedTemplate?.id === template.id
                        ? 'bg-accent-teal text-navy-dark'
                        : 'bg-navy-light hover:bg-accent-teal hover:text-navy-dark'
                    }`}
                  >
                    <div className="font-medium">{template.name}</div>
                    <div className={`text-sm ${selectedTemplate?.id === template.id ? 'text-navy-dark' : 'text-text-secondary'}`}>
                      {template.description}
                    </div>
                    <div className="flex gap-1 mt-2">
                      {template.tags?.map((tag) => (
                        <span key={tag} className={`px-2 py-1 rounded text-xs ${
                          selectedTemplate?.id === template.id 
                            ? 'bg-navy-dark text-accent-teal' 
                            : 'bg-navy-dark text-accent-teal'
                        }`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* API Reference */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">TTS API Reference</h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent-teal">getAllObjects()</span>
                <ExternalLink className="h-4 w-4 text-text-secondary" />
              </div>
              <div className="flex justify-between">
                <span className="text-accent-teal">spawnObject()</span>
                <ExternalLink className="h-4 w-4 text-text-secondary" />
              </div>
              <div className="flex justify-between">
                <span className="text-accent-teal">createButton()</span>
                <ExternalLink className="h-4 w-4 text-text-secondary" />
              </div>
            </div>
            <a 
              href="https://api.tabletopsimulator.com/" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="inline-block mt-4 text-accent-teal hover:underline text-sm"
            >
              View Full API Documentation →
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
