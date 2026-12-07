// ball.js — the ball: its physics, its flight, and how kicks launch it.
// The ball has a height (z) so a shot can rise over a defender and drop into the net;
// its shadow stays on the grass so the eye can always track it.

import { BALL_R, BALL_FRICTION, GRAVITY_Z, PASS_SPEED, SHOT_SPEED, SHOT_LIFT } from './config.js';

export function createBall(x, y) {
  return {
    x, y, z: 0,           // ground position and height above the grass
    vx: 0, vy: 0, vz: 0,  // velocity, including vertical
    r: BALL_R,
    trail: [],            // recent ground positions, drawn as a motion trail
    lastKickBy: null,     // team that last kicked it (for the crowd's reaction)
    rolling: false,
    freeT: 1,             // seconds since the ball was last kicked (deflection grace)
  };
}

export function resetBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.trail.length = 0;
  ball.lastKickBy = null;
  ball.rolling = false;
  ball.freeT = 1;
}

/** Launch the ball toward a target point. lift > 0 makes it rise like a shot. */
export function kickBall(ball, targetX, targetY, speed, lift, kickerTeam) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.lastKickBy = kickerTeam;
  ball.rolling = true;
  ball.freeT = 0; // a fresh kick gets a short grace before it can be deflected
}

/** A pass is only as hard as it needs to be: a short pass arrives slow enough to
 *  trap, a long one still travels. Keeps passes from flying through the receiver. */
export function passSpeedFor(dist) {
  return Math.max(240, Math.min(520, dist * 1.6));
}

/** A pass: flat, quick, and aimed a step ahead of the receiver so it travels. */
export function passBall(ball, fromX, fromY, toX, toY, leadX, leadY, kickerTeam) {
  const dist = Math.hypot(toX - fromX, toY - fromY);
  kickBall(ball, toX + leadX, toY + leadY, passSpeedFor(dist), 0, kickerTeam);
}

/** A shot: hard, rising, aimed at a spot inside the goal mouth. */
export function shootBall(ball, targetX, targetY, kickerTeam) {
  kickBall(ball, targetX, targetY, SHOT_SPEED, SHOT_LIFT, kickerTeam);
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/**
 * A fast ball that hits a player is deflected: the goalkeeper's dive and a
 * defender's block are real. A slow ball is left alone — the carrier logic
 * traps it instead. Returns the player it hit, or null.
 */
export function deflectOffPlayers(ball, players) {
  // A ball fresh off the boot cannot be deflected yet: it must clear the
  // passer first, or every pass under pressure dies on the spot.
  if (ball.z > 26 || ballSpeed(ball) < 300 || ball.freeT < 0.12) return null;
  for (const p of players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const minD = p.r + ball.r + 2;
    if (d >= minD || d === 0) continue;
    const nx = dx / d, ny = dy / d;
    // Push the ball out of the player and bounce it off, damped.
    ball.x = p.x + nx * minD;
    ball.y = p.y + ny * minD;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx = (ball.vx - 2 * dot * nx) * 0.45;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.45;
      ball.vz = Math.abs(ball.vz) * 0.4 + 40;
      if (ballSpeed(ball) < 130) { ball.vx = 0; ball.vy = 0; }
      return p;
    }
  }
  return null;
}

export function updateBall(ball, dt) {
  ball.freeT += dt;
  // Remember where it has been, for the motion trail.
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Height: gravity pulls a rising ball back to the grass.
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= GRAVITY_Z * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  // Friction slows the roll; a ball barely moving has stopped.
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (ballSpeed(ball) < 6) { ball.vx = 0; ball.vy = 0; ball.rolling = false; }
}
