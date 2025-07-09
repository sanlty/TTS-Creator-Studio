import { Button } from "@/components/ui/button";
import { Box, Menu } from "lucide-react";

export default function Navigation() {
  return (
    <nav className="bg-navy-medium border-b border-navy-light">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <Box className="text-accent-teal text-2xl" />
              <h1 className="text-xl font-bold text-text-primary">TTS Creator Studio</h1>
            </div>
          </div>
          <div className="hidden md:flex items-center space-x-6">
            <a href="#tools" className="text-text-secondary hover:text-accent-teal transition-colors">Tools</a>
            <a href="#templates" className="text-text-secondary hover:text-accent-teal transition-colors">Templates</a>
            <a href="#projects" className="text-text-secondary hover:text-accent-teal transition-colors">Projects</a>
            <a href="#docs" className="text-text-secondary hover:text-accent-teal transition-colors">Docs</a>
            <Button className="btn-primary font-medium transition-all">
              Get Started
            </Button>
          </div>
          <button className="md:hidden text-text-primary">
            <Menu className="text-xl" />
          </button>
        </div>
      </div>
    </nav>
  );
}
