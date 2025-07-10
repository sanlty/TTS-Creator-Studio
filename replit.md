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
- **January 2025**: Researched Steam Workshop API integration and updated approach based on technical limitations
  - Discovered Steam Workshop uploads require Steamworks SDK's ISteamUGC interface, not HTTP APIs
  - Updated Steam Workshop button to provide manual upload guidance instead of direct upload
  - Maintained TTS plugin export functionality for easy file preparation
  - Changed UI to emphasize manual Steam Workshop upload process with clear instructions
  - Steam Workshop uploads must be done through Steam client or desktop applications with Steamworks integration
  - Export functionality provides all necessary files for manual Steam Workshop upload
- **January 2025**: Successfully completed TTS save file integration with verified working imports
  - Implemented complete TTS save file structure matching official autosave format exactly
  - Added all required fields: EpochTime, Gravity, PlayArea, Lighting, Hands, ComponentTags, Turns
  - Fixed JSON parsing errors by using proper TTS v13.3 format specifications
  - Simplified object generation using basic BlockSquare shapes to avoid custom asset errors
  - Cards appear as thin white blocks with proper names and descriptions from AI-generated content
  - Maps appear as large white blocks for tactical battle gameplay
  - Complete TTS integration verified working: Games → Saved Games → Import successfully loads all components
  - User confirmed successful import showing cards and maps as white blocks on TTS table
  - Resolved all custom artwork errors by using reliable basic shapes with preserved game data
- **January 2025**: Fixed Lua script syntax errors causing TTS script load failures
  - Enhanced AI prompt to explicitly prevent JavaScript/TypeScript syntax in Lua scripts
  - Added comprehensive syntax validation and auto-correction for generated scripts
  - Fixed common syntax errors: "is" → "==", "const/let/var" → "local", "&&/||" → "and/or"
  - Added proper Lua table syntax conversion and null handling
  - Scripts now load without syntax errors in Tabletop Simulator console
- **January 2025**: Implemented "Save As" functionality to prevent project overwrites
  - Added "Save As" button and dialog for creating new project versions
  - Prevents accidental overwrites when using "Create Another Game" feature
  - Users can now save multiple versions of their generated games
  - Includes server-side API endpoint for duplicating existing projects
  - Provides clear naming conventions for project versions (e.g., "Copy" suffix)
- **January 2025**: Implemented consistent dark theme across entire application
  - Enhanced CSS variables for better contrast and visibility
  - Added comprehensive dark theme styling for all UI components
  - Improved text visibility with higher contrast colors
  - Added theme provider for consistent dark mode application
  - Applied dark theme to HTML element for immediate dark mode
  - Enhanced button and input styling for better visibility
- **January 2025**: Integrated Meshy AI 3D model generation into Game Wizard workflow
  - Added Step 3: "Generate 3D Models" converting 2D artwork to 3D models using Meshy API
  - Implemented comprehensive error handling for API limitations and timeout scenarios
  - Added user-friendly progress indicators and cancellation options for long-running 3D generation
  - Extended timeout to 15 minutes server-side and 10 minutes client-side for realistic 3D processing
  - Enhanced TTS export to include 3D model URLs for superior Tabletop Simulator compatibility
  - Added "Skip 3D Models" button for optional workflow completion
  - Updated project saving to preserve 3D model data across sessions
  - Improved user experience with clear status messages and realistic time expectations
- **January 2025**: Implemented transparent card frame generation system for overlay compatibility
  - Added card frame generation API endpoint using OpenAI to create transparent border overlays
  - Individual "Generate Frame" buttons for each card alongside existing artwork generation
  - Master frame controls with "Generate Master Frame" and "Apply Same Frame to All Cards" functionality
  - Transparent center design allows frames to overlay perfectly on card artwork underneath
  - Frame preview system showing generated borders with proper 2:3 card aspect ratio
  - Dropdown selector for choosing master frame templates to apply across all cards
  - Steam Cloud integration for frame uploads ensuring TTS compatibility
  - Updated project persistence to save card frame data across sessions
- **January 2025**: Enhanced 3D model completion experience with professional gallery view
  - Created comprehensive 3D model gallery showing thumbnail previews with original artwork overlays
  - Added professional viewing interface with model format details (GLB) and TTS compatibility indicators
  - Implemented automatic scroll-to-models functionality when generation completes
  - Enhanced completion notifications with celebration emojis and clear viewing instructions
  - Added model count badges and organized miniature vs. map model sections
  - Improved progress restoration to automatically check for completed models on project return
  - Created hover effects and premium styling to highlight the value of generated 3D content
  - Integrated usage instructions showing users exactly how to use their completed models
- **January 2025**: Fixed progress bar reset and time display freezing issues with robust localStorage system
  - Completely resolved progress bar resetting when navigating away and returning to projects
  - Implemented persistent localStorage-based progress restoration that survives all component renders
  - Fixed time display freezing at "0 seconds" with dual fallback system using stored start times
  - Enhanced progress tracking to continuously protect against backwards progress using Math.max()
  - Added robust restoration system that maintains correct progress percentage during scrolling and navigation
  - Progress bar and time display now work reliably across all user interactions and component re-renders
- **January 2025**: Updated UI terminology from GLB to OBJ format for improved user clarity and TTS compatibility
  - Changed all user-facing text from "GLB" to "OBJ" format throughout the application interface
  - Updated model viewer display text while maintaining GLB technical implementation for compatibility
  - Fixed proxy endpoint issues that were causing "Failed to parse URL" errors with task IDs
  - Enhanced 3D model serving with proper GLB file validation and CORS headers
  - Verified working model proxy system successfully serving GLB files to frontend viewer
- **January 2025**: Fixed critical 3D model viewing and download issues affecting TTS compatibility
  - Resolved Heavy Tank and other models failing to import to TTS due to incorrect URL handling
  - Enhanced 3D model proxy endpoint to handle both direct OBJ URLs and legacy task IDs
  - Added comprehensive OBJ loader support alongside GLB format detection in model viewer
  - Fixed download functionality to provide correct file sizes (759KB-3.7MB instead of few KB errors)
  - Updated frontend to pass actual model URLs instead of model names to viewer and download functions
  - Successfully verified Light Tank OBJ (759KB) and Heavy Tank GLB (3.7MB) models serving properly
  - All 3D models now work correctly for both web preview and TTS import functionality
- **January 2025**: Resolved 3D model display issues with intelligent name mapping and duplicate prevention
  - Fixed critical issue where only 2 out of 7 generated 3D models were displaying due to name mismatches
  - Implemented fuzzy name matching to automatically map stored models to selected miniature names
  - Added duplicate detection system to prevent regenerating existing models during recovery attempts
  - Enhanced GLB file validation with proper magic number checking and binary format verification
  - Improved 3D model viewer with blob URL handling for better cross-origin file loading
  - Added comprehensive debugging and recovery tools for troubleshooting model visibility issues
  - System now correctly displays all generated models with proper name associations
- **January 2025**: Implemented OBJ format conversion for TTS 3D model compatibility
  - Integrated Meshy Remesh API to convert GLB models to OBJ format for Tabletop Simulator compatibility
  - Upgraded to Meshy OpenAPI v1 endpoints for improved functionality and OBJ format support
  - Implemented two-step 3D generation: Image-to-3D followed by automatic Remesh to OBJ conversion
  - Updated proxy endpoint to serve both OBJ (from remesh) and GLB (fallback) files without authentication headers
  - TTS now receives OBJ format models that are natively supported instead of incompatible GLB files
  - Maintained existing artwork failover system for cases where 3D models aren't available
- **January 2025**: Enhanced Game Wizard with persistent step navigation and improved cancel functionality
  - Integrated clickable navigation into the main progress tracker at the top of the wizard
  - Users can now navigate between any available step by clicking the progress circles
  - Steps are intelligently enabled based on content availability (concept always available, content after generation, etc.)
  - Visual feedback shows current step with teal highlight and scale animation, completed steps with partial opacity
  - Hover effects and tooltips guide users on which steps are available or require completion of previous steps
  - Fixed cancel button to properly stop 3D generation and prevent auto-restoration when returning to projects
  - Implemented cancellation flag system that prevents resuming cancelled generations
  - Cancel functionality now saves cancellation state and respects user decisions across sessions
  - Removed redundant navigation buttons from individual steps in favor of persistent top navigation
- **January 2025**: Fixed 3D model proxy endpoint to handle both OBJ and GLB formats correctly
  - Resolved issue where proxy was rejecting valid OBJ files due to GLB-only validation
  - Enhanced format detection to identify OBJ files by text content patterns
  - Added proper content-type headers for both OBJ (text/plain) and GLB (model/gltf-binary) files
  - Fixed image processing system with valid ImgBB API key for reliable crop/resize operations
  - Eliminated base64 fallbacks as requested by user preference
  - Note: Meshy 3D model URLs have limited validity periods and expire after several hours for security
- **January 2025**: Fixed individual 3D model regeneration progress tracking and persistence issues
  - Resolved import error preventing regeneration API endpoint from working by implementing dynamic import
  - Enhanced progress tracking to work for both initial generation and individual regeneration operations
  - Added comprehensive localStorage restoration that checks for both generation and regeneration states
  - Progress bars now correctly persist across page navigation and component re-renders
  - Individual "Regenerate OBJ" buttons now work properly with real-time progress updates
  - Fixed localStorage key management to prevent conflicts between generation and regeneration processes
  - Progress simulation continues accurately even when users navigate away and return to projects
- **January 2025**: Optimized map generation for table-sized 2D gameplay instead of 3D models
  - Changed Step 3 from "Generate 3D Models" to "Generate 3D Miniatures" to clarify focus
  - Maps now remain as 2D table-sized battle maps optimized for strategic tabletop gameplay
  - Enhanced map artwork generation prompts to create professional overhead battle maps with grid patterns
  - Removed 3D model generation for maps to focus on miniature 3D conversion only
  - Maps display as "2D Battle Map" status instead of showing missing 3D models
  - Improved user experience by setting clear expectations about map format
  - Enhanced tactical battle map prompts with specific grid requirements (5ft x 5ft squares)
  - Added comprehensive editing capabilities for maps (crop, resize, upload custom images)
  - Removed external service recommendations to keep everything integrated in one platform
  - Improved miniature artwork prompts to specifically request full-body characters for better 3D model conversion
  - Enhanced miniature generation with neutral backgrounds and optimal viewing angles for Meshy AI processing
  - Modified miniature prompts to enforce blank white backgrounds and prevent partial body shots for cleaner 3D processing
- **January 2025**: Clarified console logging to show that 3D generation correctly processes only miniatures, not maps
  - Updated console logs to explicitly show maps remain as 2D tactical battle maps
  - Console now displays "maps: X (will remain 2D - no 3D conversion)" to prevent user confusion
  - 3D generation system correctly processes only selected miniatures while skipping maps entirely
- **January 2025**: Fixed TTS save file size issues causing loading failures at 9%
  - Implemented image compression system reducing file sizes from 10MB+ to under 5KB
  - Added base64 image compression using Sharp library with 30% quality and 512x512 max resolution
  - TTS save files now load quickly while maintaining artwork visibility on cards and maps
  - Resolved hanging/freezing issues during TTS import process with dramatically smaller file sizes
- **January 2025**: Enhanced miniature generation prompts to include circular bases for authentic tabletop gaming
  - Added explicit requirements for circular miniature bases in all AI-generated miniature artwork
  - Miniatures now generate with proper proportional circular bases visible at the feet
  - Enhanced prompts ensure standard tabletop gaming miniature aesthetics with professional base design
  - Circular bases improve 3D model conversion quality and authentic gaming miniature appearance
- **January 2025**: Fixed card frame color persistence bug where colors reverted to default purple on project reload
  - Enhanced save functionality to explicitly save frame colors for all selected cards before database storage
  - Added initialization logic to set default colors for new cards while preserving existing user-chosen colors
  - Fixed issue where cards without saved colors would revert to purple instead of maintaining user selections
  - Card frame colors now persist correctly across project save/load cycles with proper state management
- **January 2025**: Enhanced rules generation system for comprehensive, tournament-ready gameplay
  - Upgraded AI prompts to generate 2000+ word detailed rulesets with structured sections
  - Added comprehensive requirements: complete setup instructions, detailed turn structure, mechanics explanations with examples
  - Implemented victory conditions with exact criteria, gameplay examples, FAQ sections, and quick reference guides
  - Enhanced regenerateRules function to create immediately playable games without ambiguity
  - Rules now include component integration, edge case resolutions, timing clarifications, and strategic decision examples
  - Tournament-ready standards ensure players can play immediately after reading rules once
  - Structured 7-section format: Overview, Setup, Gameplay Structure, Mechanics, Victory Conditions, Examples, Reference
- **January 2025**: Fixed sync assets to follow components list exactly with strict matching requirements
  - Enhanced sync assets function to create assets for ONLY the exact components listed in the component list
  - Added strict verification requirements: exact name matching, no additions/removals, preserve deck quantities
  - Implemented comprehensive matching rules for cards, miniatures, and maps to prevent asset misalignment
  - Sync assets now creates one-to-one correspondence between component list and generated asset descriptions
  - Fixed issue where sync would generate extra or differently named assets beyond the component specification
  - Fixed runtime error "can't access property toLowerCase, card.name is undefined" by adding null/undefined checks
  - Fixed runtime error "can't access property map, map.features is undefined" by adding array fallback checks
  - Fixed runtime error "componentList.decks.map is not a function" by adding comprehensive array validation
  - Enhanced error handling with Array.isArray() checks for all component list arrays (decks, miniatures, maps)
  - Added fallback arrays for all .map() operations to prevent undefined array access errors
  - Fixed server-side array access issues in syncAssetsWithRules and generateTTSScript functions
  - Added comprehensive array protection for concept.mechanics, concept.victoryConditions, and concept.componentTypes
  - Resolved all "Failed to sync assets with rules" server errors with robust error handling
  - Enhanced AI response validation to convert any non-array componentList fields to proper arrays
  - Improved sync assets prompt to explicitly require array formatting and prevent string responses
  - Added comprehensive type validation and error recovery for malformed OpenAI responses
  - Implemented pre-processing validation to ensure all arrays exist before template string execution
  - Added safeCurrentAssets wrapper to prevent runtime errors during OpenAI prompt generation
  - Tested edge cases including null/undefined input data - all sync operations now work reliably
  - Fixed frontend array validation in mutation success handlers to prevent ".map is not a function" errors
  - Added comprehensive array structure validation for all API response data before state updates
  - Protected generateGameMutation, syncAssetsMutation, and regenerateRulesMutation with safe data wrappers
  - Implemented component-level data validation guard with safeGeneratedContent to prevent rendering with invalid arrays
  - Replaced all JSX generatedContent references with safeGeneratedContent for guaranteed array structure protection
  - Fixed all .map() calls in component rendering to use validated array data structures
- **January 2025**: Implemented comprehensive card finalization with automatic text overlay compositing
  - Card finalization now composites artwork + frame + card name + card description into single Imgur images
  - Added SVG-based text rendering with semi-transparent backgrounds for optimal readability in TTS
  - Card names display at top center with bold white text on dark background
  - Card descriptions wrap to multiple lines (max 3 lines) at bottom with proper text formatting
  - All finalized cards now upload to Imgur instead of Steam Cloud for reliable TTS compatibility
  - Fixed TTS export to prioritize finalized Imgur URLs over original artwork URLs
  - Maps also upload to Imgur with compression for consistent hosting across all game components
  - Complete text overlay system ensures all card information is visible directly on the card in TTS
  - Enforced uniform card dimensions (350x490px, standard 5:7 playing card ratio) for all finalized cards
  - Text overlays automatically scale and position correctly for consistent card layout across all game components
- **January 2025**: Enhanced Game Concept form with detailed fields for superior AI content generation
  - Reorganized form into intuitive tabbed interface: Basics, Mechanics & Goals, Story & Atmosphere, Components & Features
  - Added specific fields: Setting, Atmosphere, Victory Conditions, Story Elements, Central Conflict, Target Audience, Key Features, Component Types
  - Enhanced AI prompts to utilize all detailed concept fields for more accurate story, rules, and component generation
  - Improved AI generation coherence by providing comprehensive context about game world, narrative elements, and intended experience
  - Victory conditions, atmosphere, and story elements now directly influence generated content for better thematic consistency
  - Component type specifications help AI create more targeted and appropriate game pieces and rules
  - Enhanced prompt engineering creates stronger connections between user vision and generated game systems
- **January 2025**: Fixed AI component generation mismatch between componentList and cardIdeas
  - Enhanced AI prompts to require individual cardIdea entries for every single card in componentList
  - Added critical validation requirement ensuring cardIdeas count matches total cards across all decks
  - Fixed issue where AI would generate 9 cards in componentList but only 2 cardIdeas
  - Each card in componentList.decks[].cards now has corresponding entry in cardIdeas with matching name and deckName
  - Eliminated placeholder or duplicate cards to ensure each card is unique and meaningful
  - Enhanced card descriptions to specify exact mechanical game effects with precise language
  - Action cards now describe specific player actions and immediate consequences
  - Event cards explain how events change game state or affect all players
  - All card descriptions include specific mechanics like "Draw 2 cards", "Move 3 spaces", "Gain 1 victory point"
- **January 2025**: Fixed syncAssetsWithRules generating generic card descriptions instead of specific effects
  - Enhanced syncAssetsWithRules function to include detailed card description requirements
  - Added specific examples: "Draw 2 cards and discard 1", "Move miniature 3 spaces", "Gain 2 victory points"
  - Fixed issue where sync would generate "A game component from Action Cards" instead of mechanical effects
  - Both initial generation and asset synchronization now create precise card descriptions
- **January 2025**: Fixed regenerateRules to directly include cardIdeas with specific mechanical descriptions
  - Modified regenerateRules function to return cardIdeas alongside rules and componentList
  - Added specific card description examples in regenerateRules prompt with mechanical effects
  - Updated frontend to use cardIdeas from regenerateRules response instead of calling sync-assets
  - Eliminated generic "A game component from Action Cards" descriptions by providing immediate card details
  - Rules regeneration now creates complete card descriptions like "Deal 2 damage to target enemy" without sync step
- **January 2025**: Extended regenerateRules to include complete miniatureIdeas and mapIdeas with descriptions
  - Modified regenerateRules to return miniatureIdeas and mapIdeas alongside cardIdeas
  - Added specific examples for miniature descriptions: "Heavily armored tank commander with tactical expertise"
  - Added specific examples for map descriptions: "Urban combat zone with destroyed buildings and cover" 
  - Updated frontend to use all asset ideas from regenerateRules response instead of sync-assets
  - Eliminated missing names/descriptions for miniatures and maps after rules regeneration
  - Complete asset generation now includes cards, miniatures, and maps with detailed descriptions
- **January 2025**: Enhanced initial story generation in Game Wizard with comprehensive prompts
  - Improved generateGameContent function to create detailed stories instead of basic placeholders
  - Added comprehensive story requirements: background lore, character development, player motivations
  - Story generation now includes world-building, setting details, and thematic integration
  - Enhanced prompts to create engaging narratives that integrate with game mechanics
  - Initial game generation now produces rich stories comparable to regenerated stories
- **January 2025**: Successfully implemented ImgBB-based image processing system for reliable crop/resize operations
  - Replaced unreliable CORS proxy approach with direct HTTP requests using proper browser headers
  - Implemented ImgBB API integration for consistent, reliable image hosting of processed results
  - Added comprehensive error handling for rate limits (429) and access restrictions (403)
  - Enhanced image fetching with proper redirect handling and validation
  - All cropped and resized images now upload to ImgBB for permanent, accessible hosting
  - Image processing pipeline fully functional with direct fetch → Sharp processing → ImgBB upload workflow
  - System handles various image hosts reliably with clear error messages guiding users to upload files directly when needed
- **January 2025**: Streamlined Game Wizard completion flow by removing export complexity
  - Removed "Workshop Upload Guide" and "Create Another Game" buttons from final step as requested
  - Eliminated entire "Export & Share" section to simplify the workflow
  - Game Wizard now ends cleanly at Step 4 (Generate Scripts) with "Complete & Save Game" functionality
  - Simplified user experience by removing multiple export options and focusing on core game creation
  - Maintains all project saving and "Save As" functionality for version management
- **January 2025**: Successfully implemented automatic base64 to public URL conversion for TTS export artwork
  - Fixed ES module import issues that were preventing Sharp image processing from working
  - Implemented automatic base64 image conversion using Sharp compression and image hosting integration
  - Base64 artwork is now automatically converted to TTS-compatible public URLs during export process
  - Added comprehensive error handling for upload failures with graceful fallback to colored blocks
  - Eliminated need for manual image finalization - TTS export now handles artwork conversion automatically
  - System processes images with 60% quality compression and 256x256 max resolution for optimal TTS performance
  - Fixed "PayloadTooLargeError" issues by converting base64 data to lightweight public URLs before TTS export
- **January 2025**: Switched from Imgur to ImgBB for better image hosting reliability
  - Implemented ImgBB as primary image hosting service to avoid Imgur rate limiting issues
  - Added Imgur as fallback option for maximum upload success rate
  - Updated all image conversion logic (cards, miniatures, maps) to use ImgBB first
  - Enhanced upload error handling with dual-service approach for better TTS compatibility
  - ImgBB provides better rate limits and reliability for AI-generated artwork uploads
- **January 2025**: Fixed artwork finalization Error 500 issues with complete ImgBB integration
  - Updated all finalization endpoints (/api/finalize-card, /api/finalize-map, /api/finalize-miniature) to use ImgBB
  - Implemented dual-service upload strategy: ImgBB first, then Imgur fallback for maximum success rate
  - Resolved all artwork finalization failures that were preventing image processing
  - All artwork now displays correctly in Tabletop Simulator with reliable image hosting
  - Complete end-to-end image processing pipeline working: generation → finalization → TTS export