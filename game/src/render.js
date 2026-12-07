// render.js — everything the eye sees: the stands and crowd, the marked pitch, the
// goals and nets, the players in readable kits, the ball with its trail and shadow,
// the scoreboard and clock, the GOAL! banner, confetti, and the full-time screen.
// All drawing is plain canvas 2D, no images, so the game needs no network at all.

import { VIEW, BOARD_H, PITCH, GOAL, TEAMS } from './config.js';
import { clockText, resultText } from './match.js';

// A fixed palette for the crowd so the stands look the same every load.
const CROWD_COLORS = ['#f2c14e', '#e2583e', '#4e9af2', '#7bc47f', '#e2e2e2', '#c86dd7', '#f28c4e', '#5ec8c0'];
const GK_KITS = { home: '#f2c14e', away: '#ff7f2a' };

/** Seeded random so the crowd is identical on every load (stable screenshots). */
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Build the crowd: one dot per seat in the stands around the pitch. */
export function createCrowd() {
  const rand = seededRandom(20261207);
  const dots = [];
  const addDot = (x, y) => {
    dots.push({
      x, y,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      phase: rand() * Math.PI * 2,
      size: 3 + rand() * 2.5,
    });
  };
  // Top and bottom stands.
  for (let x = 8; x < VIEW.w - 8; x += 13) {
    for (let y = BOARD_H + 8; y < PITCH.y - 6; y += 12) addDot(x + rand() * 6, y + rand() * 5);
    for (let y = PITCH.y + PITCH.h + 8; y < VIEW.h - 6; y += 12) addDot(x + rand() * 6, y + rand() * 5);
  }
  // Left and right stands.
  for (let y = PITCH.y + 4; y < PITCH.y + PITCH.h - 4; y += 12) {
    for (let x = 8; x < PITCH.x - 6; x += 13) addDot(x + rand() * 6, y + rand() * 5);
    for (let x = PITCH.x + PITCH.w + 8; x < VIEW.w - 8; x += 13) addDot(x + rand() * 6, y + rand() * 5);
  }
  return { dots, excitement: 0, confetti: 0, pieces: [], time: 0 };
}

function makeConfetti(crowd, n) {
  const rand = seededRandom(Math.floor(performance.now()));
  for (let i = 0; i < n; i++) {
    crowd.pieces.push({
      x: PITCH.x + rand() * PITCH.w,
      y: PITCH.y + rand() * PITCH.h * 0.5,
      vx: (rand() - 0.5) * 120,
      vy: 40 + rand() * 90,
      color: CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)],
      size: 3 + rand() * 4,
      rot: rand() * Math.PI,
      vr: (rand() - 0.5) * 8,
    });
  }
}

export function updateCrowd(crowd, dt) {
  crowd.time += dt;
  if (crowd.excitement > 0) crowd.excitement = Math.max(0, crowd.excitement - dt * 0.35);
  if (crowd.confetti > 0 && crowd.pieces.length < 140) {
    makeConfetti(crowd, 6);
    crowd.confetti -= 6;
  }
  for (const p of crowd.pieces) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.rot += p.vr * dt;
  }
  crowd.pieces = crowd.pieces.filter((p) => p.y < VIEW.h + 20);
}

function drawCrowd(ctx, crowd) {
  // Stands: dark surround behind the dots.
  ctx.fillStyle = '#20242e';
  ctx.fillRect(0, BOARD_H, VIEW.w, PITCH.y - BOARD_H);
  ctx.fillRect(0, PITCH.y + PITCH.h, VIEW.w, VIEW.h - (PITCH.y + PITCH.h));
  ctx.fillRect(0, PITCH.y, PITCH.x, PITCH.h);
  ctx.fillRect(PITCH.x + PITCH.w, PITCH.y, VIEW.w - (PITCH.x + PITCH.w), PITCH.h);
  const bounce = crowd.excitement * 7;
  for (const d of crowd.dots) {
    const lift = bounce > 0 ? Math.abs(Math.sin(crowd.time * 9 + d.phase)) * bounce : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - lift, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Confetti drifting down over the pitch after a goal.
  for (const p of crowd.pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#379237';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Boxes on both ends: penalty box, goal area, penalty spot, corner arcs.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? x : x + w - 150;
    ctx.strokeRect(bx, cy - 130, 150, 260);
    const gx = left ? x : x + w - 62;
    ctx.strokeRect(gx, cy - 85, 62, 170);
    ctx.beginPath();
    ctx.arc(left ? x + 105 : x + w - 105, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    const cx = left ? x : x + w;
    ctx.beginPath(); ctx.arc(cx, y, 12, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, y + h, 12, -Math.PI / 2, 0); ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    // Net: white mesh on a dark frame, drawn just outside the goal line.
    ctx.fillStyle = 'rgba(240,240,240,0.85)';
    ctx.fillRect(gx, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(120,120,120,0.9)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - GOAL.mouth / 2 + (i * GOAL.mouth) / 5);
      ctx.lineTo(gx + GOAL.depth, cy - GOAL.mouth / 2 + (i * GOAL.mouth) / 5);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL.depth) / 3, cy - GOAL.mouth / 2);
      ctx.lineTo(gx + (i * GOAL.depth) / 3, cy + GOAL.mouth / 2);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side === 'left' ? PITCH.x - 4 : PITCH.x + PITCH.w - 2, cy - GOAL.mouth / 2 - 4, 6, 8);
    ctx.fillRect(side === 'left' ? PITCH.x - 4 : PITCH.x + PITCH.w - 2, cy + GOAL.mouth / 2 - 4, 6, 8);
  }
}

function drawPlayer(ctx, p, controlled) {
  const kit = p.role === 'GK' ? GK_KITS[p.team] : TEAMS[p.team].kit;
  const dark = TEAMS[p.team].dark;
  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit circle with a trim ring and the shirt number.
  ctx.fillStyle = kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = controlled ? '#ffffff' : dark;
  ctx.lineWidth = controlled ? 3.5 : 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  // Facing tick: a short nose showing which way the player runs.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * p.r, p.y + p.faceY * p.r);
  ctx.lineTo(p.x + p.faceX * (p.r + 7), p.y + p.faceY * (p.r + 7));
  ctx.stroke();
  // Controlled player: a ring and a stamina bar above the head.
  if (controlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 6, 0, Math.PI * 2); ctx.stroke();
    const bw = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - bw / 2, p.y - p.r - 13, bw, 5);
    ctx.fillStyle = p.stamina < 22 ? '#ff5a3c' : '#7be382';
    ctx.fillRect(p.x - bw / 2 + 1, p.y - p.r - 12, (bw - 2) * (p.stamina / 100), 3);
  } else if (p.stamina < 22 && p.role !== 'GK') {
    // A tired player shows a small red tick so the human can see who is fading.
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(p.x - 8, p.y - p.r - 8, 16, 3);
  }
}

function drawBall(ctx, ball) {
  // Motion trail: the pass that travels, the shot that rises.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const alpha = (i / ball.trail.length) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(t.x, t.y - t.z, 4 + (i / ball.trail.length) * 3, 0, Math.PI * 2); ctx.fill();
  }
  // Shadow stays on the grass; the higher the ball, the smaller and fainter it is.
  const shrink = Math.max(0.4, 1 - ball.z / 260);
  ctx.fillStyle = `rgba(0,0,0,${(0.3 * shrink).toFixed(2)})`;
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 5, 8 * shrink, 3.5 * shrink, 0, 0, Math.PI * 2); ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, by, ball.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(ball.x - 1.5, by - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 3.5, by + 2.5, 1.6, 0, Math.PI * 2); ctx.fill();
}

function drawScoreboard(ctx, match) {
  ctx.fillStyle = '#141a2e';
  ctx.fillRect(0, 0, VIEW.w, BOARD_H);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('⚽ HARBOR KICK', 16, BOARD_H / 2 - 8);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('Harbor Reds vs Dockside Blues', 16, BOARD_H / 2 + 14);

  // Centre: the score and the clock, big enough to read at a glance.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${match.scoreHome} – ${match.scoreAway}  ${TEAMS.away.short}`,
    VIEW.w / 2, BOARD_H / 2 - 8);
  ctx.fillStyle = match.clock <= 10 && match.phase === 'play' ? '#ff5a3c' : '#ffd23e';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`⏱ ${clockText(match)}`, VIEW.w / 2, BOARD_H / 2 + 15);

  // Right: controls, small, two lines.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c7d2ea';
  ctx.font = '11px sans-serif';
  ctx.fillText('WASD / arrows move · Shift sprint', VIEW.w - 16, BOARD_H / 2 - 12);
  ctx.fillText('Space/K pass · J shoot · Click pass · Shift+Click shoot · R restart', VIEW.w - 16, BOARD_H / 2 + 6);
  ctx.fillText('First to the whistle wins — 2:00 match', VIEW.w - 16, BOARD_H / 2 + 22);
}

function drawBanner(ctx, match) {
  if (!match.message || match.messageT <= 0) return;
  const isGoal = match.phase === 'goal';
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px sans-serif';
  const cx = VIEW.w / 2, cy = PITCH.y + PITCH.h / 2;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = isGoal ? '#ffd23e' : '#ffffff';
  ctx.fillText(match.message, cx, cy - 40);
  ctx.restore();
  if (match.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Press Space or click to kick off', VIEW.w / 2, cy + 4);
  }
}

function drawFullTime(ctx, match, world) {
  ctx.fillStyle = 'rgba(10,14,28,0.82)';
  ctx.fillRect(0, BOARD_H, VIEW.w, VIEW.h - BOARD_H);
  const cx = VIEW.w / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('FULL TIME', cx, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(resultText(match), cx, 270);
  ctx.font = '22px sans-serif';
  ctx.fillText(match.message.replace('FULL TIME — ', ''), cx, 330);
  ctx.fillStyle = '#c7d2ea';
  ctx.font = '16px sans-serif';
  const goals = match.goals.map((g) => {
    const name = g.team === 'home' ? 'Harbor Reds' : 'Dockside Blues';
    const total = Math.max(0, Math.ceil(g.clock));
    return `${name} — ${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  });
  if (goals.length === 0) ctx.fillText('No goals — a goalless draw at the harbor.', cx, 380);
  else {
    ctx.fillText('Goals', cx, 378);
    goals.forEach((line, i) => ctx.fillText(line, cx, 404 + i * 24));
  }
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('Press R or click to play again', cx, 560);
  void world;
}

/** Draw one frame of the whole game. */
export function render(ctx, world) {
  const { match, ball, crowd } = world;
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawCrowd(ctx, crowd);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so the lower ones draw on top.
  const all = [...world.home, ...world.away].sort((a, b) => a.y - b.y);
  for (const p of all) drawPlayer(ctx, p, world.controlled === p);
  drawBall(ctx, ball);
  drawScoreboard(ctx, match);
  if (match.phase === 'fulltime') drawFullTime(ctx, match, world);
  else drawBanner(ctx, match);
}
