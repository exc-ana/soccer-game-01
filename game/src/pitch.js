// pitch.js — pitch geometry: where the lines, boxes and goals are, in canvas pixels.
// All gameplay positions live in canvas coordinates; helpers here translate them.

import { PITCH, GOAL } from './config.js';

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}

export function pitchLeft() { return PITCH.x; }
export function pitchRight() { return PITCH.x + PITCH.w; }
export function pitchTop() { return PITCH.y; }
export function pitchBottom() { return PITCH.y + PITCH.h; }

/** Clamp a point so it stays on the pitch (players never leave the grass). */
export function clampToPitch(p, margin = 14) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
  return p;
}

/** The goal mouth a team defends: 'home' defends the left goal, 'away' the right. */
export function defendedGoal(team) {
  const cy = PITCH.y + PITCH.h / 2;
  if (team === 'home') {
    return { x: PITCH.x, y: cy - GOAL.mouth / 2, w: GOAL.depth, h: GOAL.mouth, side: 'left' };
  }
  return { x: PITCH.x + PITCH.w, y: cy - GOAL.mouth / 2, w: GOAL.depth, h: GOAL.mouth, side: 'right' };
}

/** The goal a team attacks. */
export function attackedGoal(team) {
  return defendedGoal(team === 'home' ? 'away' : 'home');
}

/** True when the ball has crossed a goal line inside the mouth and under the bar. */
export function ballCrossedLine(ball) {
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2 - 2;
  const underBar = ball.z < GOAL.barZ;
  if (!inMouth || !underBar) return null;
  if (ball.x < PITCH.x - 2) return 'away'; // ball in the left net: away scores
  if (ball.x > PITCH.x + PITCH.w + 2) return 'home'; // ball in the right net: home scores
  return null;
}

/** Kickoff spot for the team that restarts, at the centre circle. */
export function kickoffSpot() {
  const c = pitchCenter();
  return { x: c.x, y: c.y };
}

/** Distance from a point to the goal a team attacks (used by AI shooting range). */
export function distanceToAttackedGoal(team, x, y) {
  const g = attackedGoal(team);
  const gx = g.side === 'left' ? g.x : g.x;
  const gy = g.y + g.h / 2;
  return Math.hypot(gx - x, gy - y);
}
