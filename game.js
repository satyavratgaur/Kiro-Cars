const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const highScoreDisplay = document.getElementById('highScore');

// Audio elements
const backgroundMusic = document.getElementById('backgroundMusic');
const gameOverSound = document.getElementById('gameOverSound');
const muteButton = document.getElementById('muteButton');
let isMusicMuted = false;

// Set initial volume
backgroundMusic.volume = 0.5; // 50% volume
gameOverSound.volume = 0.7; // 70% volume for game over sound

// Game constants (recalculate based on canvas size)
let CANVAS_WIDTH = canvas.width;
let CANVAS_HEIGHT = canvas.height;
let CAR_SIZE = CANVAS_WIDTH / 6;
let SNACK_SIZE = CANVAS_WIDTH / 8;
let CAR_Y = CANVAS_HEIGHT - CANVAS_HEIGHT / 6;
let LANE_WIDTH = CANVAS_WIDTH / 2;
let LEFT_LANE_X = LANE_WIDTH / 2;
let RIGHT_LANE_X = LANE_WIDTH + LANE_WIDTH / 2;
const ANIMATION_DURATION = 100; // 0.1 seconds in ms
let SPAWN_DISTANCE = CANVAS_HEIGHT * 0.6; // Distance between snacks (proportional to height)
const SPEED_INCREASE_INTERVAL = 3000; // 3 seconds

// Function to update game constants when canvas resizes
function updateGameConstants() {
  CANVAS_WIDTH = canvas.width;
  CANVAS_HEIGHT = canvas.height;
  CAR_SIZE = CANVAS_WIDTH / 6;
  SNACK_SIZE = CANVAS_WIDTH / 8;
  CAR_Y = CANVAS_HEIGHT - CANVAS_HEIGHT / 6;
  LANE_WIDTH = CANVAS_WIDTH / 2;
  LEFT_LANE_X = LANE_WIDTH / 2;
  RIGHT_LANE_X = LANE_WIDTH + LANE_WIDTH / 2;
  SPAWN_DISTANCE = CANVAS_HEIGHT * 0.6;
}

// Set canvas to fill screen height and proportional width (with spacing)
function resizeCanvas() {
  const screenHeight = window.innerHeight;
  const screenWidth = window.innerWidth;

  // Leave 1/20 space from top and bottom
  const spacing = screenHeight / 20;
  const availableHeight = screenHeight - spacing * 2;

  // Make canvas fill available height, with width proportional (about 60% of height for a nice road width)
  canvas.height = availableHeight;
  canvas.width = Math.min(screenWidth, availableHeight * 0.6);

  // Update game constants after resize
  updateGameConstants();
}

// Initial resize
resizeCanvas();

// Resize on window resize
window.addEventListener('resize', resizeCanvas);

// Game state
let gameState = 'start'; // 'start', 'playing', 'exploding', 'gameOver'
let score = 0;
let currentLane = 'left'; // 'left' or 'right'
let targetLane = 'left';
let carX = LEFT_LANE_X;
let carY = CAR_Y; // Track car Y position for physics-based movement
let animationProgress = 0;
let isAnimating = false;
let snacks = [];
let baseSpeed = 2.5;
let currentSpeed = baseSpeed;
let lastSpawnY = SPAWN_DISTANCE; // Start ready to spawn immediately
let gameStartTime = 0;
let lastSpeedIncreaseTime = 0;
let isSpeedBoosting = false;
const SPEED_BOOST_MULTIPLIER = 1.5;
let explosionStartTime = 0;
const EXPLOSION_DURATION = 800; // Wait for explosion to complete (max lifetime)



// Particle System
class Particle {
  constructor(
    x,
    y,
    vx,
    vy,
    color,
    size,
    lifetime,
    fadeRate,
    gravity = 0,
    rotation = 0,
    rotationSpeed = 0
  ) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.opacity = 1;
    this.age = 0;
    this.lifetime = lifetime;
    this.fadeRate = fadeRate;
    this.gravity = gravity;
    this.rotation = rotation;
    this.rotationSpeed = rotationSpeed;
  }

  update(deltaTime) {
    this.x += this.vx;
    this.y += this.vy;

    // Apply gravity if present
    if (this.gravity !== 0) {
      this.vy += this.gravity;
    }

    // Apply rotation if present
    if (this.rotationSpeed !== 0) {
      this.rotation += this.rotationSpeed;
    }

    this.age += deltaTime;
    this.opacity = Math.max(0, 1 - this.age / this.lifetime);
  }

  draw(ctx) {
    if (this.opacity <= 0) return;

    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;

    // Apply rotation if present
    if (this.rotation !== 0) {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    } else {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  isDead() {
    return this.age >= this.lifetime;
  }
}

class ParticleSystem {
  constructor() {
    this.particles = [];
    this.maxParticles = 500; // Limit for performance
  }

  addParticle(particle) {
    if (this.particles.length < this.maxParticles) {
      this.particles.push(particle);
    }
  }

  update(deltaTime) {
    // Update all particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(deltaTime);

      // Remove dead particles
      if (this.particles[i].isDead()) {
        this.particles.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    this.particles.forEach((particle) => particle.draw(ctx));
  }

  createTrailParticle(x, y, intensity = 1) {
    // Trail particle configuration
    const baseSize = 3;
    const size = baseSize + intensity * 2; // Size increases with speed
    const lifetime = 300 + Math.random() * 300; // 300-600ms
    const fadeRate = 1 / lifetime;

    // Slight random spread for organic feel
    const vx = (Math.random() - 0.5) * 0.5;
    const vy = (Math.random() - 0.5) * 0.5;

    const particle = new Particle(
      x,
      y,
      vx,
      vy,
      '#FFFF00', // Yellow
      size,
      lifetime,
      fadeRate
    );

    this.addParticle(particle);
  }

  createExplosion(x, y) {
    // Explosion particle configuration
    const colors = ['#FF0000', '#FF6600', '#FFAA00'];
    const particleCount = 20 + Math.floor(Math.random() * 10); // 20-30 particles

    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount;
      const speed = 2 + Math.random() * 3; // Speed 2-5
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;

      const color = colors[Math.floor(Math.random() * colors.length)];
      const size = 4 + Math.random() * 6; // Size 4-10
      const lifetime = 500 + Math.random() * 300; // 500-800ms
      const fadeRate = 1 / lifetime;

      const particle = new Particle(
        x,
        y,
        vx,
        vy,
        color,
        size,
        lifetime,
        fadeRate
      );
      this.addParticle(particle);
    }
  }

  createSparkles(x, y) {
    // Sparkle particle configuration
    const colors = ['#00FF00', '#00FFAA', '#FFFF00'];
    const particleCount = 10 + Math.floor(Math.random() * 5); // 10-15 particles

    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount;
      const spread = 0.5;
      const vx = Math.cos(angle) * spread;
      const vy = -2 - Math.random() * 2; // Upward velocity -2 to -4

      const color = colors[Math.floor(Math.random() * colors.length)];
      const size = 3 + Math.random() * 3; // Size 3-6
      const lifetime = 400 + Math.random() * 200; // 400-600ms
      const fadeRate = 1 / lifetime;

      const particle = new Particle(
        x,
        y,
        vx,
        vy,
        color,
        size,
        lifetime,
        fadeRate
      );
      this.addParticle(particle);
    }
  }

  createConfetti() {
    // Confetti particle configuration
    const colors = ['#790ECB', '#00FF00', '#FFFF00', '#FF00FF', '#00FFFF'];
    const particleCount = 50 + Math.floor(Math.random() * 30); // 50-80 particles

    for (let i = 0; i < particleCount; i++) {
      const x = Math.random() * CANVAS_WIDTH;
      const y = -20;
      const vx = (Math.random() - 0.5) * 2;
      const vy = 1 + Math.random() * 2; // Downward velocity 1-3

      const color = colors[Math.floor(Math.random() * colors.length)];
      const size = 4 + Math.random() * 4; // Size 4-8
      const lifetime = 2000 + Math.random() * 1000; // 2000-3000ms
      const fadeRate = 1 / lifetime;
      const gravity = 0.1; // Gravity acceleration
      const rotation = Math.random() * Math.PI * 2; // Random initial rotation
      const rotationSpeed = (Math.random() - 0.5) * 0.2; // Random rotation speed

      const particle = new Particle(
        x,
        y,
        vx,
        vy,
        color,
        size,
        lifetime,
        fadeRate,
        gravity,
        rotation,
        rotationSpeed
      );
      this.addParticle(particle);
    }
  }
}

// Initialize particle system
const particleSystem = new ParticleSystem();

// Score Manager Module
const ScoreManager = {
  STORAGE_KEY: 'carLanesHighScore',

  saveScore(score) {
    try {
      localStorage.setItem(this.STORAGE_KEY, score.toString());
      return true;
    } catch (e) {
      // Handle quota exceeded or disabled localStorage
      console.warn('Failed to save score to localStorage:', e);
      return false;
    }
  },

  getHighScore() {
    try {
      const highScore = localStorage.getItem(this.STORAGE_KEY);
      if (highScore === null) {
        return 0;
      }
      const parsed = parseInt(highScore, 10);
      // Validate that it's a valid number
      if (isNaN(parsed) || parsed < 0) {
        return 0;
      }
      return parsed;
    } catch (e) {
      // Handle disabled localStorage
      console.warn('Failed to load high score from localStorage:', e);
      return 0;
    }
  },

  isNewHighScore(score) {
    return score > this.getHighScore();
  },

  updateHighScore(score) {
    if (this.isNewHighScore(score)) {
      this.saveScore(score);
      return true;
    }
    return false;
  },
};

// Track high score - start at 0 each session
let highScore = 0;
let isNewHighScore = false;

// Game objects
class Snack {
  constructor(lane, type) {
    this.lane = lane;
    this.type = type; // 'green' or 'red'
    this.x = lane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X;
    this.y = -SNACK_SIZE;
    this.size = SNACK_SIZE;
    this.collected = false;
  }

  update() {
    this.y += currentSpeed;
  }

  draw() {
    ctx.save();
    if (this.type === 'green') {
      ctx.fillStyle = '#00FF00';
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FF0000';
      ctx.fillRect(
        this.x - this.size / 2,
        this.y - this.size / 2,
        this.size,
        this.size
      );
    }
    ctx.restore();
  }

  isOffScreen() {
    return this.y > CANVAS_HEIGHT + SNACK_SIZE;
  }

  checkCollision(carX, carY) {
    const dx = this.x - carX;
    const dy = this.y - carY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < this.size / 2 + CAR_SIZE / 2;
  }
}

// Input handling
let keys = {};
document.addEventListener('keydown', (e) => {
  keys[e.key] = true;

  if (gameState === 'start' && e.key === ' ') {
    startGame();
  } else if (gameState === 'gameOver' && e.key === ' ') {
    restartGame();
  } else if (gameState === 'playing') {
    if (!isAnimating) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        switchLane('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        switchLane('right');
      }
    }

    // Handle speed boost with up arrow
    if (e.key === 'ArrowUp' && !isSpeedBoosting) {
      isSpeedBoosting = true;
      updateSpeedBoost();
    }
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.key] = false;

  // Release speed boost when up arrow is released
  if (e.key === 'ArrowUp' && isSpeedBoosting) {
    isSpeedBoosting = false;
    updateSpeedBoost();
  }
});

canvas.addEventListener('click', () => {
  if (gameState === 'start') {
    startGame();
  } else if (gameState === 'gameOver') {
    restartGame();
  }
});

// Mute button handler
muteButton.addEventListener('click', () => {
  isMusicMuted = !isMusicMuted;
  backgroundMusic.muted = isMusicMuted;
  gameOverSound.muted = isMusicMuted;

  if (isMusicMuted) {
    muteButton.textContent = '🔇 Unmute Music';
  } else {
    muteButton.textContent = '🔊 Mute Music';
  }
});

function switchLane(lane) {
  if (lane !== currentLane) {
    targetLane = lane;
    isAnimating = true;
    animationProgress = 0;
  }
}

function updateSpeedBoost() {
  if (isSpeedBoosting) {
    // Apply speed boost multiplier to current speed
    currentSpeed = currentSpeed * SPEED_BOOST_MULTIPLIER;
  } else {
    // Return to base speed (accounting for time-based increases)
    currentSpeed = currentSpeed / SPEED_BOOST_MULTIPLIER;
  }
}

function startGame() {
  gameState = 'playing';
  lastSpawnY = SPAWN_DISTANCE; // Start ready to spawn immediately
  gameStartTime = Date.now();
  lastSpeedIncreaseTime = gameStartTime;

  // Start background music
  backgroundMusic.play().catch((err) => {
    console.log('Audio playback failed:', err);
  });
}

function restartGame() {
  gameState = 'playing';
  score = 0;
  currentLane = 'left';
  targetLane = 'left';
  carX = LEFT_LANE_X;
  carY = CAR_Y;
  animationProgress = 0;
  isAnimating = false;
  snacks = [];
  baseSpeed = 2.5;
  currentSpeed = baseSpeed;
  isSpeedBoosting = false;
  explosionStartTime = 0;
  isNewHighScore = false;
  lastSpawnY = SPAWN_DISTANCE; // Start ready to spawn immediately
  gameStartTime = Date.now();
  lastSpeedIncreaseTime = gameStartTime;
  updateScore();

  // Restart background music
  backgroundMusic.currentTime = 0;
  backgroundMusic.play().catch((err) => {
    console.log('Audio playback failed:', err);
  });
}

function updateScore() {
  scoreDisplay.textContent = `Score: ${score}`;
}

function updateHighScoreDisplay() {
  highScoreDisplay.textContent = `High Score: ${highScore}`;
}

function spawnSnack() {
  const lane = Math.random() < 0.5 ? 'left' : 'right';
  const type = Math.random() < 0.6 ? 'green' : 'red'; // 60% green, 40% red
  snacks.push(new Snack(lane, type));
}

function drawRoad() {
  // Road background
  ctx.fillStyle = '#2A2A2A';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Center dotted line
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3;
  ctx.setLineDash([20, 15]);
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH / 2, 0);
  ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCar() {
  // Update animation with physics-based movement
  if (isAnimating) {
    animationProgress += 16.67 / ANIMATION_DURATION; // Assuming ~60fps
    if (animationProgress >= 1) {
      animationProgress = 1;
      isAnimating = false;
      currentLane = targetLane;
      carY = CAR_Y; // Reset to base position
    }

    const startX = currentLane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X;
    const endX = targetLane === 'left' ? LEFT_LANE_X : RIGHT_LANE_X;
    const t = easeInOutQuad(animationProgress);
    carX = startX + (endX - startX) * t;

    // Add forward movement during lane switch (arc motion)
    const forwardOffset = Math.sin(animationProgress * Math.PI) * 30;
    carY = CAR_Y - forwardOffset;
  }

  // Draw car
  drawCarSprite(carX, carY);
}

function drawCarSprite(x, y) {
  const w = CAR_SIZE * 0.72;
  const h = CAR_SIZE;
  ctx.save();
  // wheels
  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(x - w / 2 - 4, y - h * 0.34, 5, h * 0.22);
  ctx.fillRect(x + w / 2 - 1, y - h * 0.34, 5, h * 0.22);
  ctx.fillRect(x - w / 2 - 4, y + h * 0.12, 5, h * 0.22);
  ctx.fillRect(x + w / 2 - 1, y + h * 0.12, 5, h * 0.22);
  // body
  ctx.fillStyle = '#790ECB';
  roundRectPath(x - w / 2, y - h / 2, w, h, 10);
  ctx.fill();
  // windshield / roof
  ctx.fillStyle = '#B87FF0';
  roundRectPath(x - w * 0.32, y - h * 0.26, w * 0.64, h * 0.34, 6);
  ctx.fill();
  // headlights
  ctx.fillStyle = '#FFD700';
  ctx.fillRect(x - w * 0.32, y - h / 2 + 3, w * 0.18, 5);
  ctx.fillRect(x + w * 0.14, y - h / 2 + 3, w * 0.18, 5);
  ctx.restore();
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function drawStartScreen() {
  ctx.fillStyle = 'rgba(10, 10, 10, 0.9)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Title
  ctx.fillStyle = '#790ECB';
  ctx.font = 'bold 64px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Car Lanes', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 120);

  // Instructions
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '24px Arial';
  ctx.fillText('How to Play:', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

  ctx.font = '20px Arial';
  ctx.fillStyle = '#00FF00';
  ctx.fillText('🟢 Collect green circles', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);

  ctx.fillStyle = '#FF0000';
  ctx.fillText(
    '🟥 Avoid red squares',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 35
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '22px Arial';
  ctx.fillText(
    'Use ← → arrow keys to move',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 85
  );

  // Start prompt
  ctx.fillStyle = '#790ECB';
  ctx.font = 'bold 28px Arial';
  ctx.fillText(
    'Press SPACEBAR to Start',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 150
  );
}

function drawGameOverScreen() {
  ctx.fillStyle = 'rgba(10, 10, 10, 0.9)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Title
  ctx.fillStyle = '#790ECB';
  ctx.font = 'bold 64px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Car Lanes', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 140);

  // Display "New High Score!" if this is a new high score
  if (isNewHighScore) {
    ctx.fillStyle = '#FFD700';
    ctx.font = 'bold 48px Arial';
    ctx.fillText(
      '🎉 New High Score! 🎉',
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT / 2 - 70
    );
  }

  ctx.fillStyle = '#FF0000';
  ctx.font = 'bold 48px Arial';
  ctx.fillText('Game Over!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '32px Arial';
  ctx.fillText(
    `Final Score: ${score}`,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 50
  );

  // Instructions reminder
  ctx.font = '20px Arial';
  ctx.fillStyle = '#8A8A8A';
  ctx.fillText(
    'Collect 🟢 green circles',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 100
  );
  ctx.fillText(
    'Avoid 🟥 red squares',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 130
  );

  // Restart prompt
  ctx.fillStyle = '#790ECB';
  ctx.font = 'bold 28px Arial';
  ctx.fillText(
    'Press SPACEBAR to Restart',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 180
  );
}

function update() {
  const currentTime = Date.now();
  const deltaTime = 16.67; // Assuming ~60fps

  // Handle explosion state - wait for animation to complete
  if (gameState === 'exploding') {
    particleSystem.update(deltaTime);
    if (currentTime - explosionStartTime >= EXPLOSION_DURATION) {
      gameState = 'gameOver';
      // Check for new high score and trigger confetti
      if (score > highScore) {
        isNewHighScore = true;
        highScore = score;
        updateHighScoreDisplay();
        ScoreManager.updateHighScore(score);
        particleSystem.createConfetti();
      } else {
        isNewHighScore = false;
      }
    }
    return;
  }

  // Update particles during game over (for confetti animation)
  if (gameState === 'gameOver') {
    particleSystem.update(deltaTime);
    return;
  }

  if (gameState !== 'playing') return;

  // Update last spawn position
  lastSpawnY += currentSpeed;

  // Spawn snacks based on distance
  if (lastSpawnY >= SPAWN_DISTANCE) {
    spawnSnack();
    lastSpawnY = 0;
  }

  // Increase base speed every 3 seconds
  if (currentTime - lastSpeedIncreaseTime >= SPEED_INCREASE_INTERVAL) {
    baseSpeed += 0.3;
    // Update current speed based on whether boost is active
    if (isSpeedBoosting) {
      currentSpeed = baseSpeed * SPEED_BOOST_MULTIPLIER;
    } else {
      currentSpeed = baseSpeed;
    }
    lastSpeedIncreaseTime = currentTime;
  }

  // Spawn trail particles behind car (jet engine effect)
  // Trail intensity varies based on current speed
  const speedRatio = currentSpeed / baseSpeed;
  // Spawn trail below the car (offset by half car size + some padding)
  const trailY = carY + CAR_SIZE / 2 + 10;

  // Create wider jet engine trail with multiple particles
  particleSystem.createTrailParticle(carX, trailY, speedRatio); // Center
  particleSystem.createTrailParticle(carX - 8, trailY, speedRatio); // Left
  particleSystem.createTrailParticle(carX + 8, trailY, speedRatio); // Right
  particleSystem.createTrailParticle(carX - 4, trailY + 3, speedRatio); // Left-inner
  particleSystem.createTrailParticle(carX + 4, trailY + 3, speedRatio); // Right-inner

  // Update particle system
  particleSystem.update(deltaTime);

  // Update snacks
  for (let i = snacks.length - 1; i >= 0; i--) {
    const snack = snacks[i];
    snack.update();

    // Check collision (use carY for physics-based position)
    if (!snack.collected && snack.checkCollision(carX, carY)) {
      if (snack.type === 'green') {
        score += 1;
        updateScore();
        snack.collected = true;
        // Trigger sparkle effect at collection point
        particleSystem.createSparkles(snack.x, snack.y);
        snacks.splice(i, 1);
      } else {
        // Trigger explosion effect at collision point
        particleSystem.createExplosion(snack.x, snack.y);
        gameState = 'exploding';
        explosionStartTime = Date.now();
        // Stop background music and play game over sound immediately
        backgroundMusic.pause();
        gameOverSound.currentTime = 0;
        gameOverSound.play().catch((err) => {
          console.log('Game over sound playback failed:', err);
        });
      }
    }

    // Check if snack is off screen
    if (snack.isOffScreen()) {
      if (snack.type === 'green' && !snack.collected) {
        // Missed a green circle - go directly to game over (no explosion)
        gameState = 'gameOver';
        // Stop background music and play game over sound
        backgroundMusic.pause();
        gameOverSound.currentTime = 0;
        gameOverSound.play().catch((err) => {
          console.log('Game over sound playback failed:', err);
        });
        // Check for new high score and trigger confetti
        if (score > highScore) {
          isNewHighScore = true;
          highScore = score;
          updateHighScoreDisplay();
          ScoreManager.updateHighScore(score);
          particleSystem.createConfetti();
        } else {
          isNewHighScore = false;
        }
      }
      snacks.splice(i, 1);
    }
  }
}

function draw() {
  drawRoad();

  // Draw trail particles behind car (below everything)
  particleSystem.particles.forEach((particle) => {
    if (particle.color === '#FFFF00') {
      // Yellow trail particles only
      particle.draw(ctx);
    }
  });

  // Draw snacks
  snacks.forEach((snack) => snack.draw());

  // Draw car
  drawCar();

  // Draw other particle effects (explosions, sparkles, confetti) on top
  particleSystem.particles.forEach((particle) => {
    if (particle.color !== '#FFFF00') {
      // Non-trail particles
      particle.draw(ctx);
    }
  });

  // Draw overlays
  if (gameState === 'start') {
    drawStartScreen();
  } else if (gameState === 'gameOver') {
    drawGameOverScreen();
  }
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Initialize high score from localStorage on page load
highScore = ScoreManager.getHighScore();
updateHighScoreDisplay();

// Start the game loop
gameLoop();
