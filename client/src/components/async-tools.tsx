import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { GameSession } from "@shared/schema";
import { Play, Save, Download, Bell, Clock, User } from "lucide-react";

interface Player {
  id: string;
  name: string;
  color: string;
  isCurrentTurn: boolean;
}

export default function AsyncTools() {
  const { toast } = useToast();
  const [newGameName, setNewGameName] = useState("");
  const [newGameDescription, setNewGameDescription] = useState("");
  const [players, setPlayers] = useState<Player[]>([
    { id: "1", name: "Alice", color: "blue", isCurrentTurn: true },
    { id: "2", name: "Bob", color: "red", isCurrentTurn: false },
    { id: "3", name: "Charlie", color: "green", isCurrentTurn: false }
  ]);
  const [notifications, setNotifications] = useState({
    turnReminder: true,
    gameStateUpdates: false,
    dailyDigest: true
  });

  const { data: gameSessions = [], isLoading } = useQuery<GameSession[]>({
    queryKey: ["/api/game-sessions"],
  });

  const createGameMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/game-sessions", data);
    },
    onSuccess: () => {
      toast({
        title: "Game Created",
        description: "New game session has been created successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/game-sessions"] });
      setNewGameName("");
      setNewGameDescription("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create game session. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateGameMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PUT", `/api/game-sessions/${id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Game Updated",
        description: "Game session has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/game-sessions"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update game session. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCreateGame = () => {
    if (!newGameName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a game name.",
        variant: "destructive",
      });
      return;
    }

    createGameMutation.mutate({
      name: newGameName,
      description: newGameDescription,
      currentPlayer: players.find(p => p.isCurrentTurn)?.name || players[0]?.name,
      playerOrder: players.map(p => p.name),
      gameState: { players },
      status: "active"
    });
  };

  const handleEndTurn = () => {
    const currentPlayerIndex = players.findIndex(p => p.isCurrentTurn);
    const nextPlayerIndex = (currentPlayerIndex + 1) % players.length;
    
    const updatedPlayers = players.map((player, index) => ({
      ...player,
      isCurrentTurn: index === nextPlayerIndex
    }));
    
    setPlayers(updatedPlayers);
    
    toast({
      title: "Turn Ended",
      description: `It's now ${updatedPlayers[nextPlayerIndex].name}'s turn.`,
    });
  };

  const handleLoadGame = (session: GameSession) => {
    toast({
      title: "Game Loaded",
      description: `Loaded game: ${session.name}`,
    });
  };

  const handleSaveState = () => {
    toast({
      title: "Game Saved",
      description: "Current game state has been saved.",
    });
  };

  const handleSendReminder = (session: GameSession) => {
    toast({
      title: "Reminder Sent",
      description: `Reminder sent to ${session.currentPlayer}`,
    });
  };

  const toggleNotification = (key: keyof typeof notifications) => {
    setNotifications(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'text-accent-teal';
      case 'waiting': return 'text-warning';
      case 'completed': return 'text-text-secondary';
      default: return 'text-text-secondary';
    }
  };

  const getStatusBg = (status: string) => {
    switch (status) {
      case 'active': return 'bg-accent-teal';
      case 'waiting': return 'bg-warning';
      case 'completed': return 'bg-text-secondary';
      default: return 'bg-text-secondary';
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2">
        <Card className="navy-card border rounded-xl mb-6">
          <CardContent className="p-6">
            <h3 className="text-xl font-semibold mb-4">Game State Manager</h3>
            
            {/* Create New Game */}
            <div className="mb-6 p-4 bg-navy-light rounded-lg">
              <h4 className="font-medium mb-3">Create New Game</h4>
              <div className="space-y-3">
                <Input
                  placeholder="Game name"
                  value={newGameName}
                  onChange={(e) => setNewGameName(e.target.value)}
                  className="navy-input"
                />
                <Input
                  placeholder="Description (optional)"
                  value={newGameDescription}
                  onChange={(e) => setNewGameDescription(e.target.value)}
                  className="navy-input"
                />
                <Button 
                  onClick={handleCreateGame}
                  disabled={createGameMutation.isPending}
                  className="btn-primary"
                >
                  <Play className="mr-2 h-4 w-4" />
                  Create Game
                </Button>
              </div>
            </div>
            
            {/* Active Games */}
            <div className="space-y-4">
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div key={i} className="bg-navy-light rounded-lg p-4 animate-pulse">
                      <div className="h-4 bg-navy-dark rounded w-3/4 mb-2"></div>
                      <div className="h-3 bg-navy-dark rounded w-1/2"></div>
                    </div>
                  ))}
                </div>
              ) : gameSessions.length > 0 ? (
                gameSessions.map((session) => (
                  <div key={session.id} className={`bg-navy-light rounded-lg p-4 ${session.status === 'active' ? 'border-l-4 border-accent-teal' : ''}`}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <h4 className="font-medium">{session.name}</h4>
                        <p className="text-sm text-text-secondary">{session.description}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-sm font-medium text-navy-dark ${getStatusBg(session.status)}`}>
                        {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span>Turn: <span className="text-accent-teal">{session.currentPlayer}'s Turn</span></span>
                      <span>Last Update: <span>{new Date(session.lastUpdate).toRelativeTimeString()}</span></span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button 
                        onClick={() => handleLoadGame(session)}
                        className="btn-primary px-3 py-1 text-sm"
                      >
                        Load Game
                      </Button>
                      {session.status === 'active' ? (
                        <Button 
                          onClick={handleSaveState}
                          variant="outline" 
                          className="btn-outline px-3 py-1 text-sm"
                        >
                          Save State
                        </Button>
                      ) : (
                        <Button 
                          onClick={() => handleSendReminder(session)}
                          variant="outline" 
                          className="btn-outline px-3 py-1 text-sm"
                        >
                          Send Reminder
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-text-secondary">
                  <Clock className="mx-auto mb-4 h-12 w-12" />
                  <p>No active games. Create a new game to get started.</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Turn Tracker */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Turn Order Tracker</h4>
            <div className="space-y-3">
              {players.map((player, index) => (
                <div key={player.id} className={`flex items-center justify-between p-3 bg-navy-light rounded-lg ${player.isCurrentTurn ? 'border-l-4 border-accent-teal' : ''}`}>
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${
                      player.isCurrentTurn 
                        ? 'bg-accent-teal text-navy-dark' 
                        : 'bg-navy-dark border border-accent-teal text-text-secondary'
                    }`}>
                      {index + 1}
                    </div>
                    <div>
                      <div className="font-medium">{player.name}</div>
                      <div className={`text-sm ${player.isCurrentTurn ? 'text-accent-teal' : 'text-text-secondary'}`}>
                        {player.isCurrentTurn ? 'Current Turn' : index === (players.findIndex(p => p.isCurrentTurn) + 1) % players.length ? 'Next' : 'Waiting'}
                      </div>
                    </div>
                  </div>
                  {player.isCurrentTurn && (
                    <Button 
                      onClick={handleEndTurn}
                      className="btn-primary px-3 py-1 text-sm"
                    >
                      End Turn
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-6">
        {/* Notification Center */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Player Notifications</h4>
            <div className="space-y-3">
              <div className={`p-3 rounded-lg border ${notifications.turnReminder ? 'bg-accent-teal bg-opacity-20 border-accent-teal' : 'bg-navy-light border-navy-light'}`}>
                <div className="text-sm font-medium">Turn Reminder</div>
                <div className="text-xs text-text-secondary mt-1">Automatically notify players when it's their turn</div>
                <div className="mt-2">
                  <Checkbox
                    checked={notifications.turnReminder}
                    onCheckedChange={() => toggleNotification('turnReminder')}
                  />
                  <label className="ml-2 text-sm">Enabled</label>
                </div>
              </div>
              
              <div className={`p-3 rounded-lg ${notifications.gameStateUpdates ? 'bg-accent-teal bg-opacity-20 border border-accent-teal' : 'bg-navy-light'}`}>
                <div className="text-sm font-medium">Game State Updates</div>
                <div className="text-xs text-text-secondary mt-1">Notify when game state changes</div>
                <div className="mt-2">
                  <Checkbox
                    checked={notifications.gameStateUpdates}
                    onCheckedChange={() => toggleNotification('gameStateUpdates')}
                  />
                  <label className="ml-2 text-sm">{notifications.gameStateUpdates ? 'Enabled' : 'Disabled'}</label>
                </div>
              </div>

              <div className={`p-3 rounded-lg ${notifications.dailyDigest ? 'bg-accent-teal bg-opacity-20 border border-accent-teal' : 'bg-navy-light'}`}>
                <div className="text-sm font-medium">Daily Digest</div>
                <div className="text-xs text-text-secondary mt-1">Summary of pending games</div>
                <div className="mt-2">
                  <Checkbox
                    checked={notifications.dailyDigest}
                    onCheckedChange={() => toggleNotification('dailyDigest')}
                  />
                  <label className="ml-2 text-sm">Enabled</label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Save Manager */}
        <Card className="navy-card border rounded-xl">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">Save File Manager</h4>
            <div className="space-y-3">
              <div className="p-3 bg-navy-light rounded-lg flex justify-between items-center">
                <div>
                  <div className="text-sm font-medium">Auto-save</div>
                  <div className="text-xs text-text-secondary">Every turn</div>
                </div>
                <span className="text-accent-teal text-sm">Active</span>
              </div>
              
              <div className="p-3 bg-navy-light rounded-lg flex justify-between items-center">
                <div>
                  <div className="text-sm font-medium">Manual save</div>
                  <div className="text-xs text-text-secondary">On-demand</div>
                </div>
                <Button className="btn-secondary px-3 py-1 text-xs font-medium">
                  Save Now
                </Button>
              </div>

              <Button className="w-full btn-primary text-sm">
                <Download className="mr-2 h-4 w-4" />
                Export Save Files
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
