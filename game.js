/**
 * CLOSE — 2D HTML5 Stealth Game
 * Modular vanilla JavaScript architecture using HTML5 Canvas.
 */

'use strict';

/* ============================================================================
 * 1. CONFIGURATION
 * ========================================================================== */
const CONFIG = {
  LOGICAL_WIDTH: 960,
  LOGICAL_HEIGHT: 540,
  PLAYER: {
    RADIUS: 11,
    SPEED_NORMAL: 175,
    SPEED_SNEAK: 95,
    NOISE_RADIUS_NORMAL: 130,
    NOISE_RADIUS_SNEAK: 35,
    COLOR: '#38bdf8',
    SNEAK_COLOR: '#0284c7',
  },
  GUARD: {
    RADIUS: 13,
    SPEED_PATROL: 72,
    SPEED_INVESTIGATE: 95,
    SPEED_CHASE: 148,
    VISION_RANGE: 195,
    VISION_ANGLE: Math.PI / 2.8, // ~64 degrees
    SUSPICION_GAIN_RATE: 1.4,
    SUSPICION_DECAY_RATE: 0.45,
    SHADOW_DETECTION_MULT: 0.48,
    INVESTIGATE_DURATION: 3.0,
  },
  COLORS: {
    BG: '#0b0e14',
    GRID: 'rgba(148, 163, 184, 0.04)',
    WALL: '#1e293b',
    WALL_BORDER: '#334155',
    SHADOW_ZONE: 'rgba(2, 6, 23, 0.72)',
    SHADOW_BORDER: 'rgba(56, 189, 248, 0.16)',
    EXIT_LOCKED: 'rgba(244, 63, 94, 0.25)',
    EXIT_OPEN: 'rgba(16, 185, 129, 0.28)',
    CORE: '#facc15',
  },
};

/* ============================================================================
 * 2. MATH & GEOMETRY UTILITIES
 * ========================================================================== */
const MathUtils = {
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  },

  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  },

  lerpAngle(a, b, t) {
    const diff = this.normalizeAngle(b - a);
    return a + diff * t;
  },

  circleRectCollide(cx, cy, cr, rect) {
    const closestX = this.clamp(cx, rect.x, rect.x + rect.w);
    const closestY = this.clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  },

  resolveCircleRect(entity, rect) {
    const closestX = this.clamp(entity.x, rect.x, rect.x + rect.w);
    const closestY = this.clamp(entity.y, rect.y, rect.y + rect.h);
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < entity.radius * entity.radius) {
      const d = Math.sqrt(distSq) || 0.001;
      const overlap = entity.radius - d;
      entity.x += (dx / d) * overlap;
      entity.y += (dy / d) * overlap;
    }
  },

  pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  },

  raySegmentIntersect(ox, oy, dx, dy, x1, y1, x2, y2) {
    const rdx = dx;
    const rdy = dy;
    const sdx = x2 - x1;
    const sdy = y2 - y1;
    const denom = rdx * sdy - rdy * sdx;
    if (Math.abs(denom) < 1e-8) return null;

    const t = ((x1 - ox) * sdy - (y1 - oy) * sdx) / denom;
    const u = ((x1 - ox) * rdy - (y1 - oy) * rdx) / denom;
    if (t >= 0 && u >= 0 && u <= 1) {
      return t;
    }
    return null;
  },

  castRay(ox, oy, angle, maxDist, wallSegments) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let minT = maxDist;

    for (let i = 0; i < wallSegments.length; i++) {
      const s = wallSegments[i];
      const t = this.raySegmentIntersect(ox, oy, dx, dy, s.x1, s.y1, s.x2, s.y2);
      if (t !== null && t < minT) {
        minT = t;
      }
    }

    return {
      x: ox + dx * minT,
      y: oy + dy * minT,
      dist: minT,
    };
  },

  hasLineOfSight(x1, y1, x2, y2, wallSegments) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    if (d < 1e-5) return true;
    const angle = Math.atan2(dy, dx);
    const hit = this.castRay(x1, y1, angle, d, wallSegments);
    return hit.dist >= d - 1;
  },
};

/* ============================================================================
 * 3. PROCEDURAL AUDIO SYNTH (Web Audio API)
 * ========================================================================== */
class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, duration, type = 'sine', volume = 0.1) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playPickup() {
    this.playTone(587.33, 0.1, 'triangle', 0.12);
    setTimeout(() => this.playTone(880, 0.16, 'triangle', 0.12), 70);
  }

  playAlert() {
    this.playTone(220, 0.18, 'sawtooth', 0.12);
    setTimeout(() => this.playTone(165, 0.25, 'sawtooth', 0.12), 110);
  }

  playSuccess() {
    this.playTone(523.25, 0.12, 'sine', 0.12);
    setTimeout(() => this.playTone(659.25, 0.12, 'sine', 0.12), 90);
    setTimeout(() => this.playTone(783.99, 0.22, 'sine', 0.14), 180);
  }
}

/* ============================================================================
 * 4. INPUT HANDLER
 * ========================================================================== */
class InputHandler {
  constructor(canvas, game) {
    this.keys = new Set();
    this.canvas = canvas;
    this.game = game;

    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }
      this.keys.add(key);
      this.game.handleKeyPress(key);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    canvas.addEventListener('click', () => {
      this.game.handleCanvasClick();
    });
  }

  isDown(key) {
    return this.keys.has(key);
  }

  getMoveVector() {
    let vx = 0;
    let vy = 0;
    if (this.isDown('w') || this.isDown('arrowup')) vy -= 1;
    if (this.isDown('s') || this.isDown('arrowdown')) vy += 1;
    if (this.isDown('a') || this.isDown('arrowleft')) vx -= 1;
    if (this.isDown('d') || this.isDown('arrowright')) vx += 1;

    const len = Math.hypot(vx, vy);
    if (len > 0) {
      vx /= len;
      vy /= len;
    }
    return { x: vx, y: vy };
  }

  isSneaking() {
    return this.isDown('shift');
  }
}

/* ============================================================================
 * 5. ENTITIES: PLAYER & GUARD
 * ========================================================================== */
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CONFIG.PLAYER.RADIUS;
    this.angle = 0;
    this.sneaking = false;
    this.inShadow = false;
    this.moving = false;
    this.noiseTimer = 0;
  }

  update(dt, input, walls, shadowZones, noiseRings) {
    const move = input.getMoveVector();
    this.sneaking = input.isSneaking();
    this.moving = move.x !== 0 || move.y !== 0;

    const speed = this.sneaking ? CONFIG.PLAYER.SPEED_SNEAK : CONFIG.PLAYER.SPEED_NORMAL;

    if (this.moving) {
      this.x += move.x * speed * dt;
      this.y += move.y * speed * dt;
      this.angle = Math.atan2(move.y, move.x);
    }

    // Keep inside arena bounds
    this.x = MathUtils.clamp(this.x, this.radius + 8, CONFIG.LOGICAL_WIDTH - this.radius - 8);
    this.y = MathUtils.clamp(this.y, this.radius + 8, CONFIG.LOGICAL_HEIGHT - this.radius - 8);

    // Wall collisions
    for (const wall of walls) {
      MathUtils.resolveCircleRect(this, wall);
    }

    // Check shadow zones
    this.inShadow = shadowZones.some((zone) => MathUtils.pointInRect(this.x, this.y, zone));

    // Emit footstep noise rings when moving fast
    if (this.moving && !this.sneaking) {
      this.noiseTimer -= dt;
      if (this.noiseTimer <= 0) {
        this.noiseTimer = 0.38;
        noiseRings.push({
          x: this.x,
          y: this.y,
          radius: 8,
          maxRadius: CONFIG.PLAYER.NOISE_RADIUS_NORMAL,
          alpha: 0.45,
        });
      }
    } else {
      this.noiseTimer = 0.1;
    }
  }

  getNoiseRadius() {
    if (!this.moving) return 0;
    return this.sneaking ? CONFIG.PLAYER.NOISE_RADIUS_SNEAK : CONFIG.PLAYER.NOISE_RADIUS_NORMAL;
  }
}

class Guard {
  constructor(data) {
    this.waypoints = data.waypoints;
    this.wpIndex = 0;
    this.x = this.waypoints[0].x;
    this.y = this.waypoints[0].y;
    this.radius = CONFIG.GUARD.RADIUS;
    this.angle = data.angle || 0;
    this.state = 'PATROL'; // PATROL | SUSPICIOUS | ALERT
    this.suspicion = 0; // 0 to 1
    this.investigateTarget = null;
    this.investigateTimer = 0;
    this.waitTimer = 0;
  }

  update(dt, player, walls, wallSegments, audio) {
    const distToPlayer = MathUtils.dist(this.x, this.y, player.x, player.y);
    const angleToPlayer = Math.atan2(player.y - this.y, player.x - this.x);
    const angleDiff = Math.abs(MathUtils.normalizeAngle(angleToPlayer - this.angle));

    const effectiveVisionRange = player.inShadow
      ? CONFIG.GUARD.VISION_RANGE * CONFIG.GUARD.SHADOW_DETECTION_MULT
      : CONFIG.GUARD.VISION_RANGE;

    const canSeePlayer =
      distToPlayer <= effectiveVisionRange &&
      angleDiff <= CONFIG.GUARD.VISION_ANGLE / 2 &&
      MathUtils.hasLineOfSight(this.x, this.y, player.x, player.y, wallSegments);

    const canHearPlayer =
      player.getNoiseRadius() > 0 &&
      distToPlayer <= player.getNoiseRadius() &&
      MathUtils.hasLineOfSight(this.x, this.y, player.x, player.y, wallSegments);

    if (canSeePlayer) {
      const proximityFactor = 1 + (1 - distToPlayer / effectiveVisionRange);
      this.suspicion = Math.min(1, this.suspicion + CONFIG.GUARD.SUSPICION_GAIN_RATE * proximityFactor * dt);
      this.investigateTarget = { x: player.x, y: player.y };
      this.investigateTimer = CONFIG.GUARD.INVESTIGATE_DURATION;

      if (this.suspicion >= 1 && this.state !== 'ALERT') {
        this.state = 'ALERT';
        audio.playAlert();
      } else if (this.suspicion > 0.25 && this.state === 'PATROL') {
        this.state = 'SUSPICIOUS';
      }
    } else {
      if (canHearPlayer && this.state !== 'ALERT') {
        this.state = 'SUSPICIOUS';
        this.suspicion = Math.max(this.suspicion, 0.35);
        this.investigateTarget = { x: player.x, y: player.y };
        this.investigateTimer = CONFIG.GUARD.INVESTIGATE_DURATION;
      }

      this.suspicion = Math.max(0, this.suspicion - CONFIG.GUARD.SUSPICION_DECAY_RATE * dt);
      if (this.suspicion <= 0 && this.state === 'ALERT') {
        this.state = 'SUSPICIOUS';
      }
    }

    // Behavior by state
    if (this.state === 'ALERT' && this.investigateTarget) {
      this.moveToward(this.investigateTarget.x, this.investigateTarget.y, CONFIG.GUARD.SPEED_CHASE, dt, walls);
      if (MathUtils.dist(this.x, this.y, this.investigateTarget.x, this.investigateTarget.y) < 12) {
        this.investigateTimer -= dt;
        if (this.investigateTimer <= 0) {
          this.state = 'PATROL';
          this.investigateTarget = null;
        }
      }
    } else if (this.state === 'SUSPICIOUS' && this.investigateTarget) {
      this.moveToward(this.investigateTarget.x, this.investigateTarget.y, CONFIG.GUARD.SPEED_INVESTIGATE, dt, walls);
      if (MathUtils.dist(this.x, this.y, this.investigateTarget.x, this.investigateTarget.y) < 14) {
        this.investigateTimer -= dt;
        this.angle += Math.sin(this.investigateTimer * 3) * 1.8 * dt;
        if (this.investigateTimer <= 0) {
          this.state = 'PATROL';
          this.investigateTarget = null;
        }
      }
    } else {
      // PATROL
      if (this.waypoints.length > 1) {
        const target = this.waypoints[this.wpIndex];
        const d = MathUtils.dist(this.x, this.y, target.x, target.y);
        if (d < 6) {
          this.waitTimer += dt;
          if (this.waitTimer >= 0.8) {
            this.waitTimer = 0;
            this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
          }
        } else {
          this.moveToward(target.x, target.y, CONFIG.GUARD.SPEED_PATROL, dt, walls);
        }
      } else {
        // Stationary guard slowly scans
        this.angle += Math.sin(performance.now() * 0.0012) * 0.6 * dt;
      }
    }

    // Check catch condition
    return distToPlayer < this.radius + player.radius - 2;
  }

  moveToward(tx, ty, speed, dt, walls) {
    const desiredAngle = Math.atan2(ty - this.y, tx - this.x);
    this.angle = MathUtils.lerpAngle(this.angle, desiredAngle, Math.min(1, dt * 8));
    this.x += Math.cos(desiredAngle) * speed * dt;
    this.y += Math.sin(desiredAngle) * speed * dt;

    for (const wall of walls) {
      MathUtils.resolveCircleRect(this, wall);
    }
  }
}

/* ============================================================================
 * 6. LEVEL DEFINITIONS
 * ========================================================================== */
const LEVELS = [
  {
    name: 'SECTOR 01 — PERIMETER',
    playerStart: { x: 70, y: 270 },
    exit: { x: 870, y: 230, w: 60, h: 80 },
    cores: [{ x: 480, y: 120 }],
    shadows: [
      { x: 200, y: 80, w: 120, h: 110 },
      { x: 560, y: 330, w: 140, h: 120 },
    ],
    walls: [
      { x: 340, y: 140, w: 30, h: 260 },
      { x: 600, y: 80, w: 30, h: 210 },
    ],
    guards: [
      {
        waypoints: [
          { x: 480, y: 440 },
          { x: 480, y: 180 },
        ],
      },
      {
        waypoints: [
          { x: 750, y: 120 },
          { x: 750, y: 420 },
        ],
      },
    ],
  },
  {
    name: 'SECTOR 02 — ARCHIVE',
    playerStart: { x: 65, y: 465 },
    exit: { x: 875, y: 45, w: 55, h: 75 },
    cores: [
      { x: 140, y: 95 },
      { x: 760, y: 440 },
    ],
    shadows: [
      { x: 90, y: 220, w: 110, h: 110 },
      { x: 430, y: 220, w: 110, h: 110 },
      { x: 690, y: 130, w: 110, h: 100 },
    ],
    walls: [
      { x: 230, y: 0, w: 28, h: 320 },
      { x: 230, y: 400, w: 28, h: 140 },
      { x: 570, y: 140, w: 28, h: 400 },
    ],
    guards: [
      {
        waypoints: [
          { x: 140, y: 150 },
          { x: 140, y: 380 },
        ],
      },
      {
        waypoints: [
          { x: 340, y: 100 },
          { x: 500, y: 100 },
          { x: 500, y: 440 },
          { x: 340, y: 440 },
        ],
      },
      {
        waypoints: [
          { x: 760, y: 380 },
          { x: 760, y: 140 },
        ],
      },
    ],
  },
  {
    name: 'SECTOR 03 — VAULT CORE',
    playerStart: { x: 65, y: 270 },
    exit: { x: 875, y: 230, w: 55, h: 80 },
    cores: [
      { x: 480, y: 70 },
      { x: 480, y: 470 },
      { x: 690, y: 270 },
    ],
    shadows: [
      { x: 160, y: 70, w: 100, h: 100 },
      { x: 160, y: 370, w: 100, h: 100 },
      { x: 430, y: 220, w: 100, h: 100 },
      { x: 720, y: 80, w: 100, h: 90 },
      { x: 720, y: 370, w: 100, h: 90 },
    ],
    walls: [
      { x: 290, y: 120, w: 26, h: 120 },
      { x: 290, y: 300, w: 26, h: 120 },
      { x: 600, y: 90, w: 26, h: 140 },
      { x: 600, y: 310, w: 26, h: 140 },
    ],
    guards: [
      {
        waypoints: [
          { x: 390, y: 100 },
          { x: 550, y: 100 },
        ],
      },
      {
        waypoints: [
          { x: 550, y: 440 },
          { x: 390, y: 440 },
        ],
      },
      {
        waypoints: [
          { x: 690, y: 110 },
          { x: 690, y: 430 },
        ],
      },
      {
        waypoints: [{ x: 810, y: 270 }],
        angle: Math.PI,
      },
    ],
  },
];

/* ============================================================================
 * 7. RENDERER
 * ========================================================================== */
class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const aspect = CONFIG.LOGICAL_WIDTH / CONFIG.LOGICAL_HEIGHT;
    let w = window.innerWidth;
    let h = window.innerHeight;

    if (w / h > aspect) {
      w = h * aspect;
    } else {
      h = w / aspect;
    }

    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${Math.floor(w)}px`;
    this.canvas.style.height = `${Math.floor(h)}px`;
    this.canvas.width = Math.floor(CONFIG.LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.floor(CONFIG.LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  render(game) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    // Background & subtle grid
    ctx.fillStyle = CONFIG.COLORS.BG;
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);
    this.drawGrid(ctx);

    if (game.state === 'MENU') {
      this.drawMenu(ctx);
      return;
    }

    // Shadow zones
    for (const z of game.shadowZones) {
      ctx.fillStyle = CONFIG.COLORS.SHADOW_ZONE;
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = CONFIG.COLORS.SHADOW_BORDER;
      ctx.lineWidth = 1;
      ctx.strokeRect(z.x, z.y, z.w, z.h);
    }

    // Exit zone
    const allCollected = game.cores.every((c) => c.collected);
    ctx.fillStyle = allCollected ? CONFIG.COLORS.EXIT_OPEN : CONFIG.COLORS.EXIT_LOCKED;
    ctx.fillRect(game.exit.x, game.exit.y, game.exit.w, game.exit.h);
    ctx.strokeStyle = allCollected ? '#10b981' : '#f43f5e';
    ctx.lineWidth = 2;
    ctx.strokeRect(game.exit.x, game.exit.y, game.exit.w, game.exit.h);

    ctx.fillStyle = allCollected ? '#6ee7b7' : '#fda4af';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      allCollected ? 'EXIT OPEN' : 'LOCKED',
      game.exit.x + game.exit.w / 2,
      game.exit.y + game.exit.h / 2 + 4
    );

    // Noise rings
    for (const ring of game.noiseRings) {
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${ring.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Data Cores
    for (const core of game.cores) {
      if (core.collected) continue;
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.15;
      ctx.beginPath();
      ctx.arc(core.x, core.y, 8 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = CONFIG.COLORS.CORE;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(core.x, core.y, 14 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Guard vision cones (raycasted)
    for (const guard of game.guards) {
      this.drawVisionCone(ctx, guard, game.wallSegments);
    }

    // Walls
    for (const w of game.walls) {
      ctx.fillStyle = CONFIG.COLORS.WALL;
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = CONFIG.COLORS.WALL_BORDER;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Guards
    for (const guard of game.guards) {
      this.drawGuard(ctx, guard);
    }

    // Player
    this.drawPlayer(ctx, game.player);

    // State overlays
    if (game.state === 'CAUGHT') {
      this.drawOverlay(ctx, 'DETECTED', 'Press R or Click to Retry', '#f43f5e');
    } else if (game.state === 'LEVEL_COMPLETE') {
      this.drawOverlay(ctx, 'SECTOR CLEARED', 'Press Space or Click for Next Sector', '#10b981');
    } else if (game.state === 'VICTORY') {
      this.drawOverlay(ctx, 'INFILTRATION COMPLETE', 'All Sectors Cleared! Click or Press R to Play Again', '#38bdf8');
    }
  }

  drawGrid(ctx) {
    ctx.strokeStyle = CONFIG.COLORS.GRID;
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x <= CONFIG.LOGICAL_WIDTH; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.LOGICAL_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= CONFIG.LOGICAL_HEIGHT; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.LOGICAL_WIDTH, y);
      ctx.stroke();
    }
  }

  drawVisionCone(ctx, guard, wallSegments) {
    const rays = 36;
    const halfAngle = CONFIG.GUARD.VISION_ANGLE / 2;
    const startAngle = guard.angle - halfAngle;
    const step = CONFIG.GUARD.VISION_ANGLE / rays;

    ctx.beginPath();
    ctx.moveTo(guard.x, guard.y);
    for (let i = 0; i <= rays; i++) {
      const a = startAngle + step * i;
      const hit = MathUtils.castRay(guard.x, guard.y, a, CONFIG.GUARD.VISION_RANGE, wallSegments);
      ctx.lineTo(hit.x, hit.y);
    }
    ctx.closePath();

    if (guard.state === 'ALERT') {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    } else if (guard.state === 'SUSPICIOUS') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    } else {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.11)';
    }
    ctx.fill();
  }

  drawGuard(ctx, guard) {
    ctx.save();
    ctx.translate(guard.x, guard.y);
    ctx.rotate(guard.angle);

    ctx.beginPath();
    ctx.arc(0, 0, guard.radius, 0, Math.PI * 2);
    ctx.fillStyle =
      guard.state === 'ALERT' ? '#f43f5e' : guard.state === 'SUSPICIOUS' ? '#facc15' : '#94a3b8';
    ctx.fill();

    // Direction indicator
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, -3, 8, 6);
    ctx.restore();

    // Suspicion bar
    if (guard.suspicion > 0.05) {
      const bw = 26;
      const bh = 4;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(guard.x - bw / 2, guard.y - guard.radius - 12, bw, bh);
      ctx.fillStyle = guard.state === 'ALERT' ? '#f43f5e' : '#facc15';
      ctx.fillRect(guard.x - bw / 2, guard.y - guard.radius - 12, bw * guard.suspicion, bh);
    }
  }

  drawPlayer(ctx, player) {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Shadow blend ring
    if (player.inShadow) {
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, player.sneaking ? player.radius * 0.85 : player.radius, 0, Math.PI * 2);
    ctx.fillStyle = player.sneaking ? CONFIG.PLAYER.SNEAK_COLOR : CONFIG.PLAYER.COLOR;
    ctx.fill();
    ctx.restore();
  }

  drawMenu(ctx) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('CLOSE', CONFIG.LOGICAL_WIDTH / 2, 195);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText('Stay in the shadows. Collect the data cores. Reach the exit unseen.', CONFIG.LOGICAL_WIDTH / 2, 240);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('CLICK OR PRESS SPACE TO START', CONFIG.LOGICAL_WIDTH / 2, 330);
  }

  drawOverlay(ctx, title, subtitle, color) {
    ctx.fillStyle = 'rgba(7, 9, 13, 0.78)';
    ctx.fillRect(0, 0, CONFIG.LOGICAL_WIDTH, CONFIG.LOGICAL_HEIGHT);

    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(title, CONFIG.LOGICAL_WIDTH / 2, 240);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '16px sans-serif';
    ctx.fillText(subtitle, CONFIG.LOGICAL_WIDTH / 2, 290);
  }
}

/* ============================================================================
 * 8. MAIN GAME CONTROLLER
 * ========================================================================== */
class Game {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.hudOverlay = document.getElementById('hud-overlay');
    this.levelEl = document.getElementById('level-indicator');
    this.objectiveEl = document.getElementById('objective-indicator');
    this.stealthEl = document.getElementById('stealth-indicator');

    this.audio = new AudioSynth();
    this.renderer = new Renderer(this.canvas);
    this.input = new InputHandler(this.canvas, this);

    this.state = 'MENU'; // MENU | PLAYING | CAUGHT | LEVEL_COMPLETE | VICTORY
    this.currentLevelIndex = 0;
    this.lastTime = performance.now();

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  loadLevel(index) {
    const data = LEVELS[index];
    this.currentLevelIndex = index;
    this.player = new Player(data.playerStart.x, data.playerStart.y);
    this.walls = data.walls;
    this.shadowZones = data.shadows;
    this.exit = data.exit;
    this.cores = data.cores.map((c) => ({ x: c.x, y: c.y, collected: false }));
    this.guards = data.guards.map((g) => new Guard(g));
    this.noiseRings = [];
    this.wallSegments = this.buildWallSegments(this.walls);
    this.state = 'PLAYING';
    this.hudOverlay.classList.remove('hidden');
    this.updateHUD();
  }

  buildWallSegments(walls) {
    const segs = [];
    for (const w of walls) {
      segs.push({ x1: w.x, y1: w.y, x2: w.x + w.w, y2: w.y });
      segs.push({ x1: w.x + w.w, y1: w.y, x2: w.x + w.w, y2: w.y + w.h });
      segs.push({ x1: w.x + w.w, y1: w.y + w.h, x2: w.x, y2: w.y + w.h });
      segs.push({ x1: w.x, y1: w.y + w.h, x2: w.x, y2: w.y });
    }
    return segs;
  }

  handleKeyPress(key) {
    this.audio.init();
    if (key === 'm') {
      this.audio.toggleMute();
    } else if (key === 'r' && (this.state === 'PLAYING' || this.state === 'CAUGHT' || this.state === 'VICTORY')) {
      this.loadLevel(this.state === 'VICTORY' ? 0 : this.currentLevelIndex);
    } else if (key === ' ') {
      if (this.state === 'MENU') {
        this.loadLevel(0);
      } else if (this.state === 'LEVEL_COMPLETE') {
        this.advanceLevel();
      }
    }
  }

  handleCanvasClick() {
    this.audio.init();
    if (this.state === 'MENU') {
      this.loadLevel(0);
    } else if (this.state === 'CAUGHT') {
      this.loadLevel(this.currentLevelIndex);
    } else if (this.state === 'LEVEL_COMPLETE') {
      this.advanceLevel();
    } else if (this.state === 'VICTORY') {
      this.loadLevel(0);
    }
  }

  advanceLevel() {
    if (this.currentLevelIndex + 1 < LEVELS.length) {
      this.loadLevel(this.currentLevelIndex + 1);
    } else {
      this.state = 'VICTORY';
    }
  }

  update(dt) {
    if (this.state !== 'PLAYING') return;

    this.player.update(dt, this.input, this.walls, this.shadowZones, this.noiseRings);

    // Update noise rings
    for (let i = this.noiseRings.length - 1; i >= 0; i--) {
      const r = this.noiseRings[i];
      r.radius += 180 * dt;
      r.alpha -= 0.9 * dt;
      if (r.alpha <= 0 || r.radius >= r.maxRadius) {
        this.noiseRings.splice(i, 1);
      }
    }

    // Collect data cores
    for (const core of this.cores) {
      if (!core.collected && MathUtils.dist(this.player.x, this.player.y, core.x, core.y) < this.player.radius + 10) {
        core.collected = true;
        this.audio.playPickup();
      }
    }

    // Update guards
    for (const guard of this.guards) {
      const caught = guard.update(dt, this.player, this.walls, this.wallSegments, this.audio);
      if (caught) {
        this.state = 'CAUGHT';
        this.audio.playAlert();
        return;
      }
    }

    // Check exit
    const allCollected = this.cores.every((c) => c.collected);
    if (allCollected && MathUtils.pointInRect(this.player.x, this.player.y, this.exit)) {
      this.audio.playSuccess();
      this.state = this.currentLevelIndex + 1 < LEVELS.length ? 'LEVEL_COMPLETE' : 'VICTORY';
    }

    this.updateHUD();
  }

  updateHUD() {
    const levelData = LEVELS[this.currentLevelIndex];
    this.levelEl.textContent = levelData.name;

    const collected = this.cores.filter((c) => c.collected).length;
    this.objectiveEl.textContent = `DATA CORES: ${collected} / ${this.cores.length}`;

    const anyAlert = this.guards.some((g) => g.state === 'ALERT');
    const anySuspicious = this.guards.some((g) => g.state === 'SUSPICIOUS');

    this.stealthEl.className = 'hud-pill';
    if (anyAlert) {
      this.stealthEl.textContent = 'ALERT';
      this.stealthEl.classList.add('alert');
    } else if (anySuspicious) {
      this.stealthEl.textContent = 'SUSPICIOUS';
      this.stealthEl.classList.add('suspicious');
    } else if (this.player.inShadow) {
      this.stealthEl.textContent = 'SHADOWED';
      this.stealthEl.classList.add('shadow');
    } else {
      this.stealthEl.textContent = 'HIDDEN';
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.update(dt);
    this.renderer.render(this);

    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Game();
});
