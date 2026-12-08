// Harbor Cup — the match world: players, ball physics, AI, goals and stats.
// One fixed-timestep update per tick (60 Hz). The controlled player is a
// Harbor Gulls outfielder; every other player is driven by small role AI:
// keepers guard their line, the nearest outfielder chases a loose ball,
// carriers dribble, shoot in range or pass when pressed.
import {
  PITCH, GOAL_MOUTH, GOAL_DEPTH, BALL_R, PLAYER_R, MATCH_SECONDS,
  TICK, BUFFER_TICKS, GOAL_BANNER_TICKS, KICKOFF_TICKS,
  PLAYER_ACCEL, PLAYER_MAX_SPEED, PLAYER_FRICTION, BALL_FRICTION,
  BALL_MAX_SPEED, SHOOT_SPEED, PASS_SPEED, TACKLE_RANGE,
  TACKLE_COOLDOWN_TICKS, AI_SHOOT_RANGE, AI_SHOOT_COOLDOWN_TICKS,
  AI_PASS_COOLDOWN_TICKS, TEAMS, FORMATION, displayClock,
} from './config.js';
import { makeRng } from './random.js';

const ATTACK_GOAL = { home: PITCH.x + PITCH.w, away: PITCH.x }; // x of the goal each team attacks
const DEFEND_GOAL = { home: PITCH.x, away: PITCH.x + PITCH.w };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function slotPos(teamKey, slot, ballX) {
  const f = FORMATION[slot];
  const dir = TEAMS[teamKey].attackX;
  // Formation slots are written from the team's own goal outward; flip for away.
  const fx = dir === 1 ? f.x : 1 - f.x;
  // The whole shape leans toward the ball so the team stays compact.
  const lean = ((ballX - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.12;
  return {
    x: PITCH.x + (fx + lean) * PITCH.w,
    y: PITCH.y + f.y * PITCH.h,
  };
}

function makePlayer(teamKey, slot) {
  const team = TEAMS[teamKey];
  return {
    team: teamKey,
    slot,
    num: team.numbers[slot],
    name: team.names[slot],
    rating: team.ratings[slot],
    role: FORMATION[slot].role,
    x: 0, y: 0, vx: 0, vy: 0,
    stamina: 96 + slot,
    tackleCd: 0,
    shootCd: 0,
    passCd: 0,
    hasBall: false,
    shots: 0,
    passes: 0,
    tackles: 0,
  };
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const players = [];
  for (const teamKey of ['home', 'away']) {
    for (let slot = 0; slot < 5; slot += 1) players.push(makePlayer(teamKey, slot));
  }
  const world = {
    rng,
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2, vx: 0, vy: 0, lastTouch: 'home' },
    score: { home: 0, away: 0 },
    elapsed: 0, // real seconds of match played
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTicks: 0,
    paused: false, // tactics panel open
    controlled: players[4], // Harbor Gulls #9, J. Ashford
    goalBanner: '',
    lastScorer: null,
    events: [], // { minute, team, scorer, text }
    subsUsed: 0,
    stats: {
      shots: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
      tackles: { home: 0, away: 0 },
      corners: { home: 0, away: 0 },
      fouls: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      offsides: { home: 0, away: 0 },
      onTarget: { home: 0, away: 0 },
      duels: { home: 0, away: 0 },
      distance: { home: 0, away: 0 },
      topSpeed: { home: 0, away: 0 },
      possessionTicks: { home: 0, away: 0 },
    },
    log: [],
  };
  resetKickoff(world, 'home');
  return world;
}

export function resetKickoff(world, kickoffTeam) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  for (const p of world.players) {
    const s = slotPos(p.team, p.slot, cx);
    p.x = s.x;
    p.y = s.y;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.tackleCd = 0;
  }
  // The kick-off taker stands on the ball; the other forward waits nearby.
  const taker = world.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  taker.x = cx - (kickoffTeam === 'home' ? 16 : -16);
  taker.y = cy;
  taker.hasBall = true;
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.lastTouch = kickoffTeam;
  world.phase = 'kickoff';
  world.phaseTicks = 0;
}

function carrier(world) {
  return world.players.find((p) => p.hasBall) ?? null;
}

function nearestToBall(world, teamKey, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== teamKey || p === exclude || p.role === 'GK') continue;
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function goalCenter(teamKey) {
  return { x: ATTACK_GOAL[teamKey], y: (GOAL_MOUTH.top + GOAL_MOUTH.bottom) / 2 };
}

function shootAt(world, player, targetX, targetY, power) {
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = (power ?? SHOOT_SPEED) * (0.9 + world.rng.next() * 0.2);
  world.ball.vx = (dx / d) * speed;
  world.ball.vy = (dy / d) * speed;
  world.ball.lastTouch = player.team;
  player.hasBall = false;
  player.shootCd = AI_SHOOT_COOLDOWN_TICKS;
  world.lastShooter = player;
  world.stats.shots[player.team] += 1;
  player.shots += 1;
  if (targetY >= GOAL_MOUTH.top && targetY <= GOAL_MOUTH.bottom) {
    world.stats.onTarget[player.team] += 1;
  }
}

function passTo(world, player, mate) {
  const dx = mate.x - player.x;
  const dy = mate.y - player.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / d) * PASS_SPEED;
  world.ball.vy = (dy / d) * PASS_SPEED;
  world.ball.lastTouch = player.team;
  player.hasBall = false;
  player.passCd = AI_PASS_COOLDOWN_TICKS;
  world.stats.passes[player.team] += 1;
  player.passes += 1;
  world.log.push(`${player.name} passes to ${mate.name}`);
}

function bestPassTarget(world, player) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate === player) continue;
    const forward = (mate.x - player.x) * TEAMS[player.team].attackX;
    const d = dist(mate.x, mate.y, player.x, player.y);
    const pressure = world.players.some(
      (o) => o.team !== player.team && dist(o.x, o.y, mate.x, mate.y) < 60,
    ) ? -40 : 0;
    const score = forward * 0.4 - d * 0.1 + pressure + mate.rating * 0.2;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

function tryTackle(world, defender) {
  const ballCarrier = carrier(world);
  if (!ballCarrier || ballCarrier.team === defender.team) return;
  if (defender.tackleCd > 0) return;
  if (dist(defender.x, defender.y, ballCarrier.x, ballCarrier.y) > TACKLE_RANGE + PLAYER_R) return;
  defender.tackleCd = TACKLE_COOLDOWN_TICKS;
  world.stats.tackles[defender.team] += 1;
  defender.tackles += 1;
  world.stats.duels[defender.team] += 1;
  // A clean tackle pokes the ball loose toward the defender's own half.
  const away = TEAMS[defender.team].attackX;
  world.ball.vx = -away * (4 + world.rng.next() * 3);
  world.ball.vy = (world.rng.next() - 0.5) * 6;
  ballCarrier.hasBall = false;
  world.ball.lastTouch = defender.team;
  world.log.push(`${defender.name} wins the ball with a tackle`);
}

function moveToward(player, tx, ty, speedScale) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return;
  const max = PLAYER_MAX_SPEED * (speedScale ?? 1) * (0.75 + player.stamina / 400);
  player.vx += (dx / d) * PLAYER_ACCEL * 1.6;
  player.vy += (dy / d) * PLAYER_ACCEL * 1.6;
  const sp = Math.hypot(player.vx, player.vy);
  if (sp > max) {
    player.vx = (player.vx / sp) * max;
    player.vy = (player.vy / sp) * max;
  }
}

function updateAI(world, player) {
  const ball = world.ball;
  const ballCarrier = carrier(world);
  const myGoal = goalCenter(player.team === 'home' ? 'away' : 'home');
  const defendX = DEFEND_GOAL[player.team];

  if (player.role === 'GK') {
    // Guard the line, track the ball's height, rush out for a close ball.
    const dBall = dist(player.x, player.y, ball.x, ball.y);
    const gx = defendX + (player.team === 'home' ? 14 : -14);
    if (dBall < 130 && ballCarrier && ballCarrier.team !== player.team) {
      moveToward(player, ball.x, ball.y, 1.15);
    } else {
      const ty = clamp(ball.y, GOAL_MOUTH.top + 10, GOAL_MOUTH.bottom - 10);
      moveToward(player, gx, ty, 0.9);
    }
    return;
  }

  if (ballCarrier === player) {
    // Carry: drive at goal, shoot in range, pass when pressed.
    const goal = goalCenter(player.team);
    const dGoal = dist(player.x, player.y, goal.x, goal.y);
    const nearestFoe = world.players
      .filter((o) => o.team !== player.team)
      .reduce((best, o) => Math.min(best, dist(o.x, o.y, player.x, player.y)), Infinity);
    if (dGoal < AI_SHOOT_RANGE && player.shootCd <= 0) {
      const aimY = goal.y + (world.rng.next() - 0.5) * (GOAL_MOUTH.bottom - GOAL_MOUTH.top - 30);
      shootAt(world, player, goal.x, aimY);
      return;
    }
    if (nearestFoe < 46 && player.passCd <= 0) {
      const mate = bestPassTarget(world, player);
      if (mate) { passTo(world, player, mate); return; }
    }
    const laneY = clamp(player.y + (world.rng.next() - 0.5) * 6, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    moveToward(player, goal.x, laneY, 1);
    return;
  }

  if (ballCarrier && ballCarrier.team === player.team) {
    // Support run: hold a lane ahead of the carrier, spread wide.
    const s = slotPos(player.team, player.slot, ball.x);
    const ahead = ball.x + TEAMS[player.team].attackX * 90;
    moveToward(player, clamp(ahead, PITCH.x + 40, PITCH.x + PITCH.w - 40), s.y, 0.85);
    return;
  }

  // Defending or loose ball: the nearest outfielder chases, the rest hold shape.
  const chaser = nearestToBall(world, player.team, world.controlled.team === player.team ? world.controlled : null);
  if (chaser === player) {
    moveToward(player, ball.x, ball.y, 1.05);
    if (ballCarrier) tryTackle(world, player);
  } else {
    const s = slotPos(player.team, player.slot, ball.x);
    moveToward(player, s.x, s.y, 0.8);
  }
}

function updateBall(world) {
  const ball = world.ball;
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= BALL_FRICTION;
  ball.vy *= BALL_FRICTION;
  if (Math.hypot(ball.vx, ball.vy) > BALL_MAX_SPEED) {
    const s = BALL_MAX_SPEED / Math.hypot(ball.vx, ball.vy);
    ball.vx *= s;
    ball.vy *= s;
  }

  // Top and bottom lines: a throw-in to the team that did not touch it last.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.5;
  } else if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.5;
  }

  // Goal lines: a goal inside the mouth, otherwise a corner or a goal kick.
  const inMouth = ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom;
  if (ball.x < PITCH.x - GOAL_DEPTH) {
    if (inMouth) return 'goal-away';
    ball.x = PITCH.x - GOAL_DEPTH;
    ball.vx = Math.abs(ball.vx) * 0.5;
    return 'behind-left';
  }
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) {
    if (inMouth) return 'goal-home';
    ball.x = PITCH.x + PITCH.w + GOAL_DEPTH;
    ball.vx = -Math.abs(ball.vx) * 0.5;
    return 'behind-right';
  }
  if (ball.x < PITCH.x && !inMouth) {
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * 0.5;
  }
  if (ball.x > PITCH.x + PITCH.w && !inMouth) {
    ball.x = PITCH.x + PITCH.w;
    ball.vx = -Math.abs(ball.vx) * 0.5;
  }
  return null;
}

function awardGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  const minute = Math.floor((world.elapsed / MATCH_SECONDS) * 90) + 1;
  const scorer = world.lastShooter && world.lastShooter.team === scoringTeam
    ? world.lastShooter
    : world.players.find((p) => p.team === scoringTeam && p.role === 'FW' && p.num === 9)
      ?? world.players.find((p) => p.team === scoringTeam);
  const text = `${scorer.name} ${minute}'`;
  world.events.push({ minute, team: scoringTeam, scorer: scorer.name, text });
  world.lastScorer = scorer;
  world.goalBanner = `GOAL! ${TEAMS[scoringTeam].short} ${world.score.home} - ${world.score.away}`;
  world.phase = 'goal';
  world.phaseTicks = 0;
  world.log.push(`GOAL ${text} — ${world.score.home}-${world.score.away}`);
}

function deadBallReset(world, kind) {
  // Corner if the defence touched it last, goal kick if the attack did.
  const attackingLeft = kind === 'behind-left';
  const attackingTeam = attackingLeft ? 'away' : 'home'; // team attacking that goal
  const last = world.ball.lastTouch;
  const isCorner = last !== attackingTeam;
  const team = isCorner ? attackingTeam : (attackingTeam === 'home' ? 'away' : 'home');
  if (isCorner) world.stats.corners[team] += 1;
  const cornerX = attackingLeft ? PITCH.x + 12 : PITCH.x + PITCH.w - 12;
  const cornerY = world.ball.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
  const spotX = isCorner ? cornerX : (attackingLeft ? PITCH.x + 90 : PITCH.x + PITCH.w - 90);
  const spotY = isCorner ? cornerY : PITCH.y + PITCH.h / 2;
  const taker = nearestToBall(world, team, null) ?? world.players.find((p) => p.team === team);
  for (const p of world.players) p.hasBall = false;
  taker.x = spotX;
  taker.y = spotY;
  taker.hasBall = true;
  world.ball.x = spotX;
  world.ball.y = spotY;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.lastTouch = team;
}

function stealCheck(world) {
  // A loose ball is picked up by the nearest player inside the pickup radius.
  if (carrier(world)) return;
  const speed = Math.hypot(world.ball.vx, world.ball.vy);
  if (speed > 7) return; // too hot to control
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    const d = dist(p.x, p.y, world.ball.x, world.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (best && bestD < PLAYER_R + BALL_R + 4) {
    best.hasBall = true;
    world.ball.lastTouch = best.team;
    world.ball.vx = 0;
    world.ball.vy = 0;
  }
}

function dribbleBall(world) {
  const ballCarrier = carrier(world);
  if (!ballCarrier) return;
  const dir = TEAMS[ballCarrier.team].attackX;
  const speed = Math.hypot(ballCarrier.vx, ballCarrier.vy);
  const lead = speed > 1 ? 16 : 10;
  const nx = ballCarrier.x + (ballCarrier.vx / (speed || 1)) * lead;
  const ny = ballCarrier.y + (ballCarrier.vy / (speed || 1)) * lead;
  world.ball.x = clamp(nx, PITCH.x, PITCH.x + PITCH.w);
  world.ball.y = clamp(ny, PITCH.y, PITCH.y + PITCH.h);
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.stats.possessionTicks[ballCarrier.team] += 1;
}

export function possessionPct(world) {
  const h = world.stats.possessionTicks.home;
  const a = world.stats.possessionTicks.away;
  const total = h + a || 1;
  return { home: Math.round((h / total) * 100), away: Math.round((a / total) * 100) };
}

export function updateWorld(world, input) {
  // UI keys work in every phase.
  if (input.consumeRestart()) {
    const fresh = createWorld((Math.random() * 1e9) | 0);
    Object.assign(world, fresh);
    return;
  }
  if (input.consumePause()) world.paused = !world.paused;
  if (input.consumeTactics()) world.paused = !world.paused;
  if (input.consumeSwitch()) {
    const mates = world.players.filter((p) => p.team === 'home' && p.role !== 'GK');
    mates.sort((a, b) => dist(a.x, a.y, world.ball.x, world.ball.y) - dist(b.x, b.y, world.ball.x, world.ball.y));
    world.controlled = mates[0] ?? world.controlled;
  }
  if (world.paused) return;
  if (input.consumeClick()) {
    // Clicking a panel button is handled by the renderer overlay; on the
    // pitch a click queues the buffered pass/shoot from input.js already.
  }

  for (const p of world.players) {
    if (p.tackleCd > 0) p.tackleCd -= 1;
    if (p.shootCd > 0) p.shootCd -= 1;
    if (p.passCd > 0) p.passCd -= 1;
    // Live distance covered (km) and top speed (km/h) per team, from
    // real movement: ~4.6 px/tick at full sprint reads as ~32 km/h.
    const speed = Math.hypot(p.vx, p.vy);
    world.stats.distance[p.team] += speed * 0.00004;
    world.stats.topSpeed[p.team] = Math.max(world.stats.topSpeed[p.team], speed * 7);
    if (p.hasBall) p.stamina = Math.max(40, p.stamina - 0.02);
    else p.stamina = Math.min(100, p.stamina + 0.01);
  }

  if (world.phase === 'kickoff') {
    world.phaseTicks += 1;
    if (world.phaseTicks >= KICKOFF_TICKS) {
      world.phase = 'play';
      world.phaseTicks = 0;
    }
    return;
  }
  if (world.phase === 'goal') {
    world.phaseTicks += 1;
    if (world.phaseTicks >= GOAL_BANNER_TICKS) {
      const conceding = world.lastScorer.team === 'home' ? 'away' : 'home';
      resetKickoff(world, conceding);
    }
    return;
  }
  if (world.phase === 'fulltime') return;

  // --- play phase ---
  world.elapsed += TICK / 1000;
  if (world.elapsed >= MATCH_SECONDS) {
    world.phase = 'fulltime';
    world.phaseTicks = 0;
    world.log.push(`FULL TIME ${world.score.home}-${world.score.away}`);
    return;
  }

  // Controlled player movement + buffered actions.
  const me = world.controlled;
  const held = input.held;
  let mx = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  let my = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
  if (mx !== 0 || my !== 0) {
    const d = Math.hypot(mx, my);
    const sprint = held.has('sprint') ? 1.25 : 1;
    me.vx += (mx / d) * PLAYER_ACCEL * 1.9 * sprint;
    me.vy += (my / d) * PLAYER_ACCEL * 1.9 * sprint;
    const max = PLAYER_MAX_SPEED * sprint * (0.75 + me.stamina / 400);
    const sp = Math.hypot(me.vx, me.vy);
    if (sp > max) { me.vx = (me.vx / sp) * max; me.vy = (me.vy / sp) * max; }
    if (held.has('sprint')) me.stamina = Math.max(40, me.stamina - 0.06);
  }
  const action = input.takeAction();
  if (action && me.hasBall) {
    const goal = goalCenter('home');
    if (action === 'shoot') {
      const aimY = input.mouse.y > 0 && input.mouse.y < 720
        ? clamp(input.mouse.y, GOAL_MOUTH.top + 8, GOAL_MOUTH.bottom - 8)
        : goal.y;
      shootAt(world, me, goal.x, aimY);
    } else if (action === 'pass') {
      const mate = bestPassTarget(world, me);
      if (mate) passTo(world, me, mate);
    }
  } else if (action === 'tackle') {
    tryTackle(world, me);
  }

  // Everyone else thinks.
  for (const p of world.players) {
    if (p === me) continue;
    updateAI(world, p);
  }

  // Integrate movement and keep everyone on the pitch (keepers may step
  // a little behind their line inside the goal mouth).
  for (const p of world.players) {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= PLAYER_FRICTION;
    p.vy *= PLAYER_FRICTION;
    const margin = p.role === 'GK' ? GOAL_DEPTH : 0;
    p.x = clamp(p.x, PITCH.x - margin, PITCH.x + PITCH.w + margin);
    p.y = clamp(p.y, PITCH.y + 6, PITCH.y + PITCH.h - 6);
  }

  dribbleBall(world);
  const line = updateBall(world);
  if (line === 'goal-home') awardGoal(world, 'home');
  else if (line === 'goal-away') awardGoal(world, 'away');
  else if (line === 'behind-left' || line === 'behind-right') deadBallReset(world, line);
  stealCheck(world);
}

export { displayClock };
