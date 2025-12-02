# Implementation Plan

- [x] 1. Implement particle system foundation

  - Create Particle class with position, velocity, color, size, opacity, and lifetime properties
  - Create ParticleSystem class to manage particle array, update loop, and rendering
  - Integrate particle system into existing game loop (update and draw calls)
  - _Requirements: 3.3, 3.4, 4.3, 4.4_

- [x] 2. Add yellow trail effect behind Kiro Car

  - Implement trail particle spawning in ParticleSystem (createTrailParticle method)
  - Spawn trail particles every frame at car's current position
  - Configure trail particles with yellow color, small size, and short lifetime (300-600ms)
  - Make trail intensity vary based on current game speed
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 3. Implement speed boost mechanic with up arrow key

  - Add up arrow key tracking to input handling system
  - Increase currentSpeed when up arrow is pressed (e.g., 1.5x multiplier)
  - Return speed to base speed when up arrow is released
  - Enhance trail effect when speed boost is active (more particles or larger size)
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [ ] 4. Add explosion effect on red square collision

  - Implement explosion particle generator in ParticleSystem (createExplosion method)
  - Trigger explosion at collision point when car hits red square
  - Create 20-30 particles with red/orange colors radiating outward
  - Configure particles with outward velocity and 500-800ms lifetime
  - _Requirements: 3.1, 3.2_

- [ ] 5. Add sparkle effect on green circle collection

  - Implement sparkle particle generator in ParticleSystem (createSparkles method)
  - Trigger sparkles at collection point when car collects green circle
  - Create 10-15 particles with green/yellow colors moving upward
  - Configure particles with upward velocity and 400-600ms lifetime
  - _Requirements: 4.1, 4.2, 4.5_

- [ ] 6. Implement score persistence with localStorage

  - Create ScoreManager module with saveScore, getHighScore, and isNewHighScore methods
  - Save final score to localStorage when game ends
  - Load and display high score on game start
  - Update high score when current score exceeds it
  - Handle edge cases (missing localStorage, invalid data, quota exceeded)
  - Display high score on UI (add to HTML/canvas overlay)
  - _Requirements: 5.1, 5.2, 5.3, 5.5_

- [ ] 7. Add confetti celebration for new high scores
  - Implement confetti particle generator in ParticleSystem (createConfetti method)
  - Trigger confetti effect when final score exceeds previous high score
  - Create 50-80 colorful particles spawning across top of screen
  - Configure particles with downward velocity, gravity, rotation, and 2-3 second lifetime
  - Display "New High Score!" message on game over screen when confetti plays
  - Ensure game restart works normally during confetti animation
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
