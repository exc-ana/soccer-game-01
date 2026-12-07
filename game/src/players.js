// players.js — the players: who they are, where they stand, how they move and tire.
// Five a side including the goalkeeper. Each player has stamina: sprinting drains it,
// and a tired player runs slower, so a team that sprints everywhere fades late on.

import { PITCH, FORMATION, TEAMS, PLAYER_R, WALK_SPEED, SPRINT_SPEED,
  STAMINA_MAX, STAMINA_DRAIN, STAMINA_RECOVER, TIRED_BELOW } from './config.js';
import { clampToPitch } from './pitch.js';

let nextId = 1;

export function createPlayer(team, slot) {
  const spot = FORMATION[slot];
  const home = homePosition(team, slot);
  return {
    id: nextId++,
    team, role: spot.role, num: spot.num,
    x: home.x, y: home.y, homeX: home.x, homeY: home.y,
    vx: 0, vy: 0,
    faceX: team === 'home' ? 1 : -1, faceY: 0, // which way the player is looking
    stamina: STAMINA_MAX,
    sprinting: false,
    controlled: false, // the player the human is driving right now
    diveT: 0, // goalkeeper dive timer (a dive is a burst, then recovery)
    kickCooldown: 0,
    r: PLAYER_R,
  };
}

export function createTeam(team) {
  const players = [];
  for (let i = 0; i < FORMATION.length; i++) players.push(createPlayer(team, i));
  return players;
}

/** A player's formation home, on the pitch, mirrored for the away team. */
export function homePosition(team, slot) {
  const spot = FORMATION[slot];
  const fx = team === 'home' ? spot.x : 1 - spot.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + spot.y * PITCH.h };
}

export function teamKit(team) { return TEAMS[team]; }

/** Top speed right now: sprinting is fast, but a tired player cannot sprint. */
export function topSpeed(p) {
  if (p.stamina < TIRED_BELOW) return WALK_SPEED * 0.72;
  return p.sprinting ? SPRINT_SPEED : WALK_SPEED;
}

/** Steer a player toward a direction (dx, dy need not be normalised). */
export function movePlayer(p, dx, dy, sprint, dt) {
  const len = Math.hypot(dx, dy);
  p.sprinting = sprint && len > 0.01 && p.stamina > 1;
  const speed = topSpeed(p);
  if (len > 0.01) {
    const nx = dx / len, ny = dy / len;
    p.vx = nx * speed;
    p.vy = ny * speed;
    p.faceX = nx; p.faceY = ny;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  } else {
    p.vx = 0; p.vy = 0;
  }
  clampToPitch(p);
  if (p.sprinting) {
    p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
  } else {
    p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_RECOVER * dt);
  }
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
  if (p.diveT > 0) p.diveT -= dt;
}

/** The nearest player of a team to a point (used to pick who the human controls). */
export function nearestPlayer(players, x, y, onlyOutfield = false) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (onlyOutfield && p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** The nearest teammate to a point, excluding one player (a pass target picker). */
export function nearestTeammate(players, except, x, y) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p === except || p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Reset a whole team to its formation spots (kickoff). */
export function resetTeamToFormation(players) {
  players.forEach((p, i) => {
    const home = homePosition(p.team, i);
    p.x = home.x; p.y = home.y; p.homeX = home.x; p.homeY = home.y;
    p.vx = 0; p.vy = 0;
    p.faceX = p.team === 'home' ? 1 : -1; p.faceY = 0;
    p.stamina = STAMINA_MAX; p.diveT = 0; p.kickCooldown = 0;
  });
}
