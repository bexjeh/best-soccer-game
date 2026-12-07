// Harbor Cup — configuration for a fast 5-a-side arcade soccer match.
// All tuning lives here so the world, the AI and the renderer agree on one
// set of numbers. Canvas is fixed 1280x720; the pitch sits between the
// scoreboard bar at the top and the tactics hotbar at the bottom.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const HUD_TOP = 64; // scoreboard bar height
export const HOTBAR_TOP = 648; // tactics hotbar starts here
export const PITCH = { x: 30, y: 84, w: 1220, h: 552 };
export const GOAL_MOUTH = { top: 288, bottom: 432 }; // goal opening, canvas y
export const GOAL_DEPTH = 26;
export const BALL_R = 7;
export const PLAYER_R = 14;

export const TICK = 1000 / 60;
export const MATCH_SECONDS = 150; // real seconds per match; clock shows 00:00-90:00
export const BUFFER_TICKS = 6; // input buffer window (verified past the 4-tick saturation point)
export const GOAL_BANNER_TICKS = 150; // 2.5 s celebration before the next kick-off
export const KICKOFF_TICKS = 90; // 1.5 s countdown before play resumes

export const PLAYER_ACCEL = 0.55;
export const PLAYER_MAX_SPEED = 4.6;
export const PLAYER_FRICTION = 0.86;
export const BALL_FRICTION = 0.986;
export const BALL_MAX_SPEED = 16;
export const SHOOT_SPEED = 13.5;
export const PASS_SPEED = 9.5;
export const TACKLE_RANGE = 26;
export const TACKLE_COOLDOWN_TICKS = 45;
export const AI_SHOOT_RANGE = 260;
export const AI_SHOOT_COOLDOWN_TICKS = 150;
export const AI_PASS_COOLDOWN_TICKS = 120;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'HARBOR GULLS',
    short: 'HAR',
    color: '#2f6fd0',
    dark: '#1d4f9c',
    trim: '#bfe0ff',
    attackX: 1, // attacks the right-hand goal
    numbers: [1, 3, 6, 8, 9],
    names: ['K. Marlow', 'D. Okafor', 'R. Lindt', 'T. Ferreira', 'J. Ashford'],
    ratings: [82, 76, 79, 84, 88],
  },
  away: {
    key: 'away',
    name: 'EMBER FOXES',
    short: 'EMB',
    color: '#e2603a',
    dark: '#a83c1e',
    trim: '#ffd9c2',
    attackX: -1, // attacks the left-hand goal
    numbers: [1, 2, 5, 7, 10],
    names: ['S. Varga', 'M. Ito', 'P. Novak', 'L. Duarte', 'A. Kessler'],
    ratings: [81, 74, 78, 83, 86],
  },
};

// Formation slots as fractions of the pitch (0..1 across, 0..1 down),
// from the team's own goal to the opponent's goal. Index 0 is the keeper.
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'GK' },
  { x: 0.28, y: 0.22, role: 'DF' },
  { x: 0.28, y: 0.78, role: 'DF' },
  { x: 0.55, y: 0.38, role: 'MF' },
  { x: 0.62, y: 0.62, role: 'FW' },
];

export const HOTBAR = [
  { key: '1', label: 'PASS', hint: 'K' },
  { key: '2', label: 'SHOOT', hint: 'SPACE' },
  { key: '3', label: 'TACKLE', hint: 'L' },
  { key: '4', label: 'SPRINT', hint: 'SHIFT' },
  { key: '5', label: 'SWITCH', hint: 'TAB' },
  { key: '6', label: 'TACTICS', hint: 'T' },
  { key: '7', label: 'SUB', hint: 'U' },
  { key: '8', label: 'PAUSE', hint: 'P' },
  { key: '9', label: 'RESTART', hint: 'R' },
];

export function displayClock(elapsedSeconds) {
  const shown = Math.min(90 * 60, Math.floor((elapsedSeconds / MATCH_SECONDS) * 90 * 60));
  const mm = String(Math.floor(shown / 60)).padStart(2, '0');
  const ss = String(shown % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function periodLabel(elapsedSeconds) {
  if (elapsedSeconds >= MATCH_SECONDS) return 'FULL TIME';
  return elapsedSeconds < MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF';
}
