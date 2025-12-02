# Visual Effects Feature Design

## Overview

This design document outlines the implementation of visual effects and score persistence for the Kiro Cars game. The feature adds particle-based visual feedback (yellow trail, explosions, sparkles, confetti), a speed boost mechanic, and score tracking with local storage persistence. All effects are implemented using a lightweight particle system that integrates with the existing game loop.

## Architecture

The visual effects system follows a modular particle-based architecture:

1. **Particle System**: A generic particle manager that handles creation, updating, and rendering of all particle effects
2. **Effect Generators**: Specialized functions that create particles with specific behaviors (trail, explosion, sparkle, confetti)
3. **Speed Boost Controller**: Input handler that modifies game speed based on up arrow key state
4. **Score Manager**: Handles score persistence using browser localStorage API

The architecture maintains separation of concerns while integrating seamlessly with the existing game loop's update/draw cycle.

## Components and Interfaces

### Particle Class

```javascript
class Particle {
  constructor(x, y, vx, vy, color, size, lifetime, fadeRate)
  update(deltaTime)
  draw(ctx)
  isDead()
}
```

Properties:

- Position (x, y)
- Velocity (vx, vy)
- Visual properties (color, size, opacity)
- Lifetime tracking (age, maxLifetime, fadeRate)

### ParticleSystem Class

```javascript
class ParticleSystem {
  constructor()
  addParticle(particle)
  update(deltaTime)
  draw(ctx)
  createTrailParticle(x, y, intensity)
  createExplosion(x, y)
  createSparkles(x, y)
  createConfetti()
}
```

Responsibilities:

- Maintain array of active particles
- Update all particles each frame
- Remove dead particles
- Provide factory methods for different effect types

### ScoreManager Module

```javascript
const ScoreManager = {
  saveScore(score)
  getHighScore()
  isNewHighScore(score)
  updateHighScore(score)
}
```

Uses localStorage with key: `kiroCarHighScore`

### Speed Boost Controller

Integrated into existing input handling:

- Tracks up arrow key state
- Modifies `currentSpeed` variable
- Maintains `boostSpeed` multiplier (e.g., 1.5x base speed)
- Returns to base speed on key release

## Data Models

### Particle Data Structure

```javascript
{
  x: number,           // X position
  y: number,           // Y position
  vx: number,          // X velocity
  vy: number,          // Y velocity
  color: string,       // CSS color
  size: number,        // Particle radius
  opacity: number,     // 0-1 transparency
  age: number,         // Current age in ms
  lifetime: number,    // Max lifetime in ms
  fadeRate: number     // Opacity decrease per ms
}
```

### Trail Particle Configuration

```javascript
{
  color: '#FFFF00',           // Yellow
  size: 3-8 (varies by speed),
  lifetime: 300-600ms,
  velocity: minimal (slight spread),
  spawnRate: every 16ms (60fps)
}
```

### Explosion Particle Configuration

```javascript
{
  color: ['#FF0000', '#FF6600', '#FFAA00'], // Red/orange gradient
  size: 4-10,
  lifetime: 500-800ms,
  velocity: radial outward (speed: 2-5),
  count: 20-30 particles
}
```

### Sparkle Particle Configuration

```javascript
{
  color: ['#00FF00', '#00FFAA', '#FFFF00'], // Green/yellow
  size: 3-6,
  lifetime: 400-600ms,
  velocity: upward + slight spread (vy: -2 to -4),
  count: 10-15 particles
}
```

### Confetti Particle Configuration

```javascript
{
  color: ['#790ECB', '#00FF00', '#FFFF00', '#FF00FF', '#00FFFF'], // Colorful
  size: 4-8,
  lifetime: 2000-3000ms,
  velocity: downward with gravity (vy: 1-3, gravity: 0.1),
  rotation: random spin,
  count: 50-80 particles,
  spawnArea: top of screen, spread across width
}
```

### Score Storage Schema

```javascript
localStorage: {
  'kiroCarHighScore': number  // Integer score value
}
```

## Correctness Properties

_A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees._

### Property 1: Trail particles follow car position

_For any_ game frame where the Kiro Car is active, the most recently created trail particle should be positioned at or near the car's current coordinates (within a small tolerance for timing).

**Validates: Requirements 1.1, 1.2**

### Property 2: Speed boost increases game speed

_For any_ game state where the up arrow key is pressed, the current game speed should be greater than the base speed for that time.

**Validates: Requirements 2.1, 2.5**

### Property 3: Speed returns to base on key release

_For any_ game state where the up arrow key is released after being pressed, the current game speed should equal the current base speed (accounting for time-based speed increases).

**Validates: Requirements 2.2**

### Property 4: Trail intensity correlates with speed

_For any_ two game states with different speeds, the state with higher speed should have more trail particles active or larger trail particles.

**Validates: Requirements 1.3, 2.4**

### Property 5: Collision triggers explosion

_For any_ collision between the Kiro Car and a red square, an explosion effect should be created at the collision coordinates.

**Validates: Requirements 3.1**

### Property 6: Collection triggers sparkles

_For any_ successful collection of a green circle, a sparkle effect should be created at the collection coordinates.

**Validates: Requirements 4.1**

### Property 7: Particles have finite lifetime

_For any_ particle created by the system, it should be removed from the active particles array after its lifetime expires.

**Validates: Requirements 3.3, 3.4, 4.3, 4.4**

### Property 8: High score persistence

_For any_ game session, if a score is saved to local storage, then loading the high score in a subsequent session should return the same value.

**Validates: Requirements 5.1, 5.2**

### Property 9: High score updates correctly

_For any_ final score that exceeds the stored high score, the stored high score should be updated to match the final score.

**Validates: Requirements 5.3**

### Property 10: New high score triggers confetti

_For any_ game over state where the final score exceeds the previous high score, a confetti effect should be triggered.

**Validates: Requirements 6.1**

### Property 11: Gameplay continues during effects

_For any_ active particle effect (sparkles, trail), the game state should continue to update normally including collision detection and score tracking.

**Validates: Requirements 2.3, 4.5**

## Error Handling

### Local Storage Errors

- **Quota Exceeded**: Gracefully handle storage quota errors by continuing without persistence
- **Disabled Storage**: Check for localStorage availability before attempting read/write
- **Corrupted Data**: Validate loaded high score is a valid number, default to 0 if invalid

### Particle System Errors

- **Memory Management**: Limit maximum active particles (e.g., 500) to prevent performance degradation
- **Invalid Particle Data**: Validate particle properties before creation, skip invalid particles
- **Canvas Context Loss**: Check for valid canvas context before drawing particles

### Speed Boost Edge Cases

- **Multiple Key Presses**: Debounce or handle multiple simultaneous up arrow presses
- **Game State Transitions**: Reset speed boost state when transitioning to game over or start screens
- **Speed Overflow**: Cap maximum speed to prevent game becoming unplayable

## Testing Strategy

### Unit Testing

We will use minimal unit tests focused on critical logic:

1. **ScoreManager Tests**:

   - Test saving and loading scores from localStorage
   - Test high score comparison logic
   - Test handling of missing/invalid localStorage data

2. **Particle Lifecycle Tests**:

   - Test particle creation with valid parameters
   - Test particle death condition (lifetime expired)
   - Test particle update logic

3. **Speed Boost Tests**:
   - Test speed modification on key press
   - Test speed restoration on key release

### Property-Based Testing

We will use **fast-check** (JavaScript property-based testing library) to verify universal properties. Each property test will run a minimum of 100 iterations.

Property tests will be tagged with comments in this format:
`// Feature: visual-effects, Property {number}: {property_text}`

1. **Property 1 Test**: Generate random car positions and verify trail particles spawn near those positions
2. **Property 2 Test**: Generate random game states with boost active and verify speed > base speed
3. **Property 3 Test**: Generate random game states and verify speed equals base speed when boost inactive
4. **Property 4 Test**: Generate pairs of speed values and verify higher speed produces more/larger trail particles
5. **Property 7 Test**: Generate random particles with various lifetimes and verify they are removed after expiration
6. **Property 8 Test**: Generate random score values, save them, and verify they can be loaded correctly
7. **Property 9 Test**: Generate random score pairs where new score > old score and verify high score updates

### Integration Testing

- Test complete game flow with all effects active
- Test particle system performance with multiple simultaneous effects
- Test score persistence across page reloads
- Test visual rendering of all particle effects

### Manual Testing

- Visual verification of particle effects appearance
- Gameplay feel testing for speed boost mechanic
- Confetti celebration timing and visual impact
- High score display positioning and readability

## Implementation Notes

### Performance Considerations

- Use object pooling for particles to reduce garbage collection
- Limit particle count per effect to maintain 60 FPS
- Use requestAnimationFrame for smooth animations
- Batch particle rendering calls

### Visual Polish

- Use easing functions for particle motion (ease-out for explosions)
- Add slight randomness to particle properties for organic feel
- Ensure particle colors match Kiro brand palette where appropriate
- Layer particles correctly (trail behind car, explosions/sparkles in front)

### Browser Compatibility

- Check for localStorage support before use
- Use fallback rendering if canvas features unavailable
- Test on Chrome, Firefox, Safari, Edge

### Future Enhancements

- Sound effects for collisions and collections
- Particle texture support for more detailed effects
- Combo multiplier system with enhanced visual feedback
- Leaderboard with multiple score entries
  _A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees._

### Property 1: Trail particles follow car position

_For any_ game frame where the Kiro Car is active, the most recently created trail particle should be positioned at or near the car's current coordinates (within a small tolerance for timing).

**Validates: Requirements 1.2**

### Property 2: Speed boost increases game speed

_For any_ game state where the up arrow key is pressed and held, the current game speed should be greater than the base speed for that time.

**Validates: Requirements 2.1, 2.5**

### Property 3: Speed returns to base on key release

_For any_ game state where the up arrow key is released after being pressed, the current game speed should equal the current base speed (accounting for time-based speed increases).

**Validates: Requirements 2.2**

### Property 4: Trail intensity correlates with speed

_For any_ two game states with different speeds, the state with higher speed should have more trail particles active or larger trail particles.

**Validates: Requirements 1.3, 1.4, 2.4**

### Property 5: Collision triggers explosion

_For any_ collision between the Kiro Car and a red square, an explosion effect should be created at the collision coordinates with particles radiating outward.

**Validates: Requirements 3.1, 3.2**

### Property 6: Collection triggers sparkles

_For any_ successful collection of a green circle, a sparkle effect should be created at the collection coordinates with particles having upward velocity and bright colors.

**Validates: Requirements 4.1, 4.2**

### Property 7: Particles have finite lifetime and fade

_For any_ particle created by the system, it should decrease in opacity over time and be removed from the active particles array after its lifetime expires.

**Validates: Requirements 3.3, 3.4, 4.3, 4.4**

### Property 8: Score persistence round trip

_For any_ score value saved to local storage, loading the high score in a subsequent session should return the same value.

**Validates: Requirements 5.1, 5.2**

### Property 9: High score updates correctly

_For any_ final score that exceeds the stored high score, the stored high score should be updated to match the final score.

**Validates: Requirements 5.3**

### Property 10: New high score triggers confetti

_For any_ game over state where the final score exceeds the previous high score, a confetti effect should be triggered with colorful particles falling from the top of the screen.

**Validates: Requirements 6.1, 6.2**

### Property 11: Confetti particles have gravity

_For any_ confetti particle created, it should have downward motion with increasing velocity over time (gravity effect) and decreasing opacity.

**Validates: Requirements 6.3**

### Property 12: Gameplay continues during effects

_For any_ active particle effect (sparkles, trail, confetti), the game state should continue to update normally including collision detection, score tracking, and allowing game restart.

**Validates: Requirements 2.3, 4.5, 6.5**
