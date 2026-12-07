// shots.js — screenshot staging: the ?shot= states the maker photographs.
// Each state sets the match up exactly as the screenshot needs it, then freezes the
// clock so the frame stays put: kickoff (0-0, 2:00, both teams set), action (a pass
// travelling mid-match), goal (ball in the net, crowd erupting, score updated) and
// fulltime (the result screen). These are real states of the real game, not mock-ups:
// the same match code runs them, and a goal shot replays a real goal event.

import { PITCH } from './config.js';
import { registerGoal, setupKickoff, endMatch } from './match.js';
import { resetBall, kickBall } from './ball.js';
import { pitchCenter } from './pitch.js';

/** Stage one of the four screenshot states. Returns true when a state was staged. */
export function stageShot(world, name) {
  const { match, ball } = world;
  match.frozen = true; // the clock never moves in a staged shot
  if (name === 'kickoff') {
    match.clock = 120;
    match.scoreHome = 0;
    match.scoreAway = 0;
    match.goals = [];
    setupKickoff(world, 'home');
    return true;
  }
  if (name === 'action') {
    match.clock = 67; // 1:07 left, mid-match
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.goals = [{ team: 'home', clock: 96 }];
    match.phase = 'play';
    match.message = '';
    match.messageT = 0;
    // Spread the teams across the pitch, mid-move.
    const c = pitchCenter();
    const fw = world.home.find((p) => p.role === 'FW');
    const mf = world.home.find((p) => p.role === 'MF');
    const df = world.home.find((p) => p.role === 'DF');
    const opp = world.away.find((p) => p.role === 'FW');
    if (fw) { fw.x = c.x + 120; fw.y = c.y - 60; fw.faceX = 1; fw.faceY = -0.3; }
    if (mf) { mf.x = c.x - 60; mf.y = c.y + 40; mf.faceX = 1; mf.faceY = 0.2; }
    if (df) { df.x = c.x - 260; df.y = c.y - 120; }
    if (opp) { opp.x = c.x + 40; opp.y = c.y + 90; opp.faceX = -1; }
    // The ball is mid-pass, travelling from midfield toward the forward, with a trail.
    resetBall(ball, c.x - 140, c.y + 30);
    kickBall(ball, fw ? fw.x : c.x + 120, fw ? fw.y : c.y - 60, 560, 0, 'home');
    for (let i = 0; i < 8; i++) {
      ball.trail.push({ x: ball.x - i * 14, y: ball.y - i * 2, z: 0 });
    }
    world.controlled = mf || null;
    return true;
  }
  if (name === 'goal') {
    match.clock = 43; // 0:43 left
    match.scoreHome = 1; // registerGoal below makes it 2
    match.scoreAway = 0;
    match.goals = [{ team: 'home', clock: 96 }];
    match.phase = 'play';
    // Put the ball on the goal line, flying into the right-hand net, then score it
    // through the real goal path so the banner, crowd and confetti all fire.
    resetBall(ball, PITCH.x + PITCH.w - 30, PITCH.y + PITCH.h / 2 + 18);
    kickBall(ball, PITCH.x + PITCH.w + 30, PITCH.y + PITCH.h / 2 + 18, 700, 120, 'home');
    ball.x = PITCH.x + PITCH.w + 8; // already across the line, inside the net
    registerGoal(world, 'home');
    // A forward wheels away in celebration near the goal.
    const fw = world.home.find((p) => p.role === 'FW');
    if (fw) { fw.x = PITCH.x + PITCH.w - 190; fw.y = PITCH.y + PITCH.h / 2 - 90; fw.faceX = 1; fw.faceY = -0.5; }
    const gk = world.away.find((p) => p.role === 'GK');
    if (gk) { gk.x = PITCH.x + PITCH.w - 40; gk.y = PITCH.y + PITCH.h / 2 + 60; gk.diveT = 0.5; }
    return true;
  }
  if (name === 'fulltime') {
    match.clock = 0;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.goals = [
      { team: 'home', clock: 96 },
      { team: 'away', clock: 58 },
      { team: 'home', clock: 31 },
    ];
    endMatch(world);
    match.messageT = 999;
    return true;
  }
  return false;
}
