export const TTS_API_DOCS_URL = "https://api.tabletopsimulator.com/";
export const STEAM_WORKSHOP_URL = "https://steamcommunity.com/app/286160/workshop/";

export const SCRIPT_CATEGORIES = [
  { value: "object", label: "Object Scripts" },
  { value: "global", label: "Global Scripts" },
  { value: "ui", label: "UI Components" },
  { value: "event", label: "Event Handlers" }
] as const;

export const MINIATURE_TYPES = [
  { value: "character", label: "Character" },
  { value: "monster", label: "Monster" },
  { value: "npc", label: "NPC" },
  { value: "token", label: "Token" }
] as const;

export const MINIATURE_SCALES = [
  { value: "25mm (1:1)", label: "25mm (1:1)" },
  { value: "28mm (1.12:1)", label: "28mm (1.12:1)" },
  { value: "32mm (1.28:1)", label: "32mm (1.28:1)" },
  { value: "custom", label: "Custom" }
] as const;

export const DECK_LAYOUTS = [
  { value: "10", label: "10 cards (recommended)" },
  { value: "7", label: "7 cards" },
  { value: "5", label: "5 cards" }
] as const;
