# Project Structure

```
.
├── index.html          # Main HTML file with Tailwind CSS setup
├── game.js             # All game logic, rendering, and state management
├── Kiro Logo.png       # Game sprite (car/player character)
├── .kiro/
│   └── steering/       # AI assistant guidance files
└── .vscode/            # VS Code configuration
```

## Code Organization

### index.html

- Tailwind CSS configuration with Kiro brand colors
- Canvas element setup (400x600px)
- Score display overlay
- Instructions text

### game.js

Single-file architecture with clear sections:

1. **Constants** - Canvas dimensions, game object sizes, timing values
2. **Game State** - Current lane, score, speed, animation state
3. **Classes** - `Snack` class for collectibles/obstacles
4. **Input Handling** - Keyboard (arrows/WASD) and click events
5. **Game Functions** - Start, restart, scoring, spawning
6. **Rendering** - Road, car, snacks, UI overlays
7. **Game Loop** - Update and draw cycle using `requestAnimationFrame`

## Conventions

- Constants use SCREAMING_SNAKE_CASE
- Functions use camelCase
- Game states: `'start'`, `'playing'`, `'gameOver'`
- Coordinate system: (0,0) at top-left, Y increases downward
- All measurements in pixels
- 60 FPS target frame rate
