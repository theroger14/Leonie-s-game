// ===== DOM ELEMENTS =====
const titleScreen = document.getElementById('screenTitle');
const gameScreen = document.getElementById('screenGame');
const victoryScreen = document.getElementById('screenVictory');

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const scoreElement = document.getElementById('score');
const gameEndOverlay = document.getElementById('gameEnd');

const bgMusic = document.getElementById('bgMusic');
const errorSound = document.getElementById('errorSound');

// ===== GAME STATE =====
const NUM_COLS = 4;
let gameWidth = 0;
let gameHeight = 0;
let tileWidth = 0;
let tileHeight = 0;

let tiles = [];
let speedBase = 4;
let speed = speedBase;
let lastTimestamp = 0;
let distanceSinceLastSpawn = 0;
let isRunning = false;
let hasWon = false;
let musicStarted = false;
let score = 0;

// ===== VICTORY STATE =====
let victoryInitialized = false;

// ===== CANVAS / RESIZE =====
function resizeCanvas() {
  if (!canvas) return;

  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;

  canvas.width = rect.width * ratio;
  canvas.height = rect.height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  gameWidth = rect.width;
  gameHeight = rect.height;

  tileWidth = gameWidth / NUM_COLS;
  tileHeight = gameHeight * 0.25;
}

window.addEventListener('resize', () => {
  resizeCanvas();
  if (!isRunning) {
    drawGame();
  }
});

// Initial setup
resizeCanvas();
drawGame();

// ===== GAME FLOW (TITLE, GAME, VICTORY) =====
function resetGameState() {
  resizeCanvas();

  tiles = [];
  speed = speedBase;
  lastTimestamp = 0;
  distanceSinceLastSpawn = 0;
  hasWon = false;
  musicStarted = false;
  score = 0;
  scoreElement.textContent = score.toString();

  bgMusic.pause();
  bgMusic.currentTime = 0;
  gameEndOverlay.classList.add('hidden');

  spawnTile();
  isRunning = true;
  requestAnimationFrame(gameLoop);
}

function startGame() {
  // Called from PRESS START
  titleScreen.classList.add('hidden');
  victoryScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  resetGameState();
}

function restartGame() {
  // Called from Restart button on game over
  resetGameState();
}

window.startGame = startGame;
window.restartGame = restartGame;

// ===== GAME LOGIC =====
function spawnTile() {
  const col = Math.floor(Math.random() * NUM_COLS);
  tiles.push({
    col,
    y: -tileHeight
  });
}

function gameLoop(timestamp) {
  if (!isRunning) return;

  if (!lastTimestamp) {
    lastTimestamp = timestamp;
  }

  const deltaMs = timestamp - lastTimestamp;
  lastTimestamp = timestamp;
  const delta = deltaMs / 16.67; // ~frames

  updateGame(delta);
  drawGame();

  if (isRunning) {
    requestAnimationFrame(gameLoop);
  }
}

function updateGame(delta) {
  const move = speed * delta;

  // Move tiles
  tiles.forEach(tile => {
    tile.y += move;
  });

  // Check for missed tiles (go past bottom)
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i].y >= gameHeight) {
      gameOver();
      return;
    }
  }

  // Spawn new tiles based on distance
  distanceSinceLastSpawn += move;
  if (distanceSinceLastSpawn >= tileHeight) {
    spawnTile();
    distanceSinceLastSpawn = 0;

    // Increase difficulty slowly
    if (speed < 18) {
      speed += 0.12;
    }
  }
}

function drawGame() {
  if (!ctx) return;

  // Background
  ctx.clearRect(0, 0, gameWidth, gameHeight);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, gameWidth, gameHeight);

  // White piano keys
  ctx.fillStyle = '#fff';
  for (let i = 0; i < NUM_COLS; i++) {
    const x = i * tileWidth;
    ctx.fillRect(x + 4, 0, tileWidth - 8, gameHeight);
  }

  // Black tiles
  ctx.fillStyle = '#000';
  tiles.forEach(tile => {
    const x = tile.col * tileWidth + 4;
    ctx.fillRect(x, tile.y, tileWidth - 8, tileHeight);
  });
}

// ===== INPUT (TOUCH / CLICK) =====
canvas.addEventListener('pointerdown', event => {
  if (!isRunning) return;

  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  handleTap(x, y);
});

function handleTap(x, y) {
  const col = Math.floor(x / tileWidth);
  if (col < 0 || col >= NUM_COLS) return;

  let tappedIndex = -1;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (tile.col === col && y >= tile.y && y <= tile.y + tileHeight) {
      tappedIndex = i;
      break;
    }
  }

  if (tappedIndex === -1) {
    gameOver();
  } else {
    handleCorrectTap(tappedIndex);
  }
}

function handleCorrectTap(index) {
  tiles.splice(index, 1);
  score += 1;
  scoreElement.textContent = score.toString();

  // Start music on first correct tile
  if (!musicStarted) {
    musicStarted = true;
    bgMusic.currentTime = 0;
    bgMusic.play().catch(() => {});
  }

  // Win at 80 points
  if (score >= 80) {
    winGame();
  }
}

function gameOver() {
  if (!isRunning || hasWon) return;

  isRunning = false;
  bgMusic.pause();

  errorSound.currentTime = 0;
  errorSound.play().catch(() => {});

  gameEndOverlay.classList.remove('hidden');
}

function winGame() {
  if (hasWon) return;
  hasWon = true;
  isRunning = false;

  bgMusic.pause();

  gameScreen.classList.add('hidden');
  victoryScreen.classList.remove('hidden');

  initVictoryScreen();
  launchConfetti();
}

// ===== VICTORY SCREEN JS =====

// Simple confetti generator
function launchConfetti() {
  const colors = ['#ffde59', '#ff9a62', '#ff5f7a', '#7f7bff', '#6dffe3'];
  const pieces = 80;

  for (let i = 0; i < pieces; i++) {
    const piece = document.createElement('div');
    piece.classList.add('confetti-piece');

    const size = Math.random() * 8 + 6;
    piece.style.width = size + 'px';
    piece.style.height = size * 1.4 + 'px';

    const color = colors[Math.floor(Math.random() * colors.length)];
    piece.style.background = color;

    const left = Math.random() * 100;
    piece.style.left = left + 'vw';

    const delay = Math.random() * 0.8;
    piece.style.animationDelay = delay + 's';

    const duration = 2.2 + Math.random() * 1.5;
    piece.style.animationDuration = duration + 's';

    const rotate = Math.random() * 360;
    piece.style.transform = 'rotateZ(' + rotate + 'deg)';

    document.body.appendChild(piece);

    setTimeout(() => {
      piece.remove();
    }, (delay + duration) * 1000);
  }
}

function initVictoryScreen() {
  if (victoryInitialized) return;
  victoryInitialized = true;

  const revealBtn = document.getElementById('revealBtn');
  const couponsGrid = document.getElementById('couponsGrid');
  const couponCards = document.querySelectorAll('.coupon-card');

  if (!revealBtn || !couponsGrid || !couponCards.length) {
    return;
  }

  let revealed = false;

  revealBtn.addEventListener('click', () => {
    if (!revealed) {
      couponsGrid.classList.add('visible');
      launchConfetti();
      revealed = true;
      revealBtn.innerHTML = '<span class="icon">✅</span> Coupons revealed';
    } else {
      launchConfetti();
    }
  });

  couponCards.forEach(card => {
    const status = card.querySelector('[data-status]');
    const statusText = status.querySelector('span:last-child');
    const markUsedBtn = card.querySelector('.mark-used-btn');

    // Flip on card click (but not when clicking the button)
    card.addEventListener('click', event => {
      const target = event.target;
      if (target.closest('.mark-used-btn')) return;
      card.classList.toggle('flipped');
    });

    // Mark as used / unused toggle
    markUsedBtn.addEventListener('click', event => {
      event.stopPropagation();
      const isUsed = markUsedBtn.classList.toggle('used');
      status.classList.toggle('used', isUsed);

      if (isUsed) {
        statusText.textContent = 'Already used';
      } else {
        const id = card.getAttribute('data-id');
        if (id === 'coupon-3') {
          statusText.textContent = 'One-time magic';
        } else {
          statusText.textContent = 'Ready to use';
        }
      }
    });
  });
}

// Prepare victory screen listeners once DOM is ready
initVictoryScreen();
