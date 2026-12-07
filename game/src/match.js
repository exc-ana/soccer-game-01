// match.js — the match itself: phases, the clock, the score, goals and full time.
// Phases: 'kickoff' (teams set, whistle to start) -> 'play' -> 'goal' (celebration,
// then kickoff again) -> 'fulltime' (result screen, press R to play again).
// The clock only runs during 'play', so a match always ends at 0:00.

import { MATCH_SECONDS } from './config.js';
import { createBall, resetBall } from './ball.js';
import { createTeam, resetTeamToFormation } from './players.js';
import { kickoffSpot, ballCrossedLine } from './pitch.js';

export function createMatch() {
  const match = {
    phase: 'kickoff',       // kickoff | play | goal | fulltime
    clock: MATCH_SECONDS,   // seconds left
    scoreHome: 0,
    scoreAway: 0,
    goalScorer: null,       // 'home' | 'away' while celebrating
    goalT: 0,               // seconds left in the goal celebration
    kickoffTeam: 'home',    // who restarts after a goal
    message: '',            // banner text ('GOAL!', 'FULL TIME', ...)
    messageT: 0,
    frozen: false,          // screenshots freeze the clock
    speed: 1,               // clock speed multiplier (testing)
    goals: [],              // log of goals: {team, clock}
    startedAt: null,
  };
  return match;
}

/** Set up a fresh kickoff: teams in formation, ball on the centre spot. */
export function setupKickoff(world, team) {
  const { match, ball } = world;
  resetTeamToFormation(world.home);
  resetTeamToFormation(world.away);
  const spot = kickoffSpot();
  resetBall(ball, spot.x, spot.y);
  match.phase = 'kickoff';
  match.kickoffTeam = team;
  match.message = team === 'home' ? 'KICK OFF — Harbor Reds to start' : 'KICK OFF — Dockside Blues to start';
  match.messageT = 2.5;
  // Nudge the kicking team's forward onto the ball (inside carrier range).
  const fw = (team === 'home' ? world.home : world.away).find((p) => p.role === 'FW');
  if (fw) { fw.x = spot.x - (team === 'home' ? 18 : -18); fw.y = spot.y; }
  world.carrier = null;
  world.controlled = null;
}

/** Start the whole match over (used at boot and on restart). */
export function startMatch(world) {
  world.match.clock = MATCH_SECONDS;
  world.match.scoreHome = 0;
  world.match.scoreAway = 0;
  world.match.goals = [];
  world.match.goalScorer = null;
  world.crowd.excitement = 0;
  setupKickoff(world, 'home');
}

/** Blow the whistle and start play from the kickoff phase. */
export function beginPlay(world) {
  world.match.phase = 'play';
  world.match.message = '';
  world.match.messageT = 0;
  world.sfx.whistle(false);
}

/** A goal has been scored: update the score, celebrate, then restart. */
export function registerGoal(world, scoringTeam) {
  const { match } = world;
  if (scoringTeam === 'home') match.scoreHome++;
  else match.scoreAway++;
  match.goals.push({ team: scoringTeam, clock: match.clock });
  match.goalScorer = scoringTeam;
  match.goalT = 3.0;
  match.phase = 'goal';
  const name = scoringTeam === 'home' ? 'Harbor Reds' : 'Dockside Blues';
  match.message = `GOAL! ${name} score!`;
  match.messageT = 3.0;
  world.crowd.excitement = 1;
  world.crowd.confetti = 140;
  world.sfx.cheer();
  world.sfx.whistle(false);
}

/** The clock hit zero: full time, show the result. */
export function endMatch(world) {
  const { match } = world;
  match.phase = 'fulltime';
  match.clock = 0;
  const h = match.scoreHome, a = match.scoreAway;
  match.message = h === a ? 'FULL TIME — Draw!' :
    h > a ? 'FULL TIME — Harbor Reds win!' : 'FULL TIME — Dockside Blues win!';
  match.messageT = 999;
  world.sfx.whistle(true);
}

/** Advance the match clock and phases. Called once per frame. */
export function updateMatch(world, dt) {
  const { match } = world;
  if (match.messageT > 0) match.messageT -= dt;

  if (match.phase === 'play' && !match.frozen) {
    match.clock -= dt * match.speed;
    if (match.clock <= 0) {
      endMatch(world);
      return;
    }
  }
  if (match.phase === 'goal') {
    match.goalT -= dt;
    if (match.goalT <= 0) {
      // The conceding team restarts.
      setupKickoff(world, match.goalScorer === 'home' ? 'away' : 'home');
    }
  }
}

/** Check the ball against both goal lines; returns the scoring team or null. */
export function checkGoal(world) {
  const scorer = ballCrossedLine(world.ball);
  if (scorer && world.match.phase === 'play') registerGoal(world, scorer);
  return scorer;
}

/** "2:00" style clock text for the scoreboard. */
export function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Scoreline text for the result screen. */
export function resultText(match) {
  return `${match.scoreHome} – ${match.scoreAway}`;
}
