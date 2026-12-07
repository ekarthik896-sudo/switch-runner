(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const groundY = 448;
  const worldWidth = 1800;
  const phases = [
    {
      name: "The Garden Gate",
      hint: "Pass the leaf switch, then turn back through the gate.",
      startX: 432,
      switchX: 742,
      exitX: 150
    },
    {
      name: "The New Bridge",
      hint: "Follow the low path, cross the switch, climb the ramp, then run left over the bridge.",
      startX: 170,
      switchX: 720,
      exitX: 330,
      bridgeStart: 300,
      bridgeGapStart: 455,
      bridgeGapEnd: 565,
      bridgeEnd: 760,
      deckStart: 760,
      rampStart: 850,
      rampEnd: 1050,
      platformEnd: 1150,
      bridgeY: 322
    },
    {
      name: "Stepping Stones",
      hint: "Pass all three stones and the switch, then turn back and climb to the high ledge.",
      startX: 170,
      switchX: 920,
      exitX: 210,
      goalY: 285,
      ledgeStart: 160,
      ledgeEnd: 360,
      flatStoneY: 432,
      stones: [
        { x: 260, width: 160, y: 330 },
        { x: 480, width: 160, y: 370 },
        { x: 700, width: 160, y: 410 }
      ]
    },
    {
      name: "The Hollow Tree",
      hint: "Pass the sealed trunk, cross the acorn switch, then return through the tunnel to the flag.",
      startX: 540,
      switchX: 780,
      exitX: 260,
      treeStart: 190,
      treeEnd: 500,
      tunnelStart: 220,
      tunnelEnd: 445,
      doorX: 435,
      doorWidth: 30,
      doorTop: 333
    }
  ];
  const gate = { x: 328, width: 76, top: 333 };
  const keys = new Set();
  const player = { x: 432, y: groundY - 44, width: 30, height: 44, vy: 0, speed: 310, grounded: true };
  const phasePill = document.querySelector(".phase-pill");
  const hint = document.querySelector(".hint");
  let phaseIndex = 0;
  let cameraX = 0;
  let switchActive = false;
  let complete = false;
  let jumpQueued = false;
  let lastTime = 0;
  let elapsed = 0;
  let toastUntil = 0;

  function currentPhase() {
    return phases[phaseIndex];
  }

  function updatePhaseUi() {
    phasePill.textContent = `PHASE ${phaseIndex + 1} · ${currentPhase().name.toUpperCase()}`;
    hint.textContent = currentPhase().hint;
    document.title = `Switch Runner — ${currentPhase().name}`;
  }

  function restart() {
    player.x = currentPhase().startX;
    player.y = groundY - player.height;
    player.vy = 0;
    player.grounded = true;
    cameraX = 0;
    switchActive = false;
    complete = false;
    jumpQueued = false;
    elapsed = 0;
    toastUntil = 0;
  }

  function advancePhase() {
    if (phaseIndex >= phases.length - 1) return;
    phaseIndex += 1;
    updatePhaseUi();
    restart();
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " ", "enter"].includes(key)) event.preventDefault();
    if (key === "r") restart();
    if (key === "enter" && complete) advancePhase();
    if ((key === " " || key === "arrowup") && !event.repeat) jumpQueued = true;
    keys.add(key);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  function update(dt) {
    elapsed += dt;
    if (complete) return;

    const phase = currentPhase();
    const oldCenter = player.x + player.width / 2;
    const oldFootY = player.y + player.height;
    const wasGrounded = player.grounded;
    const moveLeft = keys.has("a") || keys.has("arrowleft");
    const moveRight = keys.has("d") || keys.has("arrowright");
    let direction = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    if (moveLeft && moveRight) direction = 0;

    const previousX = player.x;
    player.x += direction * player.speed * dt;
    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x));

    if ((phaseIndex === 0 || phaseIndex === 3) && !switchActive) {
      const barrier = phaseIndex === 0
        ? { left: gate.x, right: gate.x + gate.width }
        : { left: phase.doorX, right: phase.doorX + phase.doorWidth };
      if (previousX + player.width <= barrier.left && player.x + player.width > barrier.left) {
        player.x = barrier.left - player.width;
      } else if (previousX >= barrier.right && player.x < barrier.right) {
        player.x = barrier.right;
      }
    }

    const newCenter = player.x + player.width / 2;
    if (!switchActive && oldCenter < phase.switchX && newCenter >= phase.switchX) {
      switchActive = true;
      toastUntil = elapsed + 2.8;
    }

    let jumped = false;
    if (jumpQueued && player.grounded) {
      player.vy = -640;
      player.grounded = false;
      jumped = true;
    }
    jumpQueued = false;

    player.vy += 1650 * dt;
    player.y += player.vy * dt;

    const footY = player.y + player.height;
    if (phaseIndex === 1 || phaseIndex === 2) {
      const platformY = getPlatformSurfaceY(newCenter);
      const landedOnPlatform = platformY !== null
        && player.vy >= 0
        && oldFootY <= platformY
        && footY >= platformY;
      const rampY = getRampSurfaceY(newCenter);

      if (landedOnPlatform || (platformY !== null && oldFootY <= platformY + 2 && footY >= platformY)) {
        player.y = platformY - player.height;
        player.vy = 0;
        player.grounded = true;
      } else if (rampY !== null && wasGrounded && !jumped && player.y + player.height >= rampY) {
        player.y = rampY - player.height;
        player.vy = 0;
        player.grounded = true;
      } else if (player.y + player.height >= groundY) {
        player.y = groundY - player.height;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.grounded = false;
      }
    } else if (player.y + player.height >= groundY) {
      player.y = groundY - player.height;
      player.vy = 0;
      player.grounded = true;
    } else {
      player.grounded = false;
    }

    const targetCamera = Math.max(0, Math.min(worldWidth - W, player.x - W * .45));
    cameraX += (targetCamera - cameraX) * Math.min(1, dt * 7);
    const reachedFlag = newCenter <= phase.exitX + 38;
    const goalY = phase.goalY ?? (phaseIndex === 1 ? phase.bridgeY : groundY);
    const onGoalSurface = player.y + player.height <= goalY + 2;
    if (switchActive && reachedFlag && onGoalSurface) complete = true;
  }

  function getRampSurfaceY(x) {
    if (phaseIndex !== 1) return null;
    const phase = currentPhase();
    if (x < phase.rampStart || x > phase.rampEnd) return null;
    const progress = (x - phase.rampStart) / (phase.rampEnd - phase.rampStart);
    return groundY + (phase.bridgeY - groundY) * progress;
  }

  function getPlatformSurfaceY(x) {
    const phase = currentPhase();
    if (phaseIndex === 1) {
      if (x >= phase.deckStart && x <= phase.platformEnd) return phase.bridgeY;
      if (x < phase.bridgeStart || x > phase.bridgeEnd) return null;
      if (switchActive || x < phase.bridgeGapStart || x > phase.bridgeGapEnd) return phase.bridgeY;
    }

    if (phaseIndex === 2) {
      if (x >= phase.ledgeStart && x <= phase.ledgeEnd) return phase.goalY;
      for (let i = 0; i < phase.stones.length; i++) {
        const stone = phase.stones[i];
        if (x >= stone.x && x <= stone.x + stone.width) {
          return switchActive ? stone.y : phase.flatStoneY;
        }
      }
    }

    return null;
  }

  function roundedRect(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function drawCloud(x, y, scale = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffffa8";
    ctx.beginPath();
    ctx.ellipse(0, 9, 43, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(-18, 3, 18, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(2, -4, 23, 21, 0, 0, Math.PI * 2);
    ctx.ellipse(24, 4, 17, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-.5);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, size);
    ctx.bezierCurveTo(-size * .85, size * .2, -size * .58, -size * .8, 0, -size);
    ctx.bezierCurveTo(size * .72, -size * .55, size * .8, size * .3, 0, size);
    ctx.fill();
    ctx.strokeStyle = "#ffffffb8";
    ctx.lineWidth = Math.max(1, size * .07);
    ctx.beginPath();
    ctx.moveTo(0, size * .75);
    ctx.lineTo(0, -size * .72);
    ctx.moveTo(0, size * .05);
    ctx.lineTo(-size * .37, -size * .27);
    ctx.moveTo(0, -size * .2);
    ctx.lineTo(size * .35, -size * .48);
    ctx.stroke();
    ctx.restore();
  }

  function drawBridgeIcon(cx, cy, size, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * .22);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - size, cy + size * .55);
    ctx.lineTo(cx + size, cy + size * .55);
    ctx.moveTo(cx - size * .7, cy + size * .4);
    ctx.lineTo(cx - size * .7, cy - size * .1);
    ctx.quadraticCurveTo(cx, cy - size * 1.1, cx + size * .7, cy - size * .1);
    ctx.lineTo(cx + size * .7, cy + size * .4);
    ctx.stroke();
  }

  function drawStairIcon(cx, cy, size, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * .24);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - size, cy + size * .6);
    ctx.lineTo(cx - size * .3, cy + size * .6);
    ctx.lineTo(cx - size * .3, cy);
    ctx.lineTo(cx + size * .3, cy);
    ctx.lineTo(cx + size * .3, cy - size * .6);
    ctx.lineTo(cx + size, cy - size * .6);
    ctx.stroke();
  }

  function drawAcornIcon(cx, cy, size, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * .48, -size * .72);
    ctx.lineTo(size * .63, -size * .18);
    ctx.quadraticCurveTo(size * .68, size * .72, 0, size);
    ctx.quadraticCurveTo(-size * .68, size * .72, -size * .63, -size * .18);
    ctx.lineTo(-size * .48, -size * .72);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -size * .53, size * .65, size * .28, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff4d8";
    ctx.lineWidth = Math.max(1, size * .09);
    ctx.beginPath();
    ctx.moveTo(0, -size * .77);
    ctx.lineTo(size * .1, -size * 1.08);
    ctx.moveTo(-size * .28, -size * .22);
    ctx.lineTo(size * .28, -size * .22);
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#a9dfd9");
    sky.addColorStop(.7, "#d4efcf");
    sky.addColorStop(1, "#e8f1c7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#ffe89c";
    ctx.beginPath();
    ctx.arc(790, 105, 39, 0, Math.PI * 2);
    ctx.fill();

    drawCloud(140 - cameraX * .12 % 1120, 103, 1);
    drawCloud(530 - cameraX * .12 % 1120, 145, .72);
    drawCloud(930 - cameraX * .12 % 1120, 93, .86);

    ctx.fillStyle = "#a8d7a5";
    ctx.beginPath();
    ctx.moveTo(0, 330);
    for (let x = 0; x <= W + 80; x += 80) {
      const y = 309 + Math.sin((x + cameraX * .18) * .012) * 28;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, groundY);
    ctx.lineTo(0, groundY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#8fc895";
    ctx.beginPath();
    ctx.moveTo(0, 374);
    for (let x = 0; x <= W + 70; x += 70) {
      const y = 359 + Math.sin((x + cameraX * .3) * .016 + 1.8) * 19;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, groundY);
    ctx.lineTo(0, groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround() {
    ctx.fillStyle = "#79b866";
    ctx.fillRect(0, groundY, worldWidth, H - groundY);
    ctx.fillStyle = "#a5d777";
    ctx.fillRect(0, groundY, worldWidth, 9);
    ctx.fillStyle = "#5f9e58";
    for (let x = 20; x < worldWidth; x += 74) {
      ctx.fillRect(x, groundY + 27 + (x % 3) * 4, 24, 4);
      ctx.fillRect(x + 33, groundY + 51, 14, 3);
    }

    for (let x = 30; x < worldWidth; x += 104) {
      if ((phaseIndex === 0 && Math.abs(x - gate.x) < 70) || Math.abs(x - currentPhase().switchX) < 42) continue;
      const colors = ["#fff4d6", "#f7b9ba", "#f8db83"];
      const color = colors[Math.floor(x / 104) % colors.length];
      ctx.fillStyle = "#43885d";
      ctx.fillRect(x, groundY - 17, 2, 17);
      ctx.fillStyle = color;
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.arc(x + 1 + Math.cos(angle) * 4, groundY - 19 + Math.sin(angle) * 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#e9ab44";
      ctx.beginPath();
      ctx.arc(x + 1, groundY - 19, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTreeScene() {
    if (phaseIndex !== 3) return;
    const phase = currentPhase();
    const trunk = ctx.createLinearGradient(phase.treeStart, 0, phase.treeEnd, 0);
    trunk.addColorStop(0, "#70462f");
    trunk.addColorStop(.4, "#a66b42");
    trunk.addColorStop(1, "#70472f");

    ctx.fillStyle = "#73aa68";
    for (let i = 0; i < 7; i++) {
      const x = phase.treeStart + 10 + i * 48;
      const y = 93 + Math.sin(i * 1.7) * 24;
      ctx.beginPath();
      ctx.ellipse(x, y, 56, 49, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = trunk;
    ctx.beginPath();
    ctx.moveTo(phase.treeStart + 86, -15);
    ctx.bezierCurveTo(phase.treeStart + 122, 91, phase.treeStart + 59, 186, phase.treeStart + 78, 286);
    ctx.bezierCurveTo(phase.treeStart + 85, 353, phase.treeStart + 33, 398, phase.treeStart - 12, groundY);
    ctx.lineTo(phase.treeEnd + 31, groundY);
    ctx.bezierCurveTo(phase.treeEnd - 25, 389, phase.treeEnd - 37, 344, phase.treeEnd - 23, 276);
    ctx.bezierCurveTo(phase.treeEnd - 4, 179, phase.treeEnd - 81, 92, phase.treeEnd - 59, -15);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#d2935c88";
    ctx.lineWidth = 5;
    for (let i = 0; i < 5; i++) {
      const x = phase.treeStart + 65 + i * 48;
      ctx.beginPath();
      ctx.moveTo(x, 32);
      ctx.bezierCurveTo(x - 20, 125, x + 17, 211, x - 5, 302);
      ctx.stroke();
    }

    ctx.fillStyle = "#46362d";
    ctx.beginPath();
    ctx.moveTo(phase.tunnelStart, groundY);
    ctx.lineTo(phase.tunnelStart, phase.doorTop + 43);
    ctx.quadraticCurveTo(phase.tunnelStart + 6, phase.doorTop, phase.tunnelStart + 48, phase.doorTop);
    ctx.lineTo(phase.tunnelEnd + 21, phase.doorTop);
    ctx.quadraticCurveTo(phase.tunnelEnd + 40, phase.doorTop + 5, phase.tunnelEnd + 40, phase.doorTop + 38);
    ctx.lineTo(phase.tunnelEnd + 40, groundY);
    ctx.closePath();
    ctx.fill();

    const tunnelLight = ctx.createLinearGradient(phase.tunnelStart, 0, phase.tunnelEnd + 40, 0);
    tunnelLight.addColorStop(0, "#594438");
    tunnelLight.addColorStop(.75, "#755239");
    tunnelLight.addColorStop(1, "#a36a3c");
    ctx.fillStyle = tunnelLight;
    ctx.fillRect(phase.tunnelStart + 6, groundY - 19, phase.tunnelEnd + 34 - phase.tunnelStart, 19);
    ctx.fillStyle = "#d4995b";
    ctx.fillRect(phase.tunnelStart + 10, groundY - 5, phase.tunnelEnd + 29 - phase.tunnelStart, 3);

    ctx.strokeStyle = "#c38b54";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(phase.doorX - 11, groundY - 2);
    ctx.lineTo(phase.doorX - 11, phase.doorTop + 30);
    ctx.quadraticCurveTo(phase.doorX + phase.doorWidth / 2, phase.doorTop - 15, phase.doorX + phase.doorWidth + 11, phase.doorTop + 30);
    ctx.lineTo(phase.doorX + phase.doorWidth + 11, groundY - 2);
    ctx.stroke();

    if (!switchActive) {
      ctx.fillStyle = "#9c6038";
      ctx.fillRect(phase.doorX, phase.doorTop + 8, phase.doorWidth, groundY - phase.doorTop - 8);
      ctx.fillStyle = "#c78950";
      ctx.fillRect(phase.doorX + 5, phase.doorTop + 14, phase.doorWidth - 10, 5);
      ctx.fillRect(phase.doorX + 5, phase.doorTop + 39, phase.doorWidth - 10, 5);
      drawAcornIcon(phase.doorX + phase.doorWidth / 2, phase.doorTop + 66, 11, "#f2c276");
      ctx.fillStyle = "#593b2b";
      ctx.fillRect(phase.doorX + 12, phase.doorTop + 91, 6, 3);
    } else {
      ctx.strokeStyle = "#d59b57";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(phase.doorX - 1, groundY - 1);
      ctx.lineTo(phase.doorX - 1, phase.doorTop + 33);
      ctx.quadraticCurveTo(phase.doorX + phase.doorWidth / 2, phase.doorTop - 14, phase.doorX + phase.doorWidth + 1, phase.doorTop + 33);
      ctx.lineTo(phase.doorX + phase.doorWidth + 1, groundY - 1);
      ctx.stroke();
      drawAcornIcon(phase.doorX + phase.doorWidth / 2, phase.doorTop + 48, 7, "#f2c276");
      ctx.fillStyle = "#f4d47e";
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = .5 + Math.sin(elapsed * 4 + i) * .3;
        ctx.fillRect(phase.doorX - 20 + i * 19, phase.doorTop + 25 + (i % 2) * 42, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawBridgeCourse() {
    if (phaseIndex !== 1) return;
    const phase = currentPhase();
    const y = phase.bridgeY;
    const drawSection = (start, end) => {
      ctx.fillStyle = "#795b3e";
      ctx.fillRect(start, y, end - start, 14);
      ctx.fillStyle = "#c89860";
      ctx.fillRect(start, y, end - start, 8);
      ctx.fillStyle = "#e3b777";
      for (let x = start + 18; x < end; x += 34) {
        ctx.fillRect(x, y + 1, 3, 6);
      }
      ctx.fillStyle = "#398f88";
      ctx.fillRect(start, y + 11, end - start, 3);
    };

    drawSection(phase.deckStart, phase.platformEnd);
    if (switchActive) {
      drawSection(phase.bridgeStart, phase.bridgeEnd);
      drawBridgeIcon(phase.bridgeStart + 24, y - 10, 9, "#55b8a9");
      drawBridgeIcon(phase.bridgeEnd - 24, y - 10, 9, "#55b8a9");
      ctx.fillStyle = "#74c7ae";
      for (let i = 0; i < 5; i++) {
        const x = phase.bridgeStart + 62 + i * 51;
        ctx.globalAlpha = .45 + Math.sin(elapsed * 4 + i) * .3;
        ctx.fillRect(x, y - 8 - (i % 2) * 5, 3, 3);
      }
      ctx.globalAlpha = 1;
    } else {
      drawSection(phase.bridgeStart, phase.bridgeGapStart);
      drawSection(phase.bridgeGapEnd, phase.bridgeEnd);
      ctx.strokeStyle = "#98704c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(phase.bridgeGapStart + 9, y + 7);
      ctx.lineTo(phase.bridgeGapStart + 27, y + 20);
      ctx.moveTo(phase.bridgeGapEnd - 10, y + 7);
      ctx.lineTo(phase.bridgeGapEnd - 31, y + 25);
      ctx.stroke();
      drawBridgeIcon(phase.bridgeStart + 24, y - 10, 9, "#55b8a9");
      drawBridgeIcon(phase.bridgeEnd - 24, y - 10, 9, "#55b8a9");
    }

    ctx.fillStyle = "#70b95f";
    ctx.beginPath();
    ctx.moveTo(phase.rampStart, groundY);
    ctx.lineTo(phase.rampEnd, y);
    ctx.lineTo(phase.rampEnd, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#a9df75";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(phase.rampStart, groundY - 2);
    ctx.lineTo(phase.rampEnd, y - 2);
    ctx.stroke();

    ctx.fillStyle = "#d2e991";
    for (let i = 0; i < 7; i++) {
      const progress = (i + 1) / 8;
      const x = phase.rampStart + (phase.rampEnd - phase.rampStart) * progress;
      const grassY = groundY + (y - groundY) * progress;
      ctx.fillRect(x, grassY - 9, 8, 3);
      ctx.fillRect(x + 12, grassY - 4, 5, 2);
    }
  }

  function drawStonesCourse() {
    if (phaseIndex !== 2) return;
    const phase = currentPhase();
    const drawStone = (x, y, width, raised) => {
      ctx.fillStyle = "#647769";
      ctx.beginPath();
      ctx.roundRect(x, y, width, 16, 7);
      ctx.fill();
      ctx.fillStyle = raised ? "#a99bc9" : "#b2bcae";
      ctx.beginPath();
      ctx.roundRect(x + 4, y, width - 8, 7, 5);
      ctx.fill();
      ctx.fillStyle = "#d5d9c8";
      ctx.fillRect(x + 13, y + 9, 20, 2);
      ctx.fillRect(x + width - 31, y + 11, 12, 2);
      if (raised) drawStairIcon(x + width / 2, y + 6, 9, "#74649e");
    };

    ctx.fillStyle = "#66865f";
    ctx.fillRect(phase.ledgeStart, phase.goalY + 15, phase.ledgeEnd - phase.ledgeStart, 7);
    drawStone(phase.ledgeStart, phase.goalY, phase.ledgeEnd - phase.ledgeStart, true);

    for (let i = 0; i < phase.stones.length; i++) {
      const stone = phase.stones[i];
      drawStone(stone.x, switchActive ? stone.y : phase.flatStoneY, stone.width, switchActive);
    }
  }

  function drawExitFlag() {
    const phase = currentPhase();
    const x = phase.exitX;
    const baseY = phaseIndex === 2 ? phase.goalY : (phaseIndex === 1 ? phase.bridgeY : groundY);
    ctx.fillStyle = "#745d47";
    ctx.fillRect(x, baseY - 68, 5, 68);
    ctx.fillStyle = "#faf5df";
    ctx.fillRect(x - 5, baseY - 72, 15, 7);
    ctx.fillStyle = "#ef7168";
    ctx.beginPath();
    ctx.moveTo(x + 5, baseY - 67);
    ctx.lineTo(x + 47, baseY - 55);
    ctx.lineTo(x + 5, baseY - 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff4d8";
    ctx.beginPath();
    ctx.arc(x + 20, baseY - 55, 3, 0, Math.PI * 2);
    ctx.fill();
    roundedRect(x - 31, baseY - 110, 82, 25, 8, "#fffdf1", "#d9d4b5");
    ctx.fillStyle = "#62775c";
    ctx.font = "700 12px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", x + 10, baseY - 93);
  }

  function drawGate() {
    if (phaseIndex !== 0) return;
    const x = gate.x;
    ctx.fillStyle = "#765f4a";
    ctx.fillRect(x - 7, gate.top - 8, gate.width + 14, 12);
    ctx.fillStyle = "#f3d9a5";
    ctx.fillRect(x - 4, gate.top - 4, gate.width + 8, 5);
    ctx.fillStyle = "#8a7055";
    ctx.fillRect(x, gate.top, 8, groundY - gate.top);
    ctx.fillRect(x + gate.width - 8, gate.top, 8, groundY - gate.top);
    ctx.fillRect(x + 5, groundY - 8, gate.width - 10, 8);

    if (!switchActive) {
      ctx.fillStyle = "#a77a4e";
      ctx.fillRect(x + 8, gate.top + 10, gate.width - 16, groundY - gate.top - 18);
      ctx.strokeStyle = "#e6c590";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 15, gate.top + 12);
      ctx.lineTo(x + 15, groundY - 12);
      ctx.moveTo(x + gate.width - 15, gate.top + 12);
      ctx.lineTo(x + gate.width - 15, groundY - 12);
      ctx.moveTo(x + 12, gate.top + 47);
      ctx.lineTo(x + gate.width - 12, gate.top + 47);
      ctx.moveTo(x + 12, gate.top + 92);
      ctx.lineTo(x + gate.width - 12, gate.top + 92);
      ctx.stroke();

      roundedRect(x + 28, gate.top + 61, 20, 25, 7, "#eff7cf", "#d2e7a5");
      drawLeaf(x + 38, gate.top + 73, 8, "#5caa59");
      ctx.fillStyle = "#664c39";
      ctx.beginPath();
      ctx.arc(x + gate.width - 17, gate.top + 68, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = "#5f9561";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 11, groundY - 1);
      ctx.lineTo(x + 11, gate.top + 21);
      ctx.quadraticCurveTo(x + gate.width / 2, gate.top - 12, x + gate.width - 11, gate.top + 21);
      ctx.lineTo(x + gate.width - 11, groundY - 1);
      ctx.stroke();
      drawLeaf(x + 17, gate.top + 39, 7, "#6eb764");
      drawLeaf(x + gate.width - 18, gate.top + 39, 7, "#6eb764");
      ctx.fillStyle = "#ffe58b";
      for (let i = 0; i < 4; i++) {
        const sparkleY = gate.top + 31 + (i % 2) * 46;
        const sparkleX = x + 24 + i * 10;
        ctx.globalAlpha = .5 + Math.sin(elapsed * 4 + i) * .3;
        ctx.fillRect(sparkleX, sparkleY, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSwitch() {
    const x = currentPhase().switchX;
    const bob = Math.sin(elapsed * 3) * 2;
    const bridgeSwitch = phaseIndex === 1;
    const stoneSwitch = phaseIndex === 2;
    const acornSwitch = phaseIndex === 3;
    const switchColor = bridgeSwitch ? "#398f88" : (stoneSwitch ? "#74649e" : (acornSwitch ? "#a66c3f" : "#537f55"));
    const switchGlow = bridgeSwitch ? "#dff9ee" : (stoneSwitch ? "#f5efff" : (acornSwitch ? "#fff1cf" : "#f5ffdc"));
    ctx.fillStyle = switchColor;
    ctx.fillRect(x - 23, groundY - 7, 46, 7);
    const inactiveColor = bridgeSwitch ? "#8fd1c0" : (stoneSwitch ? "#b6a8d1" : (acornSwitch ? "#e7b974" : "#b5d77b"));
    const activeColor = bridgeSwitch ? "#82c9a9" : (stoneSwitch ? "#b6a8d1" : (acornSwitch ? "#e9ad67" : "#7ebc67"));
    roundedRect(x - 19, groundY - 20 + bob, 38, 15, 7, switchActive ? activeColor : inactiveColor, switchColor);
    ctx.fillStyle = switchColor;
    ctx.beginPath();
    ctx.arc(x, groundY - 13 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    if (bridgeSwitch) drawBridgeIcon(x, groundY - 13 + bob, 6, switchGlow);
    else if (stoneSwitch) drawStairIcon(x, groundY - 13 + bob, 6, switchGlow);
    else if (acornSwitch) drawAcornIcon(x, groundY - 13 + bob, 6, switchGlow);
    else drawLeaf(x, groundY - 13 + bob, 7, switchGlow);
    const labelBorder = bridgeSwitch ? "#9dcfc0" : (stoneSwitch ? "#c8bddb" : (acornSwitch ? "#dfc097" : "#b8d7a0"));
    roundedRect(x - 38, groundY - 62 + bob, 76, 24, 8, "#f5ffeb", labelBorder);
    ctx.fillStyle = bridgeSwitch ? "#397f79" : (stoneSwitch ? "#66588b" : (acornSwitch ? "#91572f" : "#47794d"));
    ctx.font = "800 11px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    const label = bridgeSwitch ? "BRIDGE" : (stoneSwitch ? "STEPS" : (acornSwitch ? "ACORN" : "LEAF"));
    ctx.fillText(switchActive ? "ON" : label, x, groundY - 46 + bob);
    if (!switchActive) {
      ctx.fillStyle = "#ffffffa6";
      ctx.beginPath();
      ctx.arc(x, groundY - 29 + bob, 24, Math.PI, 0);
      ctx.strokeStyle = "#89c47d";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const x = player.x;
    const y = player.y;
    const moving = keys.has("a") || keys.has("d") || keys.has("arrowleft") || keys.has("arrowright");
    const step = player.grounded && moving ? Math.sin(elapsed * 17) * 3 : 0;
    const facingLeft = keys.has("a") || keys.has("arrowleft");
    ctx.save();
    ctx.translate(x + player.width / 2, y + player.height / 2);
    if (facingLeft) ctx.scale(-1, 1);
    ctx.translate(-player.width / 2, -player.height / 2);

    ctx.fillStyle = "#314a3c30";
    ctx.beginPath();
    ctx.ellipse(15, 48, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#506c42";
    ctx.beginPath();
    ctx.ellipse(15, 27, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2c99a";
    ctx.beginPath();
    ctx.arc(16, 11, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f3b3a5";
    ctx.beginPath();
    ctx.arc(23, 13, 6, -.8, .9);
    ctx.fill();
    ctx.fillStyle = "#405c3e";
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.quadraticCurveTo(13, -3, 23, 5);
    ctx.lineTo(25, 9);
    ctx.lineTo(7, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#354a37";
    ctx.beginPath();
    ctx.arc(20, 11, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d99b72";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(9, 37);
    ctx.lineTo(7 + step, 43);
    ctx.moveTo(20, 37);
    ctx.lineTo(22 - step, 43);
    ctx.stroke();
    ctx.fillStyle = "#f4e3b1";
    ctx.fillRect(4 + step, 42, 7, 3);
    ctx.fillRect(19 - step, 42, 7, 3);
    ctx.restore();
  }

  function drawOffscreenPreview() {
    const phase = currentPhase();
    const landmark = phaseIndex === 0
      ? { x: gate.x, width: gate.width }
      : (phaseIndex === 1
        ? { x: phase.bridgeStart, width: phase.bridgeEnd - phase.bridgeStart }
        : (phaseIndex === 2
          ? {
            x: phase.stones[0].x,
            width: phase.stones[phase.stones.length - 1].x
              + phase.stones[phase.stones.length - 1].width
              - phase.stones[0].x
          }
          : { x: phase.treeStart, width: phase.treeEnd - phase.treeStart }));
    const screenX = landmark.x - cameraX;
    const offscreen = screenX < 0 || screenX + landmark.width > W;
    if (!switchActive || !offscreen) return;
    roundedRect(W - 235, 22, 211, 60, 13, "#fffdf0ed", "#d9e7c9");
    ctx.fillStyle = "#63765b";
    ctx.font = "700 10px Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("BEHIND YOU", W - 219, 41);
    ctx.font = "800 12px Trebuchet MS, sans-serif";
    ctx.fillStyle = phaseIndex === 1 ? "#397f79" : (phaseIndex === 2 ? "#66588b" : (phaseIndex === 3 ? "#91572f" : "#4c8b55"));
    const previewLabel = phaseIndex === 1
      ? "NEW BRIDGE BUILT"
      : (phaseIndex === 2 ? "STEPS RAISED" : (phaseIndex === 3 ? "TREE TUNNEL OPEN" : "GARDEN GATE OPEN"));
    ctx.fillText(previewLabel, W - 219, 62);

    const px = W - 61;
    const py = 37;
    if (phaseIndex === 3) {
      ctx.strokeStyle = "#a66c3f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 15, py + 18);
      ctx.lineTo(px - 15, py - 4);
      ctx.quadraticCurveTo(px, py - 20, px + 15, py - 4);
      ctx.lineTo(px + 15, py + 18);
      ctx.stroke();
      drawAcornIcon(px, py + 3, 7, "#a66c3f");
    } else if (phaseIndex === 2) {
      ctx.fillStyle = "#74649e";
      ctx.fillRect(px - 17, py + 11, 34, 3);
      ctx.fillRect(px - 8, py + 5, 25, 3);
      ctx.fillRect(px + 1, py - 1, 16, 3);
      drawStairIcon(px, py - 3, 10, "#74649e");
    } else if (phaseIndex === 1) {
      ctx.fillStyle = "#795b3e";
      ctx.fillRect(px - 18, py + 8, 36, 5);
      ctx.fillStyle = "#c89860";
      ctx.fillRect(px - 18, py + 4, 36, 4);
      drawBridgeIcon(px, py - 2, 11, "#398f88");
    } else {
      ctx.strokeStyle = "#6a9967";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 15, py + 22);
      ctx.lineTo(px - 15, py - 4);
      ctx.quadraticCurveTo(px, py - 19, px + 15, py - 4);
      ctx.lineTo(px + 15, py + 22);
      ctx.stroke();
      drawLeaf(px - 9, py - 1, 4, "#6eb764");
      drawLeaf(px + 9, py - 1, 4, "#6eb764");
      ctx.fillStyle = "#75b968";
      ctx.beginPath();
      ctx.arc(px, py + 10, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawToast() {
    if (elapsed > toastUntil || !switchActive || complete) return;
    const alpha = Math.min(1, (toastUntil - elapsed) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    roundedRect(24, 22, 290, 66, 14, "#fffdf1ed", "#d9e7c9");
    ctx.fillStyle = phaseIndex === 1 ? "#398f88" : (phaseIndex === 2 ? "#74649e" : (phaseIndex === 3 ? "#a66c3f" : "#4d8554"));
    ctx.beginPath();
    ctx.arc(52, 55, 16, 0, Math.PI * 2);
    ctx.fill();
    if (phaseIndex === 1) drawBridgeIcon(52, 55, 10, "#dff9ee");
    else if (phaseIndex === 2) drawStairIcon(52, 55, 10, "#f5efff");
    else if (phaseIndex === 3) drawAcornIcon(52, 55, 10, "#fff1cf");
    else drawLeaf(52, 55, 10, "#f5ffdc");
    ctx.fillStyle = "#344d3a";
    ctx.textAlign = "left";
    ctx.font = "800 15px Trebuchet MS, sans-serif";
    const toastTitle = phaseIndex === 1
      ? "Bridge restored behind you!"
      : (phaseIndex === 2
        ? "Stones lifted behind you!"
        : (phaseIndex === 3 ? "Tree tunnel opened behind you!" : "Gate opened behind you!"));
    ctx.fillText(toastTitle, 78, 51);
    ctx.fillStyle = "#75836e";
    ctx.font = "12px Trebuchet MS, sans-serif";
    const toastHint = phaseIndex === 1
      ? "Climb the ramp, then cross back."
      : (phaseIndex === 2
        ? "Turn back and climb to the ledge."
        : (phaseIndex === 3 ? "Turn back and follow the tunnel." : "Turn around and head for the flag."));
    ctx.fillText(toastHint, 78, 70);
    ctx.restore();
  }

  function drawComplete() {
    if (!complete) return;
    ctx.fillStyle = "#173b2e66";
    ctx.fillRect(0, 0, W, H);
    roundedRect(W / 2 - 206, H / 2 - 92, 412, 184, 22, "#fffdf1", "#d7e8ce");
    ctx.fillStyle = "#4e9257";
    ctx.beginPath();
    ctx.arc(W / 2, H / 2 - 37, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f7ffe8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 9, H / 2 - 37);
    ctx.lineTo(W / 2 - 2, H / 2 - 30);
    ctx.lineTo(W / 2 + 11, H / 2 - 45);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = "#2c4b38";
    ctx.font = "800 24px Trebuchet MS, sans-serif";
    ctx.fillText(`${currentPhase().name} cleared!`, W / 2, H / 2 + 5);
    ctx.fillStyle = "#718071";
    ctx.font = "14px Trebuchet MS, sans-serif";
    const completionHint = phaseIndex < phases.length - 1
      ? `Press ENTER for ${phases[phaseIndex + 1].name} · R to replay`
      : `Phase ${phaseIndex + 1} complete · Press R to play again`;
    ctx.fillText(completionHint, W / 2, H / 2 + 35);
  }

  function render() {
    drawBackground();
    ctx.save();
    ctx.translate(-cameraX, 0);
    drawGround();
    drawTreeScene();
    drawBridgeCourse();
    drawStonesCourse();
    drawExitFlag();
    drawGate();
    drawSwitch();
    drawPlayer();
    ctx.restore();
    drawOffscreenPreview();
    drawToast();
    drawComplete();
  }

  function frame(time) {
    const dt = Math.min(.032, Math.max(0, (time - lastTime) / 1000));
    lastTime = time;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  updatePhaseUi();
  requestAnimationFrame(frame);
})();
