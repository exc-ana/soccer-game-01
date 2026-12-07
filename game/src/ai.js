// ai.js — the brains: teammates hold their shape and make runs, opponents press
// and shoot, goalkeepers track the ball and dive. The human's team-mates are AI too;
// only the nearest outfield player is human-controlled, and control switches to
// whoever is closest to the ball, so the human shapes the move instead of chasing.

import { PITCH, GOAL } from './config.js';
import { attackedGoal, distanceToAttackedGoal, pitchCenter } from './pitch.js';
import { movePlayer, nearestPlayer, nearestTeammate, topSpeed } from './players.js';
import { kickBall, shootBall, ballSpeed, passSpeedFor } from './ball.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/** Where a player should stand when their team has the ball: home, shifted with play. */
export function shapePosition(p, ball, hasPossession) {
  const c = pitchCenter();
  // The whole shape slides toward the ball; forwards push up when we attack.
  const shiftX = (ball.x - c.x) * 0.28;
  const shiftY = (ball.y - c.y) * 0.22;
  let x = p.homeX + shiftX;
  let y = p.homeY + shiftY;
  if (hasPossession && p.role === 'FW') x += p.team === 'home' ? 70 : -70;
  if (hasPossession && p.role === 'MF') x += p.team === 'home' ? 34 : -34;
  x = clamp(x, PITCH.x + 20, PITCH.x + PITCH.w - 20);
  y = clamp(y, PITCH.y + 20, PITCH.y + PITCH.h - 20);
  return { x, y };
}

/** A teammate without the ball: hold shape, or make a run up the wing. */
export function updateTeammate(p, ball, hasPossession, dt) {
  const spot = shapePosition(p, ball, hasPossession);
  const dx = spot.x - p.x, dy = spot.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 12) movePlayer(p, dx, dy, false, dt);
  else { p.vx = 0; p.vy = 0; }
}

/** Pick the best pass: the teammate furthest upfield who is open (no opponent close). */
export function choosePassTarget(carrier, teammates, opponents) {
  let best = null, bestScore = -Infinity;
  const dir = carrier.team === 'home' ? 1 : -1;
  for (const mate of teammates) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * dir; // how far upfield the pass goes
    let nearestOpp = Infinity;
    for (const opp of opponents) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    const openness = Math.min(nearestOpp, 160);
    const score = forward * 0.9 + openness * 1.4 - Math.hypot(mate.x - carrier.x, mate.y - carrier.y) * 0.25;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

/** The ball carrier's AI: dribble upfield, pass when pressed, shoot when in range. */
export function updateCarrierAI(carrier, teammates, opponents, ball, dt) {
  const goal = attackedGoal(carrier.team);
  const gy = goal.y + goal.h / 2;
  const gx = goal.side === 'left' ? goal.x : goal.x;
  const distGoal = Math.hypot(gx - carrier.x, gy - carrier.y);
  const presser = nearestPlayer(opponents, carrier.x, carrier.y);
  const pressDist = presser ? Math.hypot(presser.x - carrier.x, presser.y - carrier.y) : Infinity;

  if (distGoal < 230 && Math.abs(carrier.y - gy) < 130 && carrier.kickCooldown <= 0) {
    // In range: shoot at the far corner.
    const aimY = gy + (carrier.y < gy ? -52 : 52);
    shootBall(ball, gx, aimY, carrier.team);
    carrier.kickCooldown = 0.6;
    return 'shoot';
  }
  if (pressDist < 46 && carrier.kickCooldown <= 0) {
    // Pressed: pass to the open teammate.
    const target = choosePassTarget(carrier, teammates, opponents);
    if (target) {
      const leadX = target.vx * 0.35, leadY = target.vy * 0.35;
      const dist = Math.hypot(target.x - carrier.x, target.y - carrier.y);
      kickBall(ball, target.x + leadX, target.y + leadY, passSpeedFor(dist), 0, carrier.team);
      carrier.kickCooldown = 0.5;
      return 'pass';
    }
  }
  // Dribble toward goal, steering around the nearest opponent.
  let dx = gx - carrier.x, dy = (gy - carrier.y) * 0.55;
  if (presser && pressDist < 90) {
    const awayX = carrier.x - presser.x, awayY = carrier.y - presser.y;
    const ad = Math.hypot(awayX, awayY) || 1;
    dx += (awayX / ad) * 90; dy += (awayY / ad) * 90;
  }
  movePlayer(carrier, dx, dy, false, dt);
  return 'dribble';
}

/** Opponents without the ball: the nearest two press, the rest hold their shape.
 *  When the ball is loose, the nearest defender chases it down instead. */
export function updateDefenders(defenders, ball, carrier, dt) {
  const sorted = [...defenders].sort((a, b) =>
    Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  defenders.forEach((p) => {
    if (p.role === 'GK') return;
    const rank = sorted.indexOf(p);
    if (!carrier) {
      // Loose ball: the nearest defender hunts it, the rest hold shape.
      if (rank === 0) {
        movePlayer(p, ball.x + ball.vx * 0.3 - p.x, ball.y + ball.vy * 0.3 - p.y, true, dt);
      } else {
        updateTeammate(p, ball, false, dt);
      }
      return;
    }
    if (rank === 0) {
      // First presser hunts the carrier; the second cuts the passing lane.
      movePlayer(p, carrier.x - p.x, carrier.y - p.y, true, dt);
    } else if (rank === 1 && carrier) {
      const mx = (carrier.x + ball.x) / 2, my = (carrier.y + ball.y) / 2;
      movePlayer(p, mx - p.x, my - p.y, false, dt);
    } else {
      updateTeammate(p, ball, false, dt);
    }
  });
}

/** Goalkeeper: shuffle along the goal line tracking the ball, dive at a fast shot.
 *  A dive goes AT the ball's line, not away from it: the keeper bursts toward the
 *  spot the ball will cross, so a well-placed dive is a real save. */
export function updateGoalkeeper(gk, ball, dt) {
  const cy = PITCH.y + PITCH.h / 2;
  const goalX = gk.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const targetY = clamp(cy + (ball.y - cy) * 0.42, cy - 74, cy + 74);
  const diving = gk.diveT > 0;
  if (!diving) {
    const dx = goalX - gk.x, dy = targetY - gk.y;
    movePlayer(gk, dx, dy, false, dt);
  }
  // A fast ball heading for this goal: dive across to the ball's line.
  const headingAtGoal = ballSpeed(ball) > 420 &&
    ((gk.team === 'home' && ball.vx < -80) || (gk.team === 'away' && ball.vx > 80));
  const close = Math.abs(ball.x - goalX) < 340;
  if (headingAtGoal && close && gk.diveT <= 0) {
    gk.diveT = 0.55;
    gk.diveTargetY = clamp(ball.y, cy - GOAL.mouth / 2, cy + GOAL.mouth / 2);
  }
  if (diving) {
    const dy = (gk.diveTargetY ?? targetY) - gk.y;
    const step = Math.sign(dy) * 460 * dt;
    gk.y += Math.abs(step) > Math.abs(dy) ? dy : step;
    gk.y = clamp(gk.y, PITCH.y + 16, PITCH.y + PITCH.h - 16);
    const dx = goalX - gk.x;
    gk.x += Math.abs(dx) > 30 * dt ? Math.sign(dx) * 30 * dt : dx;
  }
}

/** Who has the ball: the closest player to a slow, low ball. A pass arrives slow
 *  enough to trap (see passSpeedFor), a shot stays too fast to catch. */
export function findCarrier(allPlayers, ball) {
  if (ball.z > 14 || ballSpeed(ball) > 420) return null;
  let best = null, bestD = Infinity;
  for (const p of allPlayers) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return bestD < 24 ? best : null;
}

/** Keep the ball glued a step ahead of its carrier as they run. */
export function glueBallToCarrier(ball, carrier) {
  const ahead = 15;
  ball.x = carrier.x + carrier.faceX * ahead;
  ball.y = carrier.y + carrier.faceY * ahead;
  ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.trail.length = 0;
}
