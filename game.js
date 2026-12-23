(() => {
  "use strict";

  // Logical canvas resolution (16:9) scaled responsively to fit the viewport
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const STATE = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    CAUGHT: "CAUGHT",
    LEVEL_CLEAR: "LEVEL_CLEAR",
    VICTORY: "VICTORY",
  };

  const keys = Object.create(null);

  const game = {
    state: STATE.MENU,
    levelIndex: 0,
    lastTime: 0,
    alertLevel: 0, // 0 to 1
    hasObjective: false,
    player: null,
    guards: [],
    walls: [],
    objective: null,
    exitZone: null,
    particles: [],
  };

  // --- Level Definitions ---
  const LEVELS = [
    {
      name: "SECTOR 01 // PERIMETER",
      playerStart: { x: 70, y: 460 },
      objective: { x: 860, y: 80, radius: 12 },
      exitZone: { x: 40, y: 40, w: 64, h: 64 },
      walls: [
        { x: 0, y: 0, w: 960, h: 20 },
        { x: 0, y: 520, w: 960, h: 20 },
        { x: 0, y: 0, w: 20, h: 540 },
        { x: 940, y: 0, w: 20, h: 540 },
        { x: 180, y: 120, w: 28, h: 280 },
        { x: 380, y: 20, w: 28, h: 220 },
        { x: 380, y: 340, w: 28, h: 180 },
        { x: 580, y: 160, w: 28, h: 240 },
        { x: 740, y: 160, w: 120, h: 28 },
      ],
      guards: [
        {
          waypoints: [
            { x: 270, y: 100 },
            { x: 270, y: 440 },
          ],
          speed: 95,
          fov: Math.PI / 3,
          viewDist: 190,
        },
        {
          waypoints: [
            { x: 480, y: 440 },
            { x: 480, y: 100 },
          ],
          speed: 105,
          fov: Math.PI / 3,
          viewDist: 200,
        },
        {
          waypoints: [
            { x: 680, y: 80 },
            { x: 860, y: 240 },
            { x: 680, y: 420 },
          ],
          speed: 110,
          fov: Math.PI / 3.2,
          viewDist: 200,
        },
      ],
    },
    {
      name: "SECTOR 02 // SERVER VAULT",
      playerStart: { x: 60, y: 270 },
      objective: { x: 480, y: 270, radius: 12 },
      exitZone: { x: 860, y: 238, w: 64, h: 64 },
      walls: [
        { x: 0, y: 0, w: 960, h: 20 },
        { x: 0, y: 520, w: 960, h: 20 },
        { x: 0, y: 0, w: 20, h: 540 },
        { x: 940, y: 0, w: 20, h: 540 },
        { x: 180, y: 90, w: 24, h: 140 },
        { x: 180, y: 310, w: 24, h: 140 },
        { x: 350, y: 160, w: 260, h: 24 },
        { x: 350, y: 356, w: 260, h: 24 },
        { x: 740, y: 90, w: 24, h: 140 },
        { x: 740, y: 310, w: 24, h: 140 },
      ],
      guards: [
        {
          waypoints: [
            { x: 260, y: 80 },
            { x: 260, y: 460 },
          ],
          speed: 115,
          fov: Math.PI / 3,
          viewDist: 200,
        },
        {
          waypoints: [
            { x: 410, y: 220 },
            { x: 550, y: 220 },
            { x: 550, y: 320 },
            { x: 410, y: 320 },
          ],
          speed: 95,
          fov: Math.PI / 2.8,
          viewDist: 175,
        },
        {
          waypoints: [
            { x: 670, y: 460 },
            { x: 670, y: 80 },
          ],
          speed: 120,
          fov: Math.PI / 3,
          viewDist: 205,
        },
      ],
    },
    {
      name: "SECTOR 03 // BLACKSITE CORE",
      playerStart: { x: 65, y: 470 },
      objective: { x: 880, y: 70, radius: 12 },
      exitZone: { x: 40, y: 40, w: 64, h: 64 },
      walls: [
        { x: 0, y: 0, w: 960, h: 20 },
        { x: 0, y: 520, w: 960, h: 20 },
        { x: 0, y: 0, w: 20, h: 540 },
        { x: 940, y: 0, w: 20, h: 540 },
        { x: 150, y: 140, w: 180, h: 24 },
        { x: 150, y: 280, w: 24, h: 160 },
        { x: 330, y: 260, w: 180, h: 24 },
        { x: 486, y: 100, w: 24, h: 184 },
        { x: 650, y: 220, w: 24, h: 220 },
        { x: 650, y: 100, w: 170, h: 24 },
      ],
      guards: [
        {
          waypoints: [
            { x: 240, y: 80 },
            { x: 430, y: 80 },
            { x: 430, y: 200 },
            { x: 240, y: 200 },
          ],
          speed: 115,
          fov: Math.PI / 3,
          viewDist: 200,
        },
        {
          waypoints: [
            { x: 240, y: 460 },
            { x: 580, y: 460 },
            { x: 580, y: 340 },
            { x: 240, y: 340 },
          ],
          speed: 125,
          fov: Math.PI / 3,
          viewDist: 210,
        },
        {
          waypoints: [
            { x: 760, y: 460 },
            { x: 760, y: 180 },
            { x: 880, y: 180 },
            { x: 880, y: 460 },
          ],
          speed: 130,
          fov: Math.PI / 2.8,
          viewDist: 210,
        },
      ],
    },
  ];

  // --- Initialization & Responsive Canvas ---
  function resizeCanvas() {
    const aspect = LOGICAL_WIDTH / LOGICAL_HEIGHT;
    const vw = window.innerWidth - 24;
    const vh = window.innerHeight - 24;

    let displayW = vw;
    let displayH = vw / aspect;

    if (displayH > vh) {
      displayH = vh;
      displayW = vh * aspect;
    }

    canvas.width = LOGICAL_WIDTH;
    canvas.height = LOGICAL_HEIGHT;
    canvas.style.width = `${Math.floor(displayW)}px`;
    canvas.style.height = `${Math.floor(displayH)}px`;
  }

  function createPlayer(x, y) {
    return {
      x,
      y,
      radius: 11,
      speed: 175,
      sneakSpeed: 95,
      sneaking: false,
      angle: 0,
    };
  }

  function createGuard(def) {
    const start = def.waypoints[0];
    return {
      x: start.x,
      y: start.y,
      radius: 12,
      waypoints: def.waypoints,
      targetIndex: 1 % def.waypoints.length,
      speed: def.speed,
      fov: def.fov,
      viewDist: def.viewDist,
      angle: 0,
      alerted: false,
    };
  }

  function loadLevel(index) {
    const level = LEVELS[index];
    game.levelIndex = index;
    game.alertLevel = 0;
    game.hasObjective = false;
    game.player = createPlayer(level.playerStart.x, level.playerStart.y);
    game.walls = level.walls.map((w) => ({ ...w }));
    game.objective = { ...level.objective };
    game.exitZone = { ...level.exitZone };
    game.guards = level.guards.map(createGuard);
    game.particles = [];
  }

  function initGame() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    loadLevel(0);
    requestAnimationFrame(gameLoop);
  }

  // --- Input Handling ---
  function onKeyDown(e) {
    const code = e.code;
    keys[code] = true;

    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(
        code
      )
    ) {
      e.preventDefault();
    }

    if (code === "Space" || code === "Enter") {
      if (game.state === STATE.MENU) {
        game.state = STATE.PLAYING;
      } else if (game.state === STATE.CAUGHT) {
        loadLevel(game.levelIndex);
        game.state = STATE.PLAYING;
      } else if (game.state === STATE.LEVEL_CLEAR) {
        loadLevel(game.levelIndex + 1);
        game.state = STATE.PLAYING;
      } else if (game.state === STATE.VICTORY) {
        loadLevel(0);
        game.state = STATE.PLAYING;
      }
    }

    if (code === "KeyR" && game.state === STATE.PLAYING) {
      loadLevel(game.levelIndex);
    }
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  // --- Geometry & Collision Helpers ---
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function circleRectCollides(cx, cy, cr, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function resolveWallCollisions(entity, walls) {
    for (const wall of walls) {
      const closestX = clamp(entity.x, wall.x, wall.x + wall.w);
      const closestY = clamp(entity.y, wall.y, wall.y + wall.h);
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < entity.radius * entity.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = entity.radius - dist;
        entity.x += (dx / dist) * overlap;
        entity.y += (dy / dist) * overlap;
      }
    }
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const rX = bx - ax;
    const rY = by - ay;
    const sX = dx - cx;
    const sY = dy - cy;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) < 1e-6) return false;

    const u = ((cx - ax) * rY - (cy - ay) * rX) / denom;
    const t = ((cx - ax) * sY - (cy - ay) * sX) / denom;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    const left = rect.x;
    const right = rect.x + rect.w;
    const top = rect.y;
    const bottom = rect.y + rect.h;

    return (
      segmentsIntersect(x1, y1, x2, y2, left, top, right, top) ||
      segmentsIntersect(x1, y1, x2, y2, right, top, right, bottom) ||
      segmentsIntersect(x1, y1, x2, y2, right, bottom, left, bottom) ||
      segmentsIntersect(x1, y1, x2, y2, left, bottom, left, top)
    );
  }

  function normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  }

  function canGuardSeePlayer(guard, player, walls) {
    const dx = player.x - guard.x;
    const dy = player.y - guard.y;
    const dist = Math.hypot(dx, dy);

    // Sneaking reduces effective detection range slightly
    const maxDist = player.sneaking ? guard.viewDist * 0.78 : guard.viewDist;
    if (dist > maxDist) return false;

    const angleToPlayer = Math.atan2(dy, dx);
    const angleDiff = Math.abs(normalizeAngle(angleToPlayer - guard.angle));
    if (angleDiff > guard.fov * 0.5) return false;

    for (const wall of walls) {
      if (segmentIntersectsRect(guard.x, guard.y, player.x, player.y, wall)) {
        return false;
      }
    }
    return true;
  }

  // --- Update Logic ---
  function updatePlayer(dt) {
    const p = game.player;
    let mx = 0;
    let my = 0;

    if (keys["KeyW"] || keys["ArrowUp"]) my -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) my += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;

    p.sneaking = Boolean(keys["ShiftLeft"] || keys["ShiftRight"]);

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;

      const speed = p.sneaking ? p.sneakSpeed : p.speed;
      p.x += mx * speed * dt;
      p.y += my * speed * dt;
      p.angle = Math.atan2(my, mx);

      resolveWallCollisions(p, game.walls);
    }

    // Objective pickup
    if (!game.hasObjective) {
      const distToObj = Math.hypot(
        p.x - game.objective.x,
        p.y - game.objective.y
      );
      if (distToObj < p.radius + game.objective.radius + 4) {
        game.hasObjective = true;
        spawnBurst(game.objective.x, game.objective.y, "#38bdf8", 18);
      }
    }

    // Extraction check
    if (
      game.hasObjective &&
      circleRectCollides(p.x, p.y, p.radius, game.exitZone)
    ) {
      if (game.levelIndex + 1 < LEVELS.length) {
        game.state = STATE.LEVEL_CLEAR;
      } else {
        game.state = STATE.VICTORY;
      }
    }
  }

  function updateGuards(dt) {
    let anySpotted = false;

    for (const g of game.guards) {
      const target = g.waypoints[g.targetIndex];
      const dx = target.x - g.x;
      const dy = target.y - g.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        g.targetIndex = (g.targetIndex + 1) % g.waypoints.length;
      } else {
        const vx = (dx / dist) * g.speed * dt;
        const vy = (dy / dist) * g.speed * dt;
        g.x += vx;
        g.y += vy;

        const desiredAngle = Math.atan2(dy, dx);
        const diff = normalizeAngle(desiredAngle - g.angle);
        g.angle += diff * Math.min(1, dt * 8);
      }

      g.alerted = canGuardSeePlayer(g, game.player, game.walls);
      if (g.alerted) {
        anySpotted = true;
      }
    }

    if (anySpotted) {
      game.alertLevel = Math.min(1, game.alertLevel + dt * 2.4);
      if (game.alertLevel >= 1) {
        game.state = STATE.CAUGHT;
      }
    } else {
      game.alertLevel = Math.max(0, game.alertLevel - dt * 1.2);
    }
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 40 + Math.random() * 110;
      game.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
      });
    }
  }

  function updateParticles(dt) {
    for (let i = game.particles.length - 1; i >= 0; i--) {
      const pt = game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        game.particles.splice(i, 1);
      }
    }
  }

  // --- Rendering ---
  function drawGrid() {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.05)";
    ctx.lineWidth = 1;
    const step = 40;

    ctx.beginPath();
    for (let x = step; x < LOGICAL_WIDTH; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, LOGICAL_HEIGHT);
    }
    for (let y = step; y < LOGICAL_HEIGHT; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(LOGICAL_WIDTH, y);
    }
    ctx.stroke();
  }

  function drawWalls() {
    for (const wall of game.walls) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);
    }
  }

  function drawExitZone() {
    const z = game.exitZone;
    const active = game.hasObjective;

    ctx.save();
    ctx.fillStyle = active
      ? "rgba(34, 197, 94, 0.18)"
      : "rgba(148, 163, 184, 0.08)";
    ctx.strokeStyle = active ? "#22c55e" : "#475569";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeRect(z.x, z.y, z.w, z.h);
    ctx.setLineDash([]);

    ctx.fillStyle = active ? "#4ade80" : "#64748b";
    ctx.font = "bold 11px monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", z.x + z.w / 2, z.y + z.h / 2 + 4);
    ctx.restore();
  }

  function drawObjective() {
    if (game.hasObjective) return;
    const o = game.objective;
    const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.15;

    ctx.save();
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius * pulse, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius * 0.65, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.restore();
  }

  function drawGuards() {
    for (const g of game.guards) {
      // Vision cone
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.arc(
        g.x,
        g.y,
        g.viewDist,
        g.angle - g.fov * 0.5,
        g.angle + g.fov * 0.5
      );
      ctx.closePath();
      ctx.fillStyle = g.alerted
        ? "rgba(239, 68, 68, 0.28)"
        : "rgba(250, 204, 21, 0.12)";
      ctx.fill();
      ctx.restore();

      // Guard body
      ctx.save();
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fillStyle = g.alerted ? "#ef4444" : "#f59e0b";
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = game.player;
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = p.sneaking ? "#38bdf8" : "#e2e8f0";
    ctx.fill();
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Direction indicator
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(
      p.x + Math.cos(p.angle) * (p.radius + 6),
      p.y + Math.sin(p.angle) * (p.radius + 6)
    );
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
      ctx.restore();
    }
  }

  function drawHUD() {
    const level = LEVELS[game.levelIndex];
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(24, 24, 270, 34);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 12px monospace";
    ctx.textAlign = "left";
    ctx.fillText(level.name, 34, 45);

    // Objective status
    ctx.fillStyle = game.hasObjective ? "#4ade80" : "#38bdf8";
    ctx.textAlign = "right";
    ctx.fillText(
      game.hasObjective ? "DATA SECURED — REACH EXIT" : "OBJECTIVE: STEAL DATA",
      LOGICAL_WIDTH - 32,
      45
    );

    // Alert meter
    if (game.alertLevel > 0.01) {
      const barW = 180;
      const barX = (LOGICAL_WIDTH - barW) / 2;
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(barX, 26, barW, 14);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(barX + 2, 28, (barW - 4) * game.alertLevel, 10);
    }
    ctx.restore();
  }

  function drawOverlay(title, subtitle, hint) {
    ctx.save();
    ctx.fillStyle = "rgba(5, 7, 10, 0.78)";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 46px monospace";
    ctx.fillText(title, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 36);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px monospace";
    ctx.fillText(subtitle, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 8);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 14px monospace";
    ctx.fillText(hint, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 54);
    ctx.restore();
  }

  function renderGame() {
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    drawGrid();
    drawExitZone();
    drawWalls();
    drawObjective();
    drawGuards();
    drawPlayer();
    drawParticles();
    drawHUD();

    if (game.state === STATE.MENU) {
      drawOverlay(
        "CLOSE",
        "WASD / Arrows: Move   |   Shift: Sneak   |   R: Restart",
        "PRESS SPACE OR ENTER TO INFILTRATE"
      );
    } else if (game.state === STATE.CAUGHT) {
      drawOverlay(
        "DETECTED",
        "Security locked down the sector.",
        "PRESS SPACE OR ENTER TO RETRY"
      );
    } else if (game.state === STATE.LEVEL_CLEAR) {
      drawOverlay(
        "SECTOR CLEARED",
        "Data extracted without compromise.",
        "PRESS SPACE OR ENTER FOR NEXT SECTOR"
      );
    } else if (game.state === STATE.VICTORY) {
      drawOverlay(
        "MISSION COMPLETE",
        "All sectors infiltrated. Ghost protocol intact.",
        "PRESS SPACE OR ENTER TO PLAY AGAIN"
      );
    }
  }

  // --- Main Loop ---
  function gameLoop(timestamp) {
    const dt = Math.min(0.05, (timestamp - game.lastTime) / 1000 || 0);
    game.lastTime = timestamp;

    if (game.state === STATE.PLAYING) {
      updatePlayer(dt);
      updateGuards(dt);
      updateParticles(dt);
    }

    renderGame();
    requestAnimationFrame(gameLoop);
  }

  initGame();
})();
