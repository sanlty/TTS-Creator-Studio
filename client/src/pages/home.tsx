import { useState } from "react";
import { useLocation } from "wouter";
import Navigation from "@/components/navigation";
import ScriptGenerator from "@/components/script-generator";
import DeckBuilder from "@/components/deck-builder";
import MiniatureManager from "@/components/miniature-manager";
import RulesGenerator from "@/components/rules-generator";
import AsyncTools from "@/components/async-tools";
import GameWizard from "@/components/game-wizard";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger,
  DropdownMenuSeparator 
} from "@/components/ui/dropdown-menu";
import { Box, Code, Layers, Crown, BookOpen, Clock, ExternalLink, Play, Rocket, Wand2, LogOut, User, Gamepad2, FolderOpen } from "lucide-react";

type ActiveTool = 'game-wizard' | 'script-generator' | 'deck-builder' | 'miniature-manager' | 'rules-generator' | 'async-tools';

export default function Home() {
  const [activeTool, setActiveTool] = useState<ActiveTool>('game-wizard');
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  const tools = [
    {
      id: 'game-wizard' as const,
      name: 'Game Wizard',
      icon: Wand2,
      description: 'AI-powered complete game creation from concept to TTS implementation'
    },
    {
      id: 'script-generator' as const,
      name: 'Script Generator',
      icon: Code,
      description: 'Generate TTS-compatible Lua scripts with templates and snippets'
    },
    {
      id: 'deck-builder' as const,
      name: 'Deck Builder',
      icon: Layers,
      description: 'Create custom card decks with image processing and layout tools'
    },
    {
      id: 'miniature-manager' as const,
      name: 'Miniature Manager',
      icon: Crown,
      description: 'Edit images and manage metadata for custom miniatures'
    },
    {
      id: 'rules-generator' as const,
      name: 'Rules Generator',
      icon: BookOpen,
      description: 'Template-based rule creation with export to PDF/text formats'
    },
    {
      id: 'async-tools' as const,
      name: 'Async Tools',
      icon: Clock,
      description: 'Turn tracking and game state management for asynchronous games'
    }
  ];

  const features = [
    {
      icon: Wand2,
      title: 'AI Game Wizard',
      description: 'Complete game creation with AI-generated artwork, rules, and components',
      color: 'text-accent-teal'
    },
    {
      icon: Code,
      title: 'Lua Script Generator',
      description: 'Generate TTS-compatible Lua scripts with templates and snippets',
      color: 'text-accent-red'
    },
    {
      icon: Layers,
      title: 'Deck Builder',
      description: 'Create custom card decks with image processing and layout tools',
      color: 'text-warning'
    },
    {
      icon: Clock,
      title: 'Async Play Tools',
      description: 'Turn tracking and game state management for asynchronous games',
      color: 'text-accent-teal'
    }
  ];

  const integrations = [
    {
      icon: ExternalLink,
      title: 'Steam Workshop',
      description: 'Direct upload to Steam Workshop for easy sharing and discovery of your creations.',
      color: 'text-accent-teal'
    },
    {
      icon: ExternalLink,
      title: 'TTS External Editor',
      description: 'Connect directly to Tabletop Simulator via External Editor API for real-time script testing.',
      color: 'text-accent-red'
    },
    {
      icon: ExternalLink,
      title: 'Imgur Integration',
      description: 'Automatic image hosting with Imgur API for deck images and miniature assets.',
      color: 'text-warning'
    }
  ];

  const renderToolContent = () => {
    switch (activeTool) {
      case 'game-wizard':
        return <GameWizard />;
      case 'script-generator':
        return <ScriptGenerator />;
      case 'deck-builder':
        return <DeckBuilder />;
      case 'miniature-manager':
        return <MiniatureManager />;
      case 'rules-generator':
        return <RulesGenerator />;
      case 'async-tools':
        return <AsyncTools />;
      default:
        return <GameWizard />;
    }
  };

  const handleLogout = () => {
    window.location.href = "/api/logout";
  };

  return (
    <div className="min-h-screen bg-navy-dark text-text-primary">
      {/* User Header */}
      <header className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Gamepad2 className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
              <span className="text-xl font-bold text-gray-900 dark:text-white">TTS Creator Studio</span>
            </div>
            
            {user && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={user.profileImageUrl || ''} alt={user.firstName || 'User'} />
                      <AvatarFallback>
                        {user.firstName ? user.firstName[0] : user.email?.[0] || 'U'}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuItem className="flex-col items-start">
                    <div className="text-sm font-medium">{user.firstName} {user.lastName}</div>
                    <div className="text-xs text-muted-foreground">{user.email}</div>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setLocation('/projects')}>
                    <FolderOpen className="mr-2 h-4 w-4" />
                    <span>My Projects</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>
      
      <Navigation />
      
      {/* Hero Section */}
      <section className="relative py-20 px-4">
        <div className="absolute inset-0 bg-gradient-to-br from-navy-dark via-navy-medium to-navy-light opacity-50"></div>
        <div className="max-w-6xl mx-auto relative z-10">
          <div className="text-center mb-16">
            <h2 className="text-5xl font-bold mb-6 bg-gradient-to-r from-accent-teal to-accent-red bg-clip-text text-transparent">
              Create Amazing Tabletop Simulator Content
            </h2>
            <p className="text-xl text-text-secondary max-w-3xl mx-auto leading-relaxed">
              Professional tools for Lua scripting, deck creation, miniature management, and asynchronous play. 
              Streamline your TTS development workflow with our comprehensive suite.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
              <Button className="btn-primary px-8 py-4 text-lg font-semibold transform hover:scale-105 transition-all">
                <Rocket className="mr-2 h-5 w-5" />
                Start Creating
              </Button>
              <Button variant="outline" className="btn-outline px-8 py-4 text-lg font-semibold transition-all">
                <Play className="mr-2 h-5 w-5" />
                Watch Demo
              </Button>
            </div>
          </div>

          {/* Feature Cards Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="navy-card border rounded-xl hover:border-accent-teal transition-all">
                <CardContent className="p-6">
                  <div className="w-12 h-12 bg-accent-teal bg-opacity-20 rounded-lg flex items-center justify-center mb-4">
                    <feature.icon className={`${feature.color} text-xl`} />
                  </div>
                  <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                  <p className="text-text-secondary text-sm">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Main Tools Section */}
      <section id="tools" className="py-16 px-4">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Development Tools</h2>
          
          {/* Tool Navigation Tabs */}
          <div className="flex flex-wrap justify-center gap-2 mb-8 bg-navy-medium rounded-xl p-2">
            {tools.map((tool) => (
              <button
                key={tool.id}
                onClick={() => setActiveTool(tool.id)}
                className={`tab-btn ${activeTool === tool.id ? 'active' : ''}`}
              >
                <tool.icon className="mr-2 h-4 w-4" />
                {tool.name}
              </button>
            ))}
          </div>

          {/* Tool Content */}
          <div className="tool-content">
            {renderToolContent()}
          </div>
        </div>
      </section>

      {/* Integration Section */}
      <section className="py-16 px-4 bg-navy-medium">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Seamless Integration</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {integrations.map((integration, index) => (
              <div key={index} className="text-center">
                <div className="w-16 h-16 bg-accent-teal bg-opacity-20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <integration.icon className={`${integration.color} text-2xl`} />
                </div>
                <h3 className="text-xl font-semibold mb-3">{integration.title}</h3>
                <p className="text-text-secondary">{integration.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-dark border-t border-navy-light py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <Box className="text-accent-teal text-xl" />
                <h3 className="text-lg font-bold">TTS Creator Studio</h3>
              </div>
              <p className="text-text-secondary text-sm">Professional tools for Tabletop Simulator content creation and plugin development.</p>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Tools</h4>
              <ul className="space-y-2 text-sm text-text-secondary">
                <li><a href="#" className="hover:text-accent-teal transition-colors">Script Generator</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Deck Builder</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Miniature Manager</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Rules Generator</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Resources</h4>
              <ul className="space-y-2 text-sm text-text-secondary">
                <li><a href="https://api.tabletopsimulator.com/" target="_blank" rel="noopener noreferrer" className="hover:text-accent-teal transition-colors">TTS API Docs</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Tutorials</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Templates</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Community</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-text-secondary">
                <li><a href="#" className="hover:text-accent-teal transition-colors">Documentation</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Contact</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">GitHub</a></li>
                <li><a href="#" className="hover:text-accent-teal transition-colors">Report Issues</a></li>
              </ul>
            </div>
          </div>
          
          <div className="border-t border-navy-light mt-8 pt-8 text-center text-sm text-text-secondary">
            <p>&copy; 2025 TTS Creator Studio. Built for the Tabletop Simulator community.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
