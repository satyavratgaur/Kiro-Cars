const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');

// Game constants
const CANVAS_WIDTH = canvas.width;
const CANVAS_HEIGHT = canvas.height;
const CAR_SIZE = CANVAS_WIDTH / 6;
const SNACK_SIZE = CANVAS_WIDTH / 8;
const CAR_Y = CANVAS_HEIGHT - CANVAS_HEIGHT / 6;
const LANE_WIDTH = CANVAS_WIDTH / 2;
const LEFT_LANE_X = LANE_WIDTH / 2;
const RIGHT_LANE_X = LANE_WIDTH + LANE_WIDTH / 2;
const ANIMATION_DURATION = 100; // 0.1 seconds in ms
const SPAWN_DISTANCE = 360; // Distance between snacks (0.8x the previous gap)
const SPEED_INCREASE_INTERVAL = 3000; // 3 seconds

// Game state
let gameState = 'start'; // 'start', 'playing', 'gameOver'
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

// Load Kiro logo
const kiroImage = new Image();
kiroImage.src = 'Kiro Logo.png';

// Particle System
class Particle {
  constructor(x, y, vx, vy, color, size, lifetime, fadeRate) {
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
  }

  update(deltaTime) {
    this.x += this.vx;
    this.y += this.vy;
    this.age += deltaTime;
    this.opacity = Math.max(0, 1 - this.age / this.lifetime);
  }

  draw(ctx) {
    if (this.opacity <= 0) return;

    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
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
}

// Initialize particle system
const particleSystem = new ParticleSystem();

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
  lastSpawnY = SPAWN_DISTANCE; // Start ready to spawn immediately
  gameStartTime = Date.now();
  lastSpeedIncreaseTime = gameStartTime;
  updateScore();
}

function updateScore() {
  scoreDisplay.textContent = `Score: ${score}`;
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

  // Draw car (Kiro logo)
  if (kiroImage.complete) {
    ctx.drawImage(
      kiroImage,
      carX - CAR_SIZE / 2,
      carY - CAR_SIZE / 2,
      CAR_SIZE,
      CAR_SIZE
    );
  } else {
    // Fallback if image not loaded
    ctx.fillStyle = '#790ECB';
    ctx.fillRect(carX - CAR_SIZE / 2, carY - CAR_SIZE / 2, CAR_SIZE, CAR_SIZE);
  }
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

function drawStartScreen() {
  ctx.fillStyle = 'rgba(10, 10, 10, 0.8)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = '#790ECB';
  ctx.font = 'bold 36px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Kiro Cars', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '20px Arial';
  ctx.fillText('Press SPACE', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
  ctx.fillText('or click to start!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 50);
}

function drawGameOverScreen() {
  ctx.fillStyle = 'rgba(10, 10, 10, 0.8)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = '#FF0000';
  ctx.font = 'bold 36px Arial';
  ctx.textAlign = 'center';
  ctx.fillText('Game Over!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '24px Arial';
  ctx.fillText(
    `Final Score: ${score}`,
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 10
  );

  ctx.font = '18px Arial';
  ctx.fillText(
    'Press SPACE to restart',
    CANVAS_WIDTH / 2,
    CANVAS_HEIGHT / 2 + 50
  );
}

function update() {
  if (gameState !== 'playing') return;

  const currentTime = Date.now();
  const deltaTime = 16.67; // Assuming ~60fps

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
        snacks.splice(i, 1);
      } else {
        gameState = 'gameOver';
      }
    }

    // Check if snack is off screen
    if (snack.isOffScreen()) {
      if (snack.type === 'green' && !snack.collected) {
        gameState = 'gameOver'; // Missed a green circle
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

// Start the game loop
gameLoop();
