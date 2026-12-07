// main.js — the game loop and the wiring: input, AI, physics, the match and the render.
// Harbor Kick: Harbor Reds (you, red) vs Dockside Blues (blue), 5 a side, 2:00 match.
// You drive the outfield player nearest the ball; control switches automatically.
// Pass with Space/K or a click, shoot with J/L or Shift+click, sprint with Shift.

import { VIEW, MATCH_SECONDS, PASS_SPEED, SHOT_SPEED } from './config.js';
import { createBall, updateBall, kickBall, shootBall, ballSpeed, deflectOffPlayers, passSpeedFor } from './ball.js';
import { createTeam, movePlayer, nearestPlayer, nearestTeammate } from './players.js';
import { attackedGoal, pitchCenter } from './pitch.js';
import { createInput, moveDirection, pressed, takeClick, clearJustPressed } from './input.js';
import { createSoundFX } from './audio.js';
import { createMatch, startMatch, beginPlay, updateMatch, checkGoal } from './match.js';
import { createCrowd, updateCrowd, render } from './render.js';
import { stageShot } from './shots.js';
import {
  updateTeammate, updateDefenders, updateGoalkeeper, updateCarrierAI,
  choosePassTarget, findCarrier, glueBallToCarrier,
} from './ai.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');

const world = {
  home: createTeam('home'),
  away: createTeam('away'),
  ball: createBall(pitchCenter().x, pitchCenter().y),
  match: createMatch(),
  crowd: createCrowd(),
  sfx: createSoundFX(),
  carrier: null,
  controlled: null,
  tackleT: 0, // how long the current press on the carrier has lasted
  autopilot: params.get('shot') !== null || params.get('auto') === '1',
};
world.input = createInput(canvas);

startMatch(world);
world.match.speed = parseFloat(params.get('speed') || '1') || 1;

// A staged screenshot state (?shot=kickoff|action|goal|fulltime) overrides the kickoff.
const shot = params.get('shot');
if (shot) stageShot(world, shot);

// The human's pass: to the best open teammate, or toward the click when clicked.
function doPass(from, targetX, targetY) {
  if (!from || from.kickCooldown > 0) return false;
  let tx = targetX, ty = targetY;
  if (tx === undefined) {
    const mates = world.home;
    const target = choosePassTarget(from, mates, world.away);
    if (!target) return false;
    tx = target.x + target.vx * 0.35;
    ty = target.y + target.vy * 0.35;
  }
  const dist = Math.hypot(tx - from.x, ty - from.y);
  kickBall(world.ball, tx, ty, passSpeedFor(dist), 0, 'home');
  from.kickCooldown = 0.45;
  world.carrier = null; // the ball is free now — it must not be glued back this frame
  world.sfx.pass();
  return true;
}

// The human's shot: at the goal mouth, or at the cursor when Shift+clicked.
function doShoot(from, targetX, targetY) {
  if (!from || from.kickCooldown > 0) return false;
  const goal = attackedGoal('home');
  const gy = goal.y + goal.h / 2;
  const gx = goal.x;
  const tx = targetX !== undefined ? targetX : gx;
  const ty = targetY !== undefined ? targetY : gy + (from.y < gy ? -52 : 52);
  shootBall(world.ball, tx, ty, 'home');
  from.kickCooldown = 0.6;
  world.carrier = null; // the ball is free now — it must not be glued back this frame
  world.sfx.kick(1);
  return true;
}

/** Pick who the human controls: the Red with the ball when we have it, else the
 *  nearest outfield player to the ball. The ball sits ahead of its carrier, so
 *  "nearest to the ball" alone would hand control to a team-mate standing in front.
 *  For ~0.5 s after a tackle control stays on the player the human was driving:
 *  two team-mates can be equally near a loose ball, and switching between them
 *  every frame leaves neither answering the keys. */
function updateControlled() {
  const prev = world.controlled;
  let next = null;
  if (world.carrier && world.carrier.team === 'home' && world.carrier.role !== 'GK') {
    next = world.carrier;
  } else {
    next = nearestPlayer(world.home, world.ball.x, world.ball.y, true);
  }
  if (prev) prev.controlled = false;
  world.controlled = next;
  if (next) next.controlled = true;
}

function step(dt) {
  const { match, ball, input } = world;
  const all = [...world.home, ...world.away];

  if (match.phase === 'fulltime') {
    if (pressed(input, 'restart') || takeClick(input)) {
      startMatch(world);
      beginPlay(world);
    }
    updateCrowd(world.crowd, dt);
    return;
  }

  // Kickoff waits for the human (or autopilot) to start play.
  if (match.phase === 'kickoff') {
    if (pressed(input, 'pass') || takeClick(input) || world.autopilot) {
      beginPlay(world);
    }
    updateCrowd(world.crowd, dt);
    return;
  }

  // Who has the ball right now? Possession is sticky: a carrier keeps the ball
  // while it is glued to them, so a defender running past cannot steal it by
  // proximity alone — they must tackle (below). A loose ball is up for grabs.
  if (world.carrier && ballSpeed(ball) < 5) {
    // The carrier keeps the ball.
  } else {
    world.carrier = findCarrier(all, ball);
  }
  // A tackle: an opponent pressing tight on the carrier for a moment pokes the
  // ball loose, so standing still under pressure turns the ball over.
  if (world.carrier) {
    const foes = world.carrier.team === 'home' ? world.away : world.home;
    const tackler = nearestPlayer(foes, world.carrier.x, world.carrier.y);
    const tacklerD = tackler ? Math.hypot(tackler.x - world.carrier.x, tackler.y - world.carrier.y) : Infinity;
    if (tacklerD < 18) {
      world.tackleT += dt;
      if (world.tackleT > 0.35) {
        const dx = world.carrier.x - tackler.x, dy = world.carrier.y - tackler.y;
        const dd = Math.hypot(dx, dy) || 1;
        kickBall(ball, world.carrier.x + (dx / dd) * 120, world.carrier.y + (dy / dd) * 120, 230, 0, tackler.team);
        world.carrier = null;
        world.tackleT = 0;
        world.sfx.kick(0.4);
      }
    } else {
      world.tackleT = 0;
    }
  }

  // --- The human's player -------------------------------------------------
  updateControlled();
  const me = world.controlled;
  const isMyBall = world.carrier && world.carrier.team === 'home';
  if (me && !world.autopilot) {
    const dir = moveDirection(input);
    if (dir) movePlayer(me, dir.dx, dir.dy, pressed(input, 'sprint'), dt);
    else { me.vx = 0; me.vy = 0; me.sprinting = false; }
    if (isMyBall && world.carrier === me) {
      if (pressed(input, 'pass')) doPass(me);
      if (pressed(input, 'shoot')) doShoot(me);
      const click = takeClick(input);
      if (click) {
        if (click.shoot) doShoot(me, click.x, click.y);
        else doPass(me, click.x, click.y);
      }
    } else {
      takeClick(input); // clicks off the ball do nothing
    }
  } else if (me && world.autopilot && isMyBall && world.carrier === me) {
    // Autopilot drives the human's team too (screenshots and demos).
    const acted = updateCarrierAI(me, world.home, world.away, ball, dt);
    if (acted === 'pass' || acted === 'shoot') world.carrier = null;
  }

  // --- AI ------------------------------------------------------------------
  // Loose ball: the nearest Red outfield player (other than yours) runs to trap it,
  // so a pass is received instead of rolling past a team that holds its shape.
  const looseChaser = !world.carrier
    ? nearestPlayer(world.home.filter((p) => p.role !== 'GK' && p !== me), ball.x, ball.y)
    : null;
  for (const p of world.home) {
    if (p === me || p.role === 'GK') continue;
    if (p === looseChaser) {
      movePlayer(p, ball.x + ball.vx * 0.3 - p.x, ball.y + ball.vy * 0.3 - p.y, true, dt);
      continue;
    }
    if (world.carrier && world.carrier.team === 'home' && world.carrier !== p) {
      updateTeammate(p, ball, true, dt);
    } else if (!world.carrier || world.carrier.team === 'away') {
      updateTeammate(p, ball, false, dt);
    }
  }
  // Away team: if they have the ball their carrier attacks, the rest defend.
  const awayCarrier = world.carrier && world.carrier.team === 'away' ? world.carrier : null;
  const awayOutfield = world.away.filter((p) => p.role !== 'GK' && p !== awayCarrier);
  if (awayCarrier) {
    const acted = updateCarrierAI(awayCarrier, world.away, world.home, ball, dt);
    if (acted === 'shoot') world.sfx.kick(1);
    else if (acted === 'pass') world.sfx.pass();
    if (acted === 'pass' || acted === 'shoot') world.carrier = null;
  }
  updateDefenders(awayOutfield, ball, awayCarrier, dt);
  for (const p of world.away) {
    if (p.role === 'GK') updateGoalkeeper(p, ball, dt);
  }
  // Home goalkeeper.
  const homeGk = world.home.find((p) => p.role === 'GK');
  if (homeGk) updateGoalkeeper(homeGk, ball, dt);
  // Home defenders press when the away team has the ball.
  if (awayCarrier) {
    const defenders = world.home.filter((p) => p.role !== 'GK' && p !== me);
    updateDefenders(defenders, ball, awayCarrier, dt);
  }

  // --- Ball -----------------------------------------------------------------
  // During the goal celebration the ball stays in the net and the players hold
  // their celebration; the match timer counts the celebration down.
  if (match.phase === 'goal') {
    updateMatch(world, dt);
    updateCrowd(world.crowd, dt);
    return;
  }
  if (world.carrier) {
    glueBallToCarrier(ball, world.carrier);
  } else {
    updateBall(ball, dt);
    // A fast ball can be blocked or saved by any player it runs into.
    deflectOffPlayers(ball, all);
  }
  if (match.phase === 'play') checkGoal(world);
  updateMatch(world, dt);
  updateCrowd(world.crowd, dt);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  clearJustPressed(world.input);
  render(ctx, world);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks for the maker's own playtests (not part of the game): the state the
// browser automation reads to prove players move, passes travel and goals register.
window.__game = {
  world,
  state() {
    return {
      phase: world.match.phase,
      clock: world.match.clock,
      scoreHome: world.match.scoreHome,
      scoreAway: world.match.scoreAway,
      ball: { x: world.ball.x, y: world.ball.y, z: world.ball.z, speed: ballSpeed(world.ball) },
      controlled: world.controlled ? { x: world.controlled.x, y: world.controlled.y, num: world.controlled.num } : null,
      carrier: world.carrier ? { team: world.carrier.team, num: world.carrier.num } : null,
      players: [...world.home, ...world.away].map((p) => (
        { team: p.team, num: p.num, role: p.role, x: p.x, y: p.y, stamina: p.stamina }
      )),
    };
  },
  // Drive the ball into the away goal from open play, as a playtest shortcut.
  testGoal() {
    const c = pitchCenter();
    world.ball.x = c.x + 200;
    world.ball.y = c.y;
    world.ball.z = 0;
    kickBall(world.ball, 99999, c.y, 800, 0, 'home');
  },
};
