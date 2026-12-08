# Decodify — Fractured Reality

### A Cyberpunk Adventure & Dual-Reality Puzzle Platformer

**Developed by Team ROOTx**

---

## About the Project

**Decodify — Fractured Reality** is a 2D cyberpunk-inspired adventure and puzzle platformer where players explore a fractured digital world, overcome environmental challenges, and restore a corrupted system.

The story follows a digital agent trapped inside a fractured system. With guidance from NEXUS, an AI companion, the player must navigate through different security sectors, solve platforming challenges, and restore the system core.

The game's signature mechanic, **Reality Shift**, allows players to switch between Normal and Corrupted realities. Each reality changes the availability of specific platforms, creating opportunities for puzzle-solving and strategic movement.

The project focuses on responsive gameplay, creative level design, distinctive visual identity, and interactive game systems.

## Project Information

| Information | Details |
|---|---|
| Project Title | Decodify — Fractured Reality |
| Team Name | ROOTx |
| Genre | 2D Cyberpunk Platformer |
| Game Style | Dual-Reality Puzzle Adventure |
| Project Folder | `Decodify_Starter` |
| Game Engine | Phaser 3 |
| Programming Language | TypeScript |
| Build Tool | Vite |
| Testing Framework | Vitest |
| Repository | [Decodify — GitHub](https://github.com/topu-10j/Decodify_Starter) |

## Storyline

A digital agent becomes trapped inside a fractured computer system where different security sectors have been corrupted.

As the agent explores this unstable digital environment, the player encounters obstacles, hidden routes, dangerous traps, and platforms that exist in different realities.

NEXUS, an AI companion, provides guidance throughout the journey.

The ultimate objective is to navigate through the fractured dimensions, overcome the security challenges, and restore the system core.

## Core Gameplay Features

### 1. Reality Shift

Reality Shift is the signature gameplay mechanic of Decodify.

Players can switch between two different realities:

- **Normal Reality:** Represented by a cyan visual theme.
- **Corrupted Reality:** Represented by a violet/red visual theme.

Key characteristics:

- Press `Q` to switch between realities during gameplay.
- Phase-specific platforms become solid only in their corresponding reality.
- Inactive platforms display visual outlines.
- Neutral platforms remain available in both realities.
- Players must select the correct reality to navigate certain obstacles.

### 2. Cyber Dash

Cyber Dash provides a fast movement ability for navigating challenging sections.

- Press `Shift` to activate Cyber Dash.
- Dash speed: 600 px/s.
- Dash duration: 150ms.
- Cooldown: 900ms.
- Cyber Dash does not provide invincibility.

### 3. Phase Platforms

Phase platforms are connected to the Reality Shift mechanic.

Players must select the correct reality to make specific platforms physically accessible.

This creates platforming challenges that require timing, positioning, and strategic decisions.

### 4. Laser Traps

Laser traps introduce timing-based environmental hazards.

- Lasers provide a warning before activation.
- Warning duration: 350ms.
- Players must identify inactive intervals to cross safely.
- Active lasers remain dangerous, even when using Cyber Dash.

### 5. Moving Platforms

Moving platforms add additional movement and timing challenges throughout the levels.

Players must observe platform movement and coordinate their jumps carefully.

### 6. Coins and Collectibles

Coins are distributed throughout the levels.

Players can explore alternative routes and discover additional collectibles while progressing through the game.

### 7. NEXUS AI Hint System

NEXUS is an AI-powered companion designed to provide contextual gameplay guidance.

Players can request hints to understand obstacles and discover possible solutions.

Key capabilities:

- Context-aware gameplay hints.
- Level-specific guidance.
- AI-generated hint responses when the live service is available.
- Deterministic offline fallback hints.
- Context-based response caching.
- Protection against outdated responses.
- Request rate limiting.
- Timeout and error handling.

Players can request hints using the `H` key.

The game is designed to remain playable even when the AI service is unavailable.

## World 1 — Level Design

World 1 introduces the game's core mechanics and progressively increases the difficulty.

| Level | Name | Description |
|---|---|---|
| 1-1 | Boot Sequence | Introduces movement, basic platforming, and the Reality Shift mechanic. |
| 1-2 | Firewall District | Introduces more challenging movement, timing, and platforming obstacles. |
| 1-3 | Glitch Dimension | A new level featuring dual-reality platforming challenges and optional exploration routes. |
| 1-4 | Zero-Trust Vault | A challenging stage combining reality switching, timing, and precision platforming. |

### Level Design Details

**1-1: Boot Sequence**
- Starter level upgrade.
- Movement tutorial.
- Safe introduction to Reality Shift.
- Beginner-friendly challenges.

**1-2: Firewall District**
- Starter level upgrade.
- Timing-based challenges.
- Moving platforms and phase challenges.
- More advanced platforming.

**1-3: Glitch Dimension**
- New level design.
- Dual-reality platforming challenges.
- Safe switching opportunities.
- Optional secret coin route.

**1-4: Zero-Trust Vault**
- New level design.
- Combination of phase switching and precision platforming.
- Timing-based obstacles.
- Final escape and system restoration theme.

## Game Controls

| Key | Action |
|---|---|
| A / Left Arrow | Move Left |
| D / Right Arrow | Move Right |
| Space / Z / W / Up Arrow | Jump |
| S / Down Arrow | Drop Through One-Way Platforms |
| Q | Switch Reality During Gameplay |
| Shift | Cyber Dash |
| H | Request NEXUS Hint |
| Enter | Start / Advance |
| R | Restart Level |
| ESC / P | Pause Game |
| Q (While Paused) | Quit to Level Selection |
| U | Unlock All Levels (Judge/Debug Shortcut) |

Some advanced controls depend on the corresponding feature being enabled in the current build.

## User Interface & Visual Design

Decodify follows a cyberpunk-inspired visual direction.

### Visual Identity

- Dark navy backgrounds.
- Cyan Normal Reality.
- Violet/red Corrupted Reality.
- Amber collectible indicators.
- Clear environmental hazard visuals.
- Consistent pixel-art presentation.

### Game Interface

The project includes the following major interface scenes:

- **BootScene:** Handles initial loading and title presentation.
- **LevelSelectScene:** Allows players to select available levels.
- **HudScene:** Displays important gameplay information.
- **PauseScene:** Provides pause and resume functionality.
- **ResultScene:** Presents the results of a completed run.

The interface is designed to maintain a consistent visual identity throughout the gameplay experience.

## Technology Stack

| Technology | Purpose |
|---|---|
| Phaser 3 | 2D Game Framework |
| TypeScript | Game Development |
| Vite | Development Server and Build Tool |
| JSON | Level Definitions and Configuration |
| Vitest | Unit Testing |
| Node.js | Development Environment |
| npm | Package Management |
| Git & GitHub | Version Control and Collaboration |

## Project Structure

The project follows a modular structure to separate gameplay systems, scenes, level definitions, user interface components, and AI functionality.

```text
Decodify_Starter/
│
├── src/
│   ├── config/
│   ├── content/
│   ├── core/
│   ├── data/
│   ├── entities/
│   ├── levels/
│   │   ├── world1/
│   │   │   ├── 1-1.json
│   │   │   ├── 1-2.json
│   │   │   ├── 1-3.json
│   │   │   └── 1-4.json
│   │   └── worlds.ts
│   ├── scenes/
│   ├── systems/
│   ├── ui/
│   ├── utils/
│   ├── ai/
│   ├── main.ts
│   └── types.ts
│
├── public/
│   ├── assets/
│   └── audio/
│
├── scripts/
├── tests/
├── docs/
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── README.md
```

### Main Directories

| Directory | Responsibility |
|---|---|
| `src/entities/` | Game entities and interactive objects |
| `src/scenes/` | Game scenes and navigation |
| `src/systems/` | Gameplay systems and input management |
| `src/levels/` | Level definitions and world registration |
| `src/levels/world1/` | World 1 JSON level configurations |
| `src/ui/` | User interface components |
| `src/ai/` | AI-related functionality |
| `src/content/` | Entity and content registration |
| `src/core/` | Core game utilities and resources |
| `tests/` | Automated tests |
| `docs/` | Project documentation |

## Getting Started

Follow the instructions below to run Decodify locally.

### Prerequisites

Make sure you have installed:

- Node.js 22.12 or later
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/topu-10j/Decodify_Starter.git
```

### 2. Navigate to the Project Folder

```bash
cd Decodify_Starter
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Start the Development Server

```bash
npm run dev
```

Open the local development URL displayed in your terminal to access the game.

## Testing & Validation

Decodify uses Vitest and project validation scripts to help maintain code quality and gameplay reliability.

Run the following commands from the project root.

### Validate Level Definitions

```bash
npm run validate
```

### Type Checking

```bash
npm run typecheck
```

### Run Unit Tests

```bash
npm run test
```

### Build the Project

```bash
npm run build
```

### Run Complete Checks

```bash
npm run check
```

The final submission build should pass the complete project check without bypassing or weakening tests.

### Gameplay Testing Checklist

Important areas to verify:

- Player movement and jumping.
- Reality Shift in both directions.
- Phase platform collision behavior.
- Cyber Dash movement and cooldown.
- Laser warning and activation timing.
- Moving platform interactions.
- Coin collection.
- Level transitions and progression.
- Death and restart functionality.
- Pause and resume behavior.
- NEXUS online and offline hint behavior.
- HUD and result screen consistency.

## AI Integration & Reliability

The NEXUS system is designed with reliability and security in mind.

Important design considerations:

- AI requests should not block the main gameplay loop.
- Offline hints should remain available when the AI service fails.
- Requests should be rate-limited.
- Outdated responses should be ignored after level changes or restarts.
- AI responses should be validated before being displayed.
- No private API keys should be exposed in frontend code.
- Gameplay progression must not depend on an external AI service.

A secure server-side gateway is required for public live AI integration. Static frontend deployments should use offline hints unless a separately hosted gateway is configured.

## Team Members & Contributions

**Team ROOTx** consists of four members working collaboratively across gameplay engineering, world design, user experience, and AI systems.

### Jahid Hasan Topu — Core Game & Mechanics Engineering

Responsible for the core gameplay systems and technical integration.

Key responsibilities:

- Core gameplay systems and mechanics development.
- Reality Shift system and phase platform implementation.
- Player interaction and collision handling.
- Input management and game state integration.
- Core gameplay debugging and testing.
- Integration of different development components.
- Final technical integration and production readiness.

### Easin Farhad Rishad — Level & World Design

Responsible for level creation, world progression, gameplay layout, and documentation.

Key responsibilities:

- World 1 level design and development.
- Creation and configuration of level JSON definitions.
- Level registration and world progression.
- Platform layouts and obstacle placement.
- Gameplay flow and difficulty balancing.
- Optional collectible routes and exploration challenges.
- Level narrative and contextual hint information.
- Level validation and gameplay testing.
- Level walkthrough documentation.
- Project documentation and README preparation.

### Musa Kally Mullah — UI/UX, Art & Audio Engineering

Responsible for the visual presentation and overall player experience.

Key responsibilities:

- User interface and user experience design.
- Cyberpunk visual theme development.
- Title and level selection interfaces.
- HUD, pause, and result screen design.
- Player visuals and animation-related work.
- Background visuals and visual feedback.
- Audio and sound integration.
- Interface responsiveness and presentation improvements.

### F.M. Yasin — AI & Advanced Systems Engineering

Responsible for AI integration and advanced gameplay-related systems.

Key responsibilities:

- NEXUS contextual AI hint system.
- Runtime AI integration.
- Offline fallback hint functionality.
- AI request handling and response validation.
- Context-based caching and rate limiting.
- NPC dialogue-related functionality.
- Gameplay analytics and ranking-related systems.
- AI reliability and online/offline testing.

## Development Philosophy

Team ROOTx follows a collaborative development approach.

The project is organized into separate development areas to improve maintainability and reduce integration conflicts.

Key principles:

- Modular development.
- Clear ownership of project components.
- Independent feature development.
- Regular integration and testing.
- Consistent code quality.
- Reliable gameplay before additional features.
- No exposure of private credentials.
- Preservation of the original Decodify identity.

## Future Improvements

Potential areas for future development include:

- Additional worlds and stages.
- A fifth stage named SYSTEM ZERO.
- More advanced environmental hazards.
- Additional platforming mechanics.
- Guardian drone encounters.
- Expanded NEXUS interactions.
- Improved animations and visual effects.
- Additional collectibles and rewards.
- More advanced gameplay analytics.

These are potential improvements and are not all guaranteed to be included in the current release.

## Repository Information

**GitHub Repository:**
https://github.com/topu-10j/Decodify_Starter

**Project Folder:** `Decodify_Starter`

**Team:** ROOTx

## Conclusion

**Decodify — Fractured Reality** combines cyberpunk-inspired world design, dual-reality mechanics, challenging platforming, environmental hazards, and contextual AI assistance into a unique 2D gaming experience.

Through collaborative development, Team ROOTx aims to deliver a polished, engaging, and technically reliable game that demonstrates creativity, gameplay engineering, and teamwork.

---

**DECODIFY — FRACTURED REALITY**

*Built with dedication by Team ROOTx.*