"use strict";

const $ = id => document.getElementById(id);
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");

const ground = 273;
const finish = 2280;
const dark = "#61334f";

const platforms = [
  [220, 224, 110],
  [470, 208, 115],
  [755, 224, 110],
  [1050, 211, 115],
  [1330, 225, 110],
  [1580, 205, 115],
  [1870, 222, 115]
];

const bags = [
  [155, 249],
  [273, 201],
  [520, 186],
  [808, 201],
  [1100, 188],
  [1380, 202],
  [1634, 182],
  [1922, 199]
];

const notes = [
  [631, 245],
  [1247, 245],
  [2044, 245]
];

const enemies = [
  [373, 35, "Есть минутка?"],
  [911, 49, "Глянь почту"],
  [1485, 32, "Ещё правочка"],
  [1777, 44, "На созвон?"]
];

const signs = ["FLEURS", "BONBON", "MAISON", "PARFUM"];
const inputs = new Set();

let p;
let bagSet;
let noteSet;
let checkpoint;
let phase = "intro";
let camera = 0;
let clock = 0;
let motion = 0;
let immunity = 0;
let face = 1;
let view = 720;
let last = 0;
let accumulator = 0;
let jumpQueued = false;

function counts() {
  $("bags").textContent = `${bagSet.size}/${bags.length}`;
  $("notes").textContent = `${noteSet.size}/${notes.length}`;
}

function reset() {
  p = { x: 50, y: ground, vx: 0, vy: 0, landed: true };
  checkpoint = 50;
  bagSet = new Set();
  noteSet = new Set();
  immunity = 0;
  motion = 0;
  camera = 0;
  face = 1;

  $("hint").textContent = window.matchMedia("(pointer: coarse)").matches
    ? "Держи стрелку слева и нажимай «Прыжок» справа"
    : "← → движение · Пробел — прыжок";

  counts();
}

function overlay(mode, title, body, button, photo, alt) {
  phase = mode;
  clearPad();
  inputs.clear();
  jumpQueued = false;

  const cover = $("cover");
  const img = $("photo");

  cover.dataset.mode = mode;
  img.hidden = !photo;

  if (photo) {
    img.alt = alt;
    img.onerror = () => { img.hidden = true; };
    img.src = photo;
  }

  $("heading").textContent = title;
  $("message").textContent = body;
  $("action").textContent = button;
  $("pause").hidden = true;
  $("edition").hidden = false;
  cover.hidden = false;
  $("action").focus({ preventScroll: true });
}

function play() {
  phase = "play";
  $("cover").hidden = true;
  $("pause").hidden = false;
  $("edition").hidden = true;
}

function pause() {
  if (phase === "play") {
    overlay("pause", "Пауза", "Твои находки ждут тебя.", "Продолжить");
  }
}

$("action").onclick = () => {
  if (phase === "win") reset();
  play();
};

$("pause").onclick = pause;

// Клавиатура и сенсорные кнопки управляют одними и теми же действиями.
const keys = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump"
};

function press(source, action) {
  if (!inputs.has(source) && action === "jump" && phase === "play") {
    jumpQueued = true;
  }
  inputs.add(source);
}

function held(action) {
  return [...inputs].some(source => (keys[source] || source) === action);
}

window.addEventListener("keydown", event => {
  if (event.code === "Escape") {
    if (phase === "pause") play();
    else pause();
    return;
  }

  const action = keys[event.code];
  if (phase !== "play" || !action) return;

  event.preventDefault();
  press(event.code, action);
});

window.addEventListener("keyup", event => inputs.delete(event.code));

// Каждый палец отслеживается отдельно: можно одновременно бежать и прыгать.
const pad = document.querySelector(".pad");
const padButtons = [...pad.querySelectorAll("[data-key]")];
const fingers = new Map();

function syncPad() {
  const heldKeys = new Set(fingers.values());

  for (const button of padButtons) {
    const key = button.dataset.key;
    const active = heldKeys.has(key);
    button.classList.toggle("is-held", active);

    if (active) press(key, key);
    else inputs.delete(key);
  }
}

function clearPad() {
  fingers.clear();
  syncPad();
}

pad.addEventListener("pointerdown", event => {
  const button = event.target.closest("button[data-key]");
  if (!button || phase !== "play") return;

  event.preventDefault();
  pad.setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, button.dataset.key);
  syncPad();
});

pad.addEventListener("pointermove", event => {
  if (!fingers.has(event.pointerId)) return;
  if (fingers.get(event.pointerId) === "jump") return;

  const target = document.elementFromPoint(event.clientX, event.clientY);
  const button = target?.closest(".pad button[data-key]");
  const key = button?.dataset.key;
  const direction = key === "left" || key === "right" ? key : null;

  if (fingers.get(event.pointerId) !== direction) {
    fingers.set(event.pointerId, direction);
    syncPad();
  }
});

function releaseFinger(event) {
  if (fingers.delete(event.pointerId)) syncPad();
}

for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  pad.addEventListener(name, releaseFinger);
}

window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});

function enemyX(i) {
  const [start, distance] = enemies[i];
  return start + Math.sin(motion * 1.8 + i) * distance;
}

function near(x, y) {
  return Math.abs(p.x - x) < 22 && Math.abs(p.y - 18 - y) < 28;
}

function tick(dt) {
  motion += dt;
  immunity = Math.max(0, immunity - dt);

  p.vx = (Number(held("right")) - Number(held("left"))) * 167;
  if (p.vx) face = Math.sign(p.vx);

  if (jumpQueued && p.landed) {
    p.vy = -355;
    p.landed = false;
  }
  jumpQueued = false;

  const previousY = p.y;
  p.x = Math.max(12, Math.min(finish + 25, p.x + p.vx * dt));
  p.vy += 785 * dt;
  p.y += p.vy * dt;
  p.landed = false;

  for (const [x, y, width] of [...platforms, [0, ground, finish + 100]]) {
    if (
      p.vy >= 0 &&
      previousY <= y + 0.01 &&
      p.y >= y &&
      p.x + 6 > x &&
      p.x - 6 < x + width
    ) {
      p.y = y;
      p.vy = 0;
      p.landed = true;
      break;
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    if (immunity || Math.abs(p.x - enemyX(i)) >= 25 || p.y <= ground - 21) {
      continue;
    }

    if (previousY <= ground - 19 && p.vy > 0) {
      p.vy = -260;
      immunity = 0.4;
    } else {
      p.x = checkpoint;
      p.y = ground;
      p.vy = 0;
      immunity = 1.35;
      $("hint").textContent = "Георгий отвлёк! Все находки сохранены.";
    }
    break;
  }

  bags.forEach(([x, y], i) => {
    if (!bagSet.has(i) && near(x, y)) {
      bagSet.add(i);
      counts();
    }
  });

  for (let i = 0; i < notes.length; i++) {
    if (noteSet.has(i) || !near(...notes[i])) continue;

    noteSet.add(i);
    checkpoint = notes[i][0];
    counts();

    overlay(
      "note",
      `Записка ${i + 1}`,
      CONTENT.notes[i],
      "Продолжить",
      CONTENT.photos[i],
      `Фотография к записке ${i + 1}`
    );
    break;
  }

  const collectedAll = noteSet.size === notes.length && bagSet.size === bags.length;

  if (collectedAll) {
    $("hint").textContent = "Все находки собраны! Беги направо к торту →";
  }

  if (p.x >= finish - 14) {
    if (collectedAll) {
      overlay(
        "win",
        CONTENT.winTitle,
        CONTENT.winText,
        "Сыграть ещё раз",
        CONTENT.winPhoto,
        "Вечернее фото вдвоём"
      );
    } else {
      const remaining = [
        ...bags.filter((_, i) => !bagSet.has(i)),
        ...notes.filter((_, i) => !noteSet.has(i))
      ];
      const nearest = remaining.sort((a, b) => b[0] - a[0])[0];
      const steps = Math.round((p.x - nearest[0]) / 10);
      $("hint").textContent = `← Вернись за находками. Ближайшая — в ${steps} шагах.`;
    }
  }

  camera = Math.max(0, Math.min(finish + 95 - view, p.x - view * 0.36));
}

// Рисование пиксельной графики.
function rect(x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function label(text, x, y, size, color, font = "monospace") {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px ${font}`;
  ctx.textAlign = "center";
  ctx.fillText(text, Math.round(x), Math.round(y));
}

function poly(points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}

function star(x, y, r, color) {
  poly([
    [x, y - r],
    [x + r * 0.28, y - r * 0.25],
    [x + r, y],
    [x + r * 0.25, y + r * 0.24],
    [x, y + r],
    [x - r * 0.27, y + r * 0.25],
    [x - r, y],
    [x - r * 0.27, y - r * 0.25]
  ], color);
}

function shop(x, y, i) {
  const colors = ["#d9aad4", "#ed9bb5", "#e7ad97", "#a5bec9"];
  const color = colors[i % colors.length];

  rect(x, y, 127, 220, color);
  rect(x - 3, y, 133, 5, "#a87899");
  rect(x + 2, y - 4, 123, 4, "#fff0e6");
  rect(x + 7, y + 10, 113, 26, "#fff2e8");
  label(signs[i % signs.length], x + 64, y + 28, 12, "#96617f");

  rect(x + 8, y + 48, 108, 62, "#ad839d");
  rect(x + 11, y + 51, 68, 56, "#d0e0e5");
  rect(x + 52, y + 51, 3, 56, "#fff6f2");
  poly([
    [x + 14, y + 88],
    [x + 39, y + 54],
    [x + 48, y + 54],
    [x + 23, y + 88]
  ], "#f1f1e9");

  rect(x + 84, y + 51, 28, 70, "#ebd9df");
  rect(x + 87, y + 56, 22, 43, "#b9cfd7");
  rect(x + 87, y + 103, 3, 4, "#9d6986");

  for (let a = 0; a < 12; a++) {
    const ax = x + 3 + a * 10;
    rect(ax, y + 35, 10, 11, a % 2 ? "#f5f0e6" : color);
    rect(ax + 1, y + 46, 8, 3, a % 2 ? "#eedfdf" : color);
  }

  rect(x + 9, y + 107, 70, 3, "#f7d7db");
}

function background() {
  const gradient = ctx.createLinearGradient(0, 0, 0, ground);
  gradient.addColorStop(0, "#f4c9e6");
  gradient.addColorStop(0.65, "#ffe4dc");
  gradient.addColorStop(1, "#ffceb5");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, view, 320);

  for (let i = 0; i < 18; i++) {
    const x = i * 104 - camera * 0.12;
    const y = 20 + (i * 43) % 84;
    star(x, y, 3 + i % 4, "#fff6ee");

    if (i % 3 === 0) {
      rect(x - 17, y + 15, 48, 6, "#fff3ef");
      rect(x - 9, y + 9, 27, 7, "#fff3ef");
      rect(x - 2, y + 5, 13, 6, "#fff3ef");
    }
  }

  for (let i = 0; i < 35; i++) {
    const x = i * 50 - camera * 0.22;
    const y = 114 + (i * 37) % 60;

    rect(x, y, 49, 139, "#e2b5ce");
    rect(x + 8, y - 8, 30, 9, "#e2b5ce");
    for (let j = 0; j < 3; j++) {
      rect(x + 8 + j * 12, y + 10, 5, 13, "#eed0dc");
    }
  }

  for (let i = 0; i < 27; i++) {
    const x = i * 145 - camera * 0.57 - 36;
    if (x > -140 && x < view) shop(x, 157 + (i * 13) % 22, i);
  }

  rect(0, 261, view, 12, "#f9d1cd");
  rect(0, ground, view, 4, "#783d60");
  rect(0, 277, view, 6, "#f9a7c7");
  rect(0, 283, view, 37, "#e9a5bb");

  for (let i = 0; i < view / 25 + 2; i++) {
    const x = i * 25 - Math.round(camera) % 25;
    rect(x, 278, 12, 3, "#ffedf0");
    rect(x, 289, 16, 2, "#efb6c9");
    rect(x + 5, 305, 14, 2, "#da93b0");
  }
}

function bag(x, y, i) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(0.045 * Math.sin(clock * 3 + i));

  poly([
    [-14, -7], [-10, -10], [11, -10], [14, -7],
    [13, 7], [10, 10], [-10, 10], [-14, 6]
  ], "#17141c");

  poly([
    [-12, -7], [-9, -8], [11, -8], [12, -6], [10, 3], [-10, 4]
  ], "#343035");

  poly([
    [-10, -7], [-4, -8], [0, -3], [3, -8],
    [9, -8], [4, -6], [0, 0], [-3, -5]
  ], "#5c5759");

  rect(-10, 5, 20, 1, "#474144");

  for (const shift of [-2, 1]) {
    ctx.beginPath();
    ctx.moveTo(-9 + shift, -9);
    ctx.quadraticCurveTo(shift, 21, 9 + shift, -9);
    ctx.strokeStyle = "#926528";
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.setLineDash([1.5, 1.4]);
    ctx.strokeStyle = "#ffe4a4";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const direction of [-1, 1]) {
    ctx.save();
    ctx.translate(direction * 0.5, -1);
    ctx.scale(direction, 1);

    rect(0, 0, 1, 5, "#f2d28d");
    rect(1, 0, 2, 1, "#f2d28d");
    rect(1, 2, 2, 1, "#f2d28d");
    rect(1, 4, 2, 1, "#f2d28d");
    rect(3, 1, 1, 1, "#d5aa64");
    rect(3, 3, 1, 1, "#d5aa64");

    ctx.restore();
  }

  star(12, -9, 1.5 + Math.sin(clock * 4 + i), "#ffedc3");
  ctx.restore();
}

function hero() {
  if (immunity && Math.floor(clock * 12) % 2) return;

  ctx.save();
  ctx.translate(Math.round(p.x - camera), Math.round(p.y));
  ctx.scale(face, 1);

  const walking = p.vx && p.landed;
  const step = walking ? Math.round(Math.sin(motion * 18) * 3) : 0;
  const swing = walking ? Math.round(Math.sin(motion * 18)) : 0;

  rect(-5, -14, 4, 11 + step, "#c78974");
  rect(2, -14, 4, 11 - step, "#e5ac8f");
  rect(-6, -5 + step, 6, 5, "#a22462");
  rect(2, -5 - step, 7, 5, "#c13273");

  poly([
    [-5, -37], [-9, -37], [-11, -34], [-11, -27],
    [-14 + swing, -22], [-11 + swing, -20], [-7, -23], [-6, -31]
  ], "#93794f");

  poly([
    [-8, -35], [-10, -32], [-10, -27],
    [-12 + swing, -23], [-10 + swing, -23], [-8, -28]
  ], "#c2a77a");

  rect(-4, -36, 10, 11, "#f1b99b");
  rect(4, -31, 2, 2, dark);

  poly([
    [-7, -31], [-7, -37], [-4, -40], [3, -40], [6, -37],
    [7, -34], [4, -34], [1, -36], [-2, -33], [-4, -32],
    [-4, -27], [-6, -28]
  ], "#a48a61");

  poly([
    [-5, -37], [-3, -39], [2, -39], [5, -36], [1, -37], [-3, -35]
  ], "#d1b989");

  rect(-7, -36, 2, 2, "#e6d0a5");
  rect(-9, -36, 3, 3, "#bd4774");
  rect(-10, -37, 2, 2, "#ffb9d5");

  rect(-4, -25, 9, 8, "#ff70ac");
  rect(-5, -25, 4, 4, "#ffe7e6");
  rect(1, -25, 4, 4, "#ffe7e6");
  rect(5, -23, 3, 8, "#e9ab8d");
  rect(-6, -18, 12, 4, "#ce3a7b");
  rect(-8, -15, 16, 4, "#f05c9c");
  rect(-8, -12, 16, 2, "#ffc9dd");

  ctx.restore();
}

function draw() {
  view = window.innerWidth < 660 ? 360 : 720;
  if (canvas.width !== view) canvas.width = view;

  ctx.imageSmoothingEnabled = false;
  background();

  for (const [worldX, y, width] of platforms) {
    const x = worldX - camera;
    rect(x, y, width, 10, dark);
    rect(x + 2, y + 2, width - 4, 3, "#ffeff1");
    rect(x + 3, y + 5, width - 6, 3, "#ec86b5");

    for (let k = 3; k < width - 8; k += 12) {
      rect(x + k, y + 9, 7, 3, "#bf628d");
    }
  }

  bags.forEach(([x, y], i) => {
    if (!bagSet.has(i)) {
      bag(x - camera, y + Math.round(Math.sin(clock * 3 + i) * 2), i);
    }
  });

  notes.forEach(([worldX, y], i) => {
    if (noteSet.has(i)) return;
    const x = worldX - camera;

    rect(x - 12, y - 8, 24, 16, dark);
    rect(x - 10, y - 6, 20, 12, "#ffefd8");
    poly([[x - 10, y - 6], [x, y + 2], [x + 10, y - 6]], "#eca3bc");
    rect(x - 2, y - 1, 4, 4, "#d5397d");
    star(x + 12, y - 10, 3, "#fff");
  });

  enemies.forEach(([, , message], i) => {
    const x = Math.round(enemyX(i) - camera);

    rect(x - 26, ground - 21, 52, 16, "#286450");
    rect(x - 24, ground - 19, 48, 12, "#cdf6ca");
    poly([
      [x - 19, ground - 6], [x - 13, ground - 6], [x - 19, ground - 1]
    ], "#286450");

    rect(x - 21, ground - 29, 40, 8, "#286450");
    label("Георгий", x - 1, ground - 23, 7, "#fff", "sans-serif");
    label(message, x, ground - 11, 7, "#205941", "sans-serif");
  });

  const signX = 2140 - camera;
  rect(signX, 228, 4, 45, "#9c6780");
  poly([
    [signX - 17, 223], [signX + 14, 223], [signX + 23, 232],
    [signX + 14, 241], [signX - 17, 241]
  ], dark);
  label("→", signX + 2, 237, 16, "#ffe2eb");

  const cakeX = finish - camera;
  rect(cakeX - 27, 263, 54, 9, "#975e89");
  rect(cakeX - 23, 247, 46, 16, "#f081a6");
  rect(cakeX - 23, 246, 46, 5, "#fff1d9");
  rect(cakeX - 16, 235, 32, 11, "#ffbdd6");
  rect(cakeX - 16, 234, 32, 4, "#fff5df");

  for (let k = -10; k <= 10; k += 10) {
    rect(cakeX + k, 224, 2, 10, "#805688");
    star(cakeX + k + 1, 222, 3, "#ffa951");
  }

  hero();
}

function frame(now) {
  const delta = Math.min((now - last) / 1000, 0.05);
  last = now;
  clock += delta;
  accumulator += delta;

  while (accumulator >= 1 / 120) {
    if (phase === "play") tick(1 / 120);
    accumulator -= 1 / 120;
  }

  draw();
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
