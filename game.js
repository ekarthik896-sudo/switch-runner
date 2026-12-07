(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const groundY = 448;
  const worldWidth = 1800;
  const gate = { x: 328, width: 76, top: 333 };
  const switchX = 742;
  const exitX = 150;
  const keys = new Set();
  const player = { x: 432, y: groundY - 44, width: 30, height: 44, vy: 0, speed: 310, grounded: true };
  let cameraX = 0;
  let switchActive = false;
  let complete = false;
  let jumpQueued = false;
  let lastTime = 0;
  let elapsed = 0;
  let toastUntil = 0;

  function restart() {
    player.x = 432;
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

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " "].includes(key)) event.preventDefault();
    if (key === "r") restart();
    if ((key === " " || key === "arrowup") && !event.repeat) jumpQueued = true;
    keys.add(key);
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", event => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  function update(dt) {
    elapsed += dt;
    if (complete) return;

    const oldCenter = player.x + player.width / 2;
    const moveLeft = keys.has("a") || keys.has("arrowleft");
    const moveRight = keys.has("d") || keys.has("arrowright");
    let direction = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    if (moveLeft && moveRight) direction = 0;

    const previousX = player.x;
    player.x += direction * player.speed * dt;
    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x));

    if (!switchActive) {
      const gateLeft = gate.x;
      const gateRight = gate.x + gate.width;
      if (previousX + player.width <= gateLeft && player.x + player.width > gateLeft) {
        player.x = gateLeft - player.width;
      } else if (previousX >= gateRight && player.x < gateRight) {
        player.x = gateRight;
      }
    }

    const newCenter = player.x + player.width / 2;
    if (!switchActive && oldCenter < switchX && newCenter >= switchX) {
      switchActive = true;
      toastUntil = elapsed + 2.8;
    }

    if (jumpQueued && player.grounded) {
      player.vy = -640;
      player.grounded = false;
    }
    jumpQueued = false;

    player.vy += 1650 * dt;
    player.y += player.vy * dt;
    if (player.y + player.height >= groundY) {
      player.y = groundY - player.height;
      player.vy = 0;
      player.grounded = true;
    }

    const targetCamera = Math.max(0, Math.min(worldWidth - W, player.x - W * .45));
    cameraX += (targetCamera - cameraX) * Math.min(1, dt * 7);
    if (switchActive && player.x + player.width / 2 <= exitX + 38) complete = true;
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
      if (Math.abs(x - gate.x) < 70 || Math.abs(x - switchX) < 42) continue;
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

  function drawExitFlag() {
    const x = exitX;
    ctx.fillStyle = "#745d47";
    ctx.fillRect(x, groundY - 68, 5, 68);
    ctx.fillStyle = "#faf5df";
    ctx.fillRect(x - 5, groundY - 72, 15, 7);
    ctx.fillStyle = "#ef7168";
    ctx.beginPath();
    ctx.moveTo(x + 5, groundY - 67);
    ctx.lineTo(x + 47, groundY - 55);
    ctx.lineTo(x + 5, groundY - 42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff4d8";
    ctx.beginPath();
    ctx.arc(x + 20, groundY - 55, 3, 0, Math.PI * 2);
    ctx.fill();
    roundedRect(x - 31, groundY - 110, 82, 25, 8, "#fffdf1", "#d9d4b5");
    ctx.fillStyle = "#62775c";
    ctx.font = "700 12px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", x + 10, groundY - 93);
  }

  function drawGate() {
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
    const x = switchX;
    const bob = Math.sin(elapsed * 3) * 2;
    ctx.fillStyle = "#537f55";
    ctx.fillRect(x - 23, groundY - 7, 46, 7);
    roundedRect(x - 19, groundY - 20 + bob, 38, 15, 7, switchActive ? "#7ebc67" : "#b5d77b", "#4c9256");
    ctx.fillStyle = "#4d9657";
    ctx.beginPath();
    ctx.arc(x, groundY - 13 + bob, 8, 0, Math.PI * 2);
    ctx.fill();
    drawLeaf(x, groundY - 13 + bob, 7, "#f5ffdc");
    roundedRect(x - 32, groundY - 62 + bob, 64, 24, 8, "#f5ffeb", "#b8d7a0");
    ctx.fillStyle = "#47794d";
    ctx.font = "800 11px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(switchActive ? "ON" : "LEAF", x, groundY - 46 + bob);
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
    const screenGateX = gate.x - cameraX;
    const offscreen = screenGateX + gate.width < 0 || screenGateX > W;
    if (!switchActive || !offscreen) return;
    roundedRect(W - 235, 22, 211, 60, 13, "#fffdf0ed", "#d9e7c9");
    ctx.fillStyle = "#63765b";
    ctx.font = "700 10px Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("BEHIND YOU", W - 219, 41);
    ctx.font = "800 12px Trebuchet MS, sans-serif";
    ctx.fillStyle = "#4c8b55";
    ctx.fillText("GARDEN GATE OPEN", W - 219, 62);

    const px = W - 61;
    const py = 37;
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

  function drawToast() {
    if (elapsed > toastUntil || !switchActive || complete) return;
    const alpha = Math.min(1, (toastUntil - elapsed) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    roundedRect(24, 22, 255, 66, 14, "#fffdf1ed", "#d9e7c9");
    ctx.fillStyle = "#4d8554";
    ctx.beginPath();
    ctx.arc(52, 55, 16, 0, Math.PI * 2);
    ctx.fill();
    drawLeaf(52, 55, 10, "#f5ffdc");
    ctx.fillStyle = "#344d3a";
    ctx.textAlign = "left";
    ctx.font = "800 15px Trebuchet MS, sans-serif";
    ctx.fillText("Gate opened behind you!", 78, 51);
    ctx.fillStyle = "#75836e";
    ctx.font = "12px Trebuchet MS, sans-serif";
    ctx.fillText("Turn around and head for the flag.", 78, 70);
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
    ctx.fillText("Garden Gate cleared!", W / 2, H / 2 + 5);
    ctx.fillStyle = "#718071";
    ctx.font = "14px Trebuchet MS, sans-serif";
    ctx.fillText("Phase 1 complete · Press R to play again", W / 2, H / 2 + 35);
  }

  function render() {
    drawBackground();
    ctx.save();
    ctx.translate(-cameraX, 0);
    drawGround();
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

  requestAnimationFrame(frame);
})();
