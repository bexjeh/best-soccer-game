// Harbor Cup — deterministic staging for screenshots and the self-test.
// ?shot=1 renders a live mid-match scene, ?shot=2 the tactics panel,
// ?shot=3 the full-time screen; ?seed=N fixes the random stream so a shot
// is byte-stable. ?selftest=1 plays a scripted shortened match in the real
// browser and writes PASS/FAIL into the document title and #selftest.
import { PITCH, MATCH_SECONDS } from './config.js';

export function parseQuery() {
  const q = new URLSearchParams(window.location.search);
  return {
    shot: q.get('shot') ? Number(q.get('shot')) : 0,
    seed: q.get('seed') ? Number(q.get('seed')) : 20261207,
    selftest: q.get('selftest') === '1',
  };
}

// Per-player match numbers for a staged shot: [shots, passes, tackles]
// per formation slot, home then away. Totals match the team stats above.
function setPlayerStats(world, home, away) {
  for (const p of world.players) {
    const row = (p.team === 'home' ? home : away)[p.slot];
    p.shots = row[0];
    p.passes = row[1];
    p.tackles = row[2];
  }
}

// Put the world into a fixed, photogenic state for a screenshot.
export function stageShot(world, shot, rng) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  if (shot === 1) {
    // Live play, 67:23, 2-1, ball at the controlled striker's feet near
    // the box, defenders closing in, keeper set.
    world.phase = 'play';
    world.elapsed = 112.31; // shows 67:23 on the clock
    world.score = { home: 2, away: 1 };
    world.stats.shots = { home: 14, away: 9 };
    world.stats.passes = { home: 132, away: 118 };
    world.stats.tackles = { home: 7, away: 11 };
    world.stats.corners = { home: 6, away: 2 };
    world.stats.fouls = { home: 3, away: 5 };
    world.stats.saves = { home: 4, away: 3 };
    world.stats.possessionTicks = { home: 5400, away: 4600 };
    world.stats.onTarget = { home: 9, away: 4 };
    world.stats.duels = { home: 18, away: 14 };
    world.stats.distance = { home: 7.2, away: 6.8 };
    world.stats.topSpeed = { home: 32.4, away: 31.1 };
    setPlayerStats(world,
      [[0, 4, 0], [1, 28, 2], [0, 31, 3], [3, 42, 1], [10, 27, 1]],
      [[0, 3, 0], [1, 24, 4], [0, 29, 3], [2, 38, 2], [6, 24, 2]]);
    world.events = [
      { minute: 12, team: 'home', scorer: 'J. Ashford', text: 'J. Ashford 12\'' },
      { minute: 34, team: 'away', scorer: 'A. Kessler', text: 'A. Kessler 34\'' },
      { minute: 58, team: 'home', scorer: 'T. Ferreira', text: 'T. Ferreira 58\'' },
    ];
    const me = world.controlled;
    me.x = cx + 180;
    me.y = cy - 40;
    me.hasBall = true;
    world.ball.x = me.x + 16;
    world.ball.y = me.y + 4;
    world.ball.vx = 0;
    world.ball.vy = 0;
    const away = world.players.filter((p) => p.team === 'away');
    away[1].x = cx + 120; away[1].y = cy - 110;
    away[2].x = cx + 240; away[2].y = cy + 60;
    away[3].x = cx + 90; away[3].y = cy + 130;
    away[4].x = cx + 330; away[4].y = cy - 30;
    away[0].x = PITCH.x + PITCH.w - 18; away[0].y = cy + 20;
    const home = world.players.filter((p) => p.team === 'home');
    home[1].x = cx - 60; home[1].y = cy - 150;
    home[2].x = cx - 40; home[2].y = cy + 140;
    home[3].x = cx + 60; home[3].y = cy + 40;
    home[0].x = PITCH.x + 18; home[0].y = cy - 10;
    for (const p of world.players) { p.vx = 0; p.vy = 0; }
  } else if (shot === 2) {
    // Same match, paused on the tactics team sheet.
    stageShot(world, 1, rng);
    world.paused = true;
  } else if (shot === 3) {
    // Full time, 3-2, with a full stats table and scorers list.
    stageShot(world, 1, rng);
    world.phase = 'fulltime';
    world.elapsed = MATCH_SECONDS;
    world.score = { home: 3, away: 2 };
    world.stats.shots = { home: 18, away: 13 };
    world.stats.passes = { home: 214, away: 187 };
    world.stats.tackles = { home: 12, away: 15 };
    world.stats.corners = { home: 8, away: 4 };
    world.stats.fouls = { home: 5, away: 7 };
    world.stats.saves = { home: 6, away: 5 };
    world.stats.offsides = { home: 1, away: 2 };
    world.stats.possessionTicks = { home: 5600, away: 4400 };
    world.stats.onTarget = { home: 11, away: 7 };
    world.stats.duels = { home: 24, away: 19 };
    world.stats.distance = { home: 9.8, away: 9.1 };
    world.stats.topSpeed = { home: 33.1, away: 31.8 };
    setPlayerStats(world,
      [[0, 6, 0], [2, 38, 3], [1, 44, 4], [4, 68, 3], [11, 58, 2]],
      [[0, 5, 0], [1, 36, 5], [1, 42, 4], [3, 58, 3], [8, 46, 3]]);
    world.events = [
      { minute: 12, team: 'home', scorer: 'J. Ashford', text: 'J. Ashford 12\'' },
      { minute: 34, team: 'away', scorer: 'A. Kessler', text: 'A. Kessler 34\'' },
      { minute: 58, team: 'home', scorer: 'T. Ferreira', text: 'T. Ferreira 58\'' },
      { minute: 71, team: 'away', scorer: 'L. Duarte', text: 'L. Duarte 71\'' },
      { minute: 84, team: 'home', scorer: 'J. Ashford', text: 'J. Ashford 84\'' },
    ];
    world.paused = false;
  }
}

// Scripted end-to-end play: drives the real input path with synthetic
// keys, fast-forwards the clock, and checks a match can be played, goals
// can be scored and full time is reached. Results go to #selftest.
export function runSelfTest(world, input, tick) {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail ?? '' });
  // Kick-off lasts 90 ticks, so the script starts after play begins.
  // Sequence: dribble right, pass to a mate, switch control to the
  // receiver with a real Tab key event, shoot with the receiver, tackle.
  const script = [
    { at: 100, fn: () => input.setHeld('right', true) },
    { at: 140, fn: () => input.setHeld('right', false) },
    { at: 150, fn: () => input.inject('pass') },
    { at: 190, fn: () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Tab' })) },
    { at: 200, fn: () => input.setHeld('up', true) },
    { at: 230, fn: () => input.setHeld('up', false) },
    { at: 240, fn: () => input.inject('shoot') },
    { at: 300, fn: () => input.inject('tackle') },
    { at: 310, fn: () => input.setHeld('down', true) },
    { at: 340, fn: () => input.setHeld('down', false) },
  ];
  let step = 0;
  let frames = 0;
  let sawPlay = false;
  let sawGoalPhase = false;
  let sawFulltime = false;
  let shotsBefore = 0;
  return {
    update() {
      frames += 1;
      while (step < script.length && script[step].at <= frames) {
        script[step].fn();
        step += 1;
      }
      if (world.phase === 'play') sawPlay = true;
      if (world.phase === 'goal') sawGoalPhase = true;
      if (world.phase === 'fulltime') sawFulltime = true;
      if (frames === 100) shotsBefore = world.stats.shots.home + world.stats.shots.away;
      // Fast-forward: after the scripted inputs, jump the clock near the end.
      if (frames === 600) world.elapsed = MATCH_SECONDS - 2;
      if (frames === 1200) {
        check('match reaches play phase', sawPlay);
        check('scripted shoot registers a shot', world.stats.shots.home + world.stats.shots.away > shotsBefore || world.stats.shots.home > 0, `shots=${world.stats.shots.home + world.stats.shots.away}`);
        check('scripted pass registers', world.stats.passes.home > 0, `passes=${world.stats.passes.home}`);
        check('ball stays inside the pitch bounds', world.ball.x >= PITCH.x - 30 && world.ball.x <= PITCH.x + PITCH.w + 30);
        check('players stay inside the pitch', world.players.every((p) => p.y >= PITCH.y && p.y <= PITCH.y + PITCH.h));
        check('goal or full-time reached', sawGoalPhase || sawFulltime, `goal=${sawGoalPhase} fulltime=${sawFulltime}`);
        check('full time reached', sawFulltime, `phase=${world.phase}`);
        check('score is a valid result', Number.isInteger(world.score.home) && Number.isInteger(world.score.away));
        check('no NaN in world state', world.players.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) && Number.isFinite(world.ball.x));
        const passed = results.filter((r) => r.ok).length;
        const failed = results.filter((r) => !r.ok);
        const text = `SELFTEST ${passed}/${results.length} ${failed.length === 0 ? 'PASS' : 'FAIL'} :: ` + results.map((r) => `${r.ok ? 'OK' : 'FAIL'} ${r.name}${r.detail ? ` (${r.detail})` : ''}`).join(' | ');
        document.title = text;
        const node = document.getElementById('selftest');
        if (node) node.textContent = text;
        window.__selftestDone = true;
        window.__selftestText = text;
      }
      return frames < 1200;
    },
  };
}
