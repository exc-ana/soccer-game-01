// config.js — every tunable number for Harbor Kick lives here, in one place.
// Harbor Kick is an original 2D soccer game: Harbor Reds (you) vs Dockside Blues.

export const VIEW = { w: 1280, h: 720 };
export const BOARD_H = 58; // scoreboard bar across the top of the canvas

// The pitch rectangle on the canvas. The crowd stands fill the border around it.
export const PITCH = { x: 96, y: 108, w: 1088, h: 536 };
export const GOAL = { mouth: 150, depth: 18, barZ: 42 }; // goal mouth height, net depth, crossbar height
export const MATCH_SECONDS = 120; // a 2:00 match

export const TEAMS = {
  home: {
    key: 'home', name: 'Harbor Reds', short: 'HAR',
    kit: '#e23b3b', trim: '#ffffff', dark: '#8f1d1d', socks: '#e23b3b',
  },
  away: {
    key: 'away', name: 'Dockside Blues', short: 'DOC',
    kit: '#2f6fe0', trim: '#ffd23e', dark: '#1c3f8f', socks: '#2f6fe0',
  },
};

// Formation spots as fractions of the pitch, for a team attacking to the right.
// Away mirrors them (x -> 1 - x) because it attacks to the left.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, num: 1 },
  { role: 'DF', x: 0.24, y: 0.25, num: 2 },
  { role: 'DF', x: 0.24, y: 0.75, num: 3 },
  { role: 'MF', x: 0.47, y: 0.50, num: 8 },
  { role: 'FW', x: 0.67, y: 0.50, num: 9 },
];

export const PLAYER_R = 13;
export const BALL_R = 7;

// Movement (pixels per second) and stamina. Sprinting is fast but drains stamina;
// a tired player is slower, so shaping a move beats chasing the ball all game.
export const WALK_SPEED = 215;
export const SPRINT_SPEED = 305;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26; // per second while sprinting
export const STAMINA_RECOVER = 13; // per second while not sprinting
export const TIRED_BELOW = 22; // under this, top speed drops sharply

// Ball kicks. A pass is quick and flat; a shot is hard and rises (z lift).
export const PASS_SPEED = 560;
export const SHOT_SPEED = 820;
export const SHOT_LIFT = 260;
export const BALL_FRICTION = 0.62; // exponential damping per second
export const GRAVITY_Z = 620; // pulls a rising ball back down

export const CROWD_ROWS = 5; // rows of crowd dots in each stand
