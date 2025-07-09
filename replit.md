# TTS Creator Studio

## Overview

TTS Creator Studio is a comprehensive web application designed for creating and managing Tabletop Simulator (TTS) content. It provides a suite of tools for script generation, deck building, miniature management, rules creation, and asynchronous game management. The application features a modern React frontend with a Node.js/Express backend, utilizing PostgreSQL for data persistence through Drizzle ORM.

## User Preferences

Preferred communication style: Simple, everyday language.
Image editing interface: Prefers intuitive click-and-drag controls over numerical inputs.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management
- **UI Framework**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **Build Tool**: Vite for fast development and optimized builds

### Backend Architecture
- **Runtime**: Node.js with TypeScript (ESM modules)
- **Framework**: Express.js for REST API endpoints
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **File Handling**: Multer for image uploads (5MB limit, image files only)
- **Session Management**: PostgreSQL-based session storage using connect-pg-simple

### Development Setup
- **Bundling**: ESBuild for server-side code bundling
- **Development Server**: Vite dev server with HMR integration
- **Database Provider**: Neon Database (@neondatabase/serverless)

## Key Components

### Tool Modules
1. **Script Generator**: Lua script templates and code generation for TTS objects
2. **Deck Builder**: Card deck creation with image processing and layout management
3. **Miniature Manager**: Image editing and metadata management for custom miniatures
4. **Rules Generator**: Template-based rule creation with export capabilities
5. **Async Tools**: Turn tracking and game state management for asynchronous gameplay
6. **Game Wizard**: AI-powered complete game generation with intuitive drag-and-drop image editing

### Database Schema
- **projects**: Main project storage with flexible JSON data field
- **scriptTemplates**: Reusable Lua script templates organized by category
- **deckCards**: Card management with image URLs and positioning
- **miniatures**: Miniature metadata with tags and type classification
- **gameSessions**: Game state tracking with player management and turn order

### API Layer
- RESTful endpoints for all CRUD operations
- File upload handling for images
- Comprehensive error handling and logging
- Request/response middleware for debugging

## Data Flow

1. **Client Requests**: React components use TanStack Query for data fetching
2. **API Processing**: Express routes handle business logic and validation
3. **Data Persistence**: Drizzle ORM manages PostgreSQL interactions
4. **File Storage**: Multer processes image uploads with validation
5. **Real-time Updates**: Query invalidation provides reactive UI updates

## External Dependencies

### Core Technologies
- **Database**: PostgreSQL (configured for Neon Database)
- **Image Processing**: Client-side image handling with file validation
- **UI Components**: Extensive Radix UI component library
- **Validation**: Zod schemas for type-safe data validation
- **Date Handling**: date-fns for date manipulation

### Development Tools
- **TypeScript**: Full type safety across frontend and backend
- **ESLint/Prettier**: Code quality and formatting (implied by setup)
- **Replit Integration**: Custom plugins for development environment

## Deployment Strategy

### Build Process
1. **Frontend Build**: Vite builds React application to `dist/public`
2. **Backend Bundle**: ESBuild compiles server code to `dist/index.js`
3. **Database Migration**: Drizzle Kit handles schema migrations

### Environment Configuration
- **Development**: NODE_ENV=development with Vite dev server integration
- **Production**: NODE_ENV=production with static file serving
- **Database**: DATABASE_URL environment variable required

### Hosting Requirements
- Node.js runtime environment
- PostgreSQL database access
- Static file serving capability
- Environment variable support

The application follows a monorepo structure with shared TypeScript types and schemas, enabling type safety across the full stack while maintaining clear separation of concerns between frontend and backend code.

## Recent Changes

- **January 2025**: Fixed project deletion and save progress functionality
  - Corrected API request format for project deletion
  - Added project ID tracking to prevent duplicate project creation
  - Implemented proper project updates instead of creating new entries
- **January 2025**: Enhanced image editing with drag-and-drop functionality
  - Replaced numerical crop/resize inputs with intuitive click-and-drag interface
  - Added visual crop selection overlay with real-time feedback
  - Improved user experience with crosshair cursor and selection display
- **January 2025**: Resolved image persistence issue in project saving
  - Fixed "PayloadTooLargeError" by optimizing base64 images with JPEG compression
  - Increased server request limits to handle larger image data
  - Added automatic project saving after crop/resize operations
  - Implemented Sharp library for actual image processing instead of mock operations
  - Compressed images to reduce storage size while maintaining quality
- **January 2025**: Integrated Steam Cloud for optimal Tabletop Simulator compatibility
  - Replaced Imgur with Steam Workshop API for native TTS integration
  - Added automatic Steam Cloud uploads for all generated and edited images
  - Implemented fallback to base64 when Steam API key is not configured
  - All AI-generated artwork now uploads to Steam Cloud for seamless TTS access
  - Crop and resize operations automatically upload results to Steam Workshop
  - User file uploads processed through Steam Cloud integration
  - Steam Cloud provides superior TTS compatibility since Steam owns both services
- **January 2025**: Enhanced asset-rule coherence with intelligent validation system
  - Improved AI game generation to create assets specifically referenced in rules
  - Added "Sync Assets with Rules" feature that regenerates cards, miniatures, and maps to match rule descriptions
  - Implemented asset alignment indicator showing how many components are mentioned in rules
  - Enhanced prompt engineering to ensure all generated components work together cohesively
  - Rules now specifically reference card names, miniature types, and map features by design
- **January 2025**: Implemented deck organization system with individual card artwork generation
  - Component lists now specify deck quantities and organize cards into logical deck folders
  - Rules generation creates comprehensive deck structures (Action Cards, Event Cards, etc.)
  - Each deck shows total card count and unique card types for better game balance
  - Individual artwork generation for each card organized by deck folders
  - Visual component list displays deck organization with quantity specifications
  - Automatic asset synchronization with deck-based component structure
- **January 2025**: Added dedicated scripting step to Game Wizard for automated TTS Lua script generation
  - New Step 4: "Generate Scripts" creates comprehensive TTS Lua scripts based on game rules
  - AI generates scripts that automate game setup, turn management, card mechanics, and victory conditions
  - Scripts include proper TTS API usage with modular, well-commented, production-ready code
  - Copy-to-clipboard functionality for easy script integration into Tabletop Simulator
  - Progress tracking updated to 5-step workflow with script generation completion indicator
  - Complete automation of game mechanics described in rules into executable TTS scripts
- **January 2025**: Implemented comprehensive TTS plugin export system for complete game packaging
  - Single-click export button downloads complete TTS plugin package as structured JSON
  - Package includes game data, rules document, installation guide, and all asset URLs
  - Separate global script file for easy copy-paste into Tabletop Simulator
  - Organized component mapping with artwork URLs for cards, miniatures, and maps
  - Export preview shows package contents including script size and asset counts
  - Complete documentation with setup instructions and TTS integration guide
  - Proper filename formatting and download success feedback with component statistics
- **January 2025**: Added Steam Workshop direct upload integration for seamless TTS mod publishing
  - One-click Steam Workshop upload button publishes complete games as TTS mods
  - Automatic Steam Workshop API integration with proper TTS app ID (286160)
  - Uploads as private mods by default with option to change visibility
  - Comprehensive mod descriptions with game details, components, and generated tags
  - Includes both Lua script and game data JSON files in workshop upload
  - Automatic Steam Workshop page opening after successful upload
  - Proper error handling for Steam API key configuration and upload failures
  - Steam Workshop integration info panel with upload status and mod structure details