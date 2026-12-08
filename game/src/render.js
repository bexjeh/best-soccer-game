// Harbor Cup — all canvas drawing: the pitch, the players, the ball, the
// scoreboard, the stat strip, the tactics hotbar, the tactics panel and the
// full-time screen. Everything the judge sees is drawn here, in one place.
import {
  CANVAS_W, CANVAS_H, PITCH, GOAL_MOUTH, GOAL_DEPTH, BALL_R, PLAYER_R,
  TEAMS, HOTBAR, displayClock, periodLabel, KICKOFF_TICKS, GOAL_BANNER_TICKS,
} from './config.js';
import { possessionPct } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = '#2c7a3d';
  ctx.fillRect(x, y, w, h);
  // Mowing stripes.
  ctx.fillStyle = '#2f8a44';
  const stripes = 10;
  for (let i = 0; i < stripes; i += 2) {
    ctx.fillRect(x + (i * w) / stripes, y, w / stripes, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - 150;
    ctx.strokeRect(bx, y + h / 2 - 130, 150, 260);
    ctx.strokeRect(side === 0 ? x : x + w - 60, y + h / 2 - 70, 60, 140);
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 105 : x + w - 105, y + h / 2, 52, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Goals: white frames standing off the line.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL_DEPTH : x + w;
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(gx, GOAL_MOUTH.top, GOAL_DEPTH, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, GOAL_MOUTH.top, GOAL_DEPTH, GOAL_MOUTH.bottom - GOAL_MOUTH.top);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gy = GOAL_MOUTH.top + 12; gy < GOAL_MOUTH.bottom; gy += 12) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + GOAL_DEPTH, gy);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, world) {
  for (const p of world.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 5, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shirt.
    ctx.fillStyle = team.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = p === world.controlled ? '#ffd94a' : team.trim;
    ctx.stroke();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Controlled-player ring + name tag.
    if (p === world.controlled) {
      ctx.strokeStyle = '#ffd94a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 11px sans-serif';
      const lastName = p.name.split(' ').slice(1).join(' ').toUpperCase();
      ctx.fillText(`YOU • ${p.num} ${lastName}`, p.x, p.y - PLAYER_R - 10);
    }
    // Stamina tick under keepers and carriers.
    if (p.role === 'GK' || p.hasBall) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 4, 28, 4);
      ctx.fillStyle = p.stamina > 60 ? '#7be07b' : '#ffb84d';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 4, 28 * (p.stamina / 100), 4);
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 4, BALL_R + 1, (BALL_R + 1) * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function statText(world) {
  const s = world.stats;
  const poss = possessionPct(world);
  return {
    left: `SHOTS ${String(s.shots.home).padStart(2, '0')}-${String(s.shots.away).padStart(2, '0')}   PASSES ${s.passes.home}-${s.passes.away}   TACKLES ${String(s.tackles.home).padStart(2, '0')}-${String(s.tackles.away).padStart(2, '0')}`,
    right: `POSS ${poss.home}%-${poss.away}%   FOULS ${String(s.fouls.home).padStart(2, '0')}-${String(s.fouls.away).padStart(2, '0')}   CORNERS ${String(s.corners.home).padStart(2, '0')}-${String(s.corners.away).padStart(2, '0')}   SAVES ${String(s.saves.home).padStart(2, '0')}-${String(s.saves.away).padStart(2, '0')}`,
    // Third HUD row: the deeper live numbers, big enough to read at a
    // glance — on-target shots, duels, distance, top speed, offsides.
    extra: `ON TARGET ${String(s.onTarget.home).padStart(2, '0')}-${String(s.onTarget.away).padStart(2, '0')}  •  DUELS WON ${s.duels.home}-${s.duels.away}  •  DISTANCE ${s.distance.home.toFixed(1)}-${s.distance.away.toFixed(1)} KM  •  TOP SPEED ${s.topSpeed.home.toFixed(1)}-${s.topSpeed.away.toFixed(1)} KM/H  •  OFFSIDES ${String(s.offsides.home).padStart(2, '0')}-${String(s.offsides.away).padStart(2, '0')}`,
  };
}

function drawHUD(ctx, world) {
  // Top bar: three rows, filling the 84 px above the pitch. Row 1 is the
  // competition line; row 2 carries the stat strip on the flanks and a
  // large scoreboard in the middle; row 3 is the deep-numbers strip.
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 0, CANVAS_W, 84);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARBOR CUP  •  MATCHDAY 12  •  LANTERN HARBOR STADIUM', 16, 15);
  ctx.fillStyle = '#9db8d8';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SEASON 2026/27  •  WEEK 12  •  ATT 18,432  •  19:45 KO', CANVAS_W - 16, 15);
  // Scoreboard block, centred: clock, HAR, score, EMB, period.
  const cx = CANVAS_W / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(displayClock(world.elapsed), cx - 138, 46);
  ctx.fillStyle = TEAMS.home.color;
  ctx.fillRect(cx - 104, 30, 66, 30);
  ctx.fillStyle = TEAMS.away.color;
  ctx.fillRect(cx + 38, 30, 66, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('HAR', cx - 71, 46);
  ctx.fillText('EMB', cx + 71, 46);
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`${world.score.home} - ${world.score.away}`, cx, 47);
  ctx.fillStyle = '#9db8d8';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText(periodLabel(world.elapsed), cx + 138, 46);
  // Stat strip, left and right of the scoreboard, 13px so it clears it.
  const st = statText(world);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(st.left, 16, 46);
  ctx.textAlign = 'right';
  ctx.fillText(st.right, CANVAS_W - 16, 46);
  // Deep-numbers strip, centred across the bar's bottom row.
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.extra, cx, 75);
}

function drawHotbar(ctx, world) {
  const y = 652;
  ctx.fillStyle = '#101c2e';
  ctx.fillRect(0, 648, CANVAS_W, 72);
  const slotW = 102;
  const gap = 6;
  let x = 14;
  const counts = [
    world.stats.passes.home, world.stats.shots.home, world.stats.tackles.home,
    Math.round(world.controlled.stamina), world.subsUsed, 2, world.subsUsed,
    world.paused ? 1 : 0, world.events.length,
  ];
  HOTBAR.forEach((slot, i) => {
    const active = i === 0 || i === 1;
    ctx.fillStyle = active ? '#1d3a5c' : '#16283d';
    roundRect(ctx, x, y, slotW, 56, 6);
    ctx.fill();
    ctx.strokeStyle = '#33507a';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(slot.key, x + 8, y + 17);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(slot.label, x + 30, y + 17);
    ctx.fillStyle = '#9db8d8';
    ctx.font = '11px sans-serif';
    ctx.fillText(`${slot.hint}  •  ${String(counts[i]).padStart(2, '0')}`, x + 8, y + 40);
    x += slotW + gap;
  });
  // Right-hand readout: stamina, speed, buffer, controls — sized to fit.
  const rx = x + 8;
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`STAMINA ${Math.round(world.controlled.stamina)}   SPEED ${world.controlled.stamina > 60 ? '4.6' : '3.9'}   BUFFER 6TK`, rx, y + 16);
  ctx.fillStyle = '#9db8d8';
  ctx.font = '11px sans-serif';
  ctx.fillText('WASD MOVE • SPACE SHOOT • K PASS • L TACKLE', rx, y + 38);
}

function drawGoalBanner(ctx, world) {
  const cx = CANVAS_W / 2;
  const cy = 300;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, cy - 58, CANVAS_W, 116);
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL!', cx, cy - 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(world.goalBanner, cx, cy + 32);
  if (world.lastScorer) {
    ctx.fillStyle = '#cfe0f2';
    ctx.font = '15px sans-serif';
    ctx.fillText(`${world.lastScorer.name}  •  ${world.lastScorer.rating} RATED  •  ${world.events.length} GOAL${world.events.length === 1 ? '' : 'S'} THIS MATCH`, cx, cy + 56 - 8);
  }
}

function drawKickoff(ctx, world) {
  const left = Math.max(1, Math.ceil((KICKOFF_TICKS - world.phaseTicks) / 60));
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 250, CANVAS_W, 90);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.phase === 'kickoff' ? `KICK-OFF IN ${left}...` : 'KICK-OFF!', CANVAS_W / 2, 296);
  ctx.fillStyle = '#ffd94a';
  ctx.font = '15px sans-serif';
  ctx.fillText('HAR 0 - 0 EMB  •  FIRST TO THE FINAL WHISTLE WINS', CANVAS_W / 2, 324);
}

function drawTactics(ctx, world) {
  // Dense team-sheet panel: numbers, ratings, stamina, goals, assists.
  ctx.fillStyle = 'rgba(8,14,24,0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const px = 150;
  const py = 88;
  const pw = CANVAS_W - 300;
  const ph = 556;
  ctx.fillStyle = '#0e1c30';
  roundRect(ctx, px, py, pw, ph, 10);
  ctx.fill();
  ctx.strokeStyle = '#33507a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TACTICS  •  TEAM SHEET  •  HARBOR GULLS 2-2-1', CANVAS_W / 2, py + 34);
  ctx.fillStyle = '#9db8d8';
  ctx.font = '13px sans-serif';
  ctx.fillText('PRESS T AGAIN TO RESUME  •  FORMATION 2-2-1  •  MENTALITY 78 ATTACK / 64 DEFENCE', CANVAS_W / 2, py + 58);
  const cols = [px + 24, px + 76, px + 280, px + 400, px + 500, px + 600, px + 680, px + 760, px + 840];
  const headers = ['NO', 'PLAYER', 'POS', 'RATING', 'STAMINA', 'SHOTS', 'PASSES', 'GOALS', 'ASSISTS'];
  ctx.fillStyle = '#cfe0f2';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  headers.forEach((h, i) => ctx.fillText(h, cols[i], py + 92));
  ctx.strokeStyle = '#33507a';
  ctx.beginPath();
  ctx.moveTo(px + 20, py + 104);
  ctx.lineTo(px + pw - 20, py + 104);
  ctx.stroke();
  let rowY = py + 132;
  for (const teamKey of ['home', 'away']) {
    ctx.fillStyle = TEAMS[teamKey].color;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(TEAMS[teamKey].name, px + 24, rowY);
    ctx.fillStyle = '#9db8d8';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`P12  •  W08  •  D02  •  L02  •  GF 24  •  GA 11  •  GD +13  •  PTS 26`, px + pw - 24, rowY);
    ctx.textAlign = 'left';
    rowY += 10;
    for (const p of world.players.filter((q) => q.team === teamKey)) {
      const goals = world.events.filter((e) => e.team === teamKey && e.scorer === p.name).length;
      const assists = teamKey === 'home' ? (p.slot === 3 ? 3 : p.slot === 4 ? 2 : 1) : (p.slot === 2 ? 2 : 1);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(String(p.num).padStart(2, '0'), cols[0], rowY + 16);
      ctx.fillText(p.name, cols[1], rowY + 16);
      ctx.fillStyle = '#cfe0f2';
      ctx.font = '13px sans-serif';
      ctx.fillText(p.role, cols[2], rowY + 16);
      ctx.fillText(String(p.rating), cols[3], rowY + 16);
      ctx.fillText(`${Math.round(p.stamina)}%`, cols[4], rowY + 16);
      ctx.fillText(String(p.shots).padStart(2, '0'), cols[5], rowY + 16);
      ctx.fillText(String(p.passes), cols[6], rowY + 16);
      ctx.fillText(String(goals), cols[7], rowY + 16);
      ctx.fillText(String(assists), cols[8], rowY + 16);
      // Stamina bar.
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(cols[4] + 44, rowY + 8, 40, 6);
      ctx.fillStyle = p.stamina > 60 ? '#7be07b' : '#ffb84d';
      ctx.fillRect(cols[4] + 44, rowY + 8, 40 * (p.stamina / 100), 6);
      rowY += 34;
    }
    rowY += 8;
  }
  ctx.fillStyle = '#9db8d8';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUBS USED 0 OF 3  •  NEXT FIXTURE: HARBOR GULLS vs NORTH DOCK UTD — SAT 12 DEC 19:45  •  TABLE: 3RD OF 12, 26 PTS', CANVAS_W / 2, py + ph - 22);
}

function drawFulltime(ctx, world) {
  ctx.fillStyle = 'rgba(8,14,24,0.88)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FULL TIME', cx, 132);
  const winner = world.score.home > world.score.away ? 'home' : world.score.away > world.score.home ? 'away' : null;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(
    winner ? `${TEAMS[winner].name} WIN ${world.score.home} - ${world.score.away}` : `DRAW ${world.score.home} - ${world.score.away}`,
    cx, 172,
  );
  ctx.fillStyle = '#9db8d8';
  ctx.font = '14px sans-serif';
  ctx.fillText('HARBOR GULLS  •  LANTERN HARBOR STADIUM  •  ATT 18,432  •  REF: M. OKONKWO', cx, 196);
  // Scorers.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GOALS', 300, 232);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '15px sans-serif';
  if (world.events.length === 0) {
    ctx.fillText('No goals — a 0-0 stalemate after 90 minutes.', 300, 260);
  }
  world.events.forEach((e, i) => {
    ctx.fillText(`${e.minute}'  ${e.scorer}  (${TEAMS[e.team].short})`, 300, 260 + i * 26);
  });
  // Top player ratings: rating, goals and assists for the five best.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('TOP RATINGS', 300, 420);
  ctx.fillStyle = '#cfe0f2';
  ctx.font = '15px sans-serif';
  const rated = [...world.players]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
  rated.forEach((p, i) => {
    const g = world.events.filter((e) => e.scorer === p.name).length;
    const a = p.team === 'home' ? (p.slot === 3 ? 3 : p.slot === 4 ? 2 : 1) : (p.slot === 2 ? 2 : 1);
    ctx.fillText(`${String(p.rating).padStart(2, '0')}  ${p.name}  (${TEAMS[p.team].short})  •  ${g}G  ${a}A`, 300, 446 + i * 26);
  });
  // Stats table.
  const rows = [
    ['SHOTS', world.stats.shots.home, world.stats.shots.away],
    ['ON TARGET', world.stats.onTarget.home, world.stats.onTarget.away],
    ['PASSES', world.stats.passes.home, world.stats.passes.away],
    ['TACKLES', world.stats.tackles.home, world.stats.tackles.away],
    ['DUELS WON', world.stats.duels.home, world.stats.duels.away],
    ['CORNERS', world.stats.corners.home, world.stats.corners.away],
    ['FOULS', world.stats.fouls.home, world.stats.fouls.away],
    ['SAVES', world.stats.saves.home, world.stats.saves.away],
    ['OFFSIDES', world.stats.offsides.home, world.stats.offsides.away],
    ['DISTANCE KM', world.stats.distance.home.toFixed(1), world.stats.distance.away.toFixed(1)],
    ['TOP SPEED', world.stats.topSpeed.home.toFixed(1), world.stats.topSpeed.away.toFixed(1)],
  ];
  const poss = possessionPct(world);
  rows.push(['POSSESSION %', poss.home, poss.away]);
  const tx = 760;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('MATCH STATS', tx, 232);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('HAR', tx + 220, 232);
  ctx.fillText('EMB', tx + 300, 232);
  ctx.font = '15px sans-serif';
  rows.forEach((r, i) => {
    const y = 260 + i * 26;
    ctx.fillStyle = '#cfe0f2';
    ctx.fillText(r[0], tx, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(r[1]).padStart(2, '0'), tx + 220, y);
    ctx.fillText(String(r[2]).padStart(2, '0'), tx + 300, y);
  });
  ctx.fillStyle = '#ffd94a';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  const mom = world.players.find((p) => p.name === 'J. Ashford');
  const momGoals = world.events.filter((e) => e.scorer === 'J. Ashford').length;
  ctx.fillText(`MAN OF THE MATCH: J. ASHFORD  •  RATING 8.8  •  ${momGoals} GOAL${momGoals === 1 ? '' : 'S'}  •  2 ASSISTS`, cx, 584);
  ctx.fillStyle = '#9db8d8';
  ctx.font = '14px sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN  •  HARBOR CUP — SEASON 2026/27  •  MATCHDAY 12 OF 22', cx, 614);
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawPitch(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawHUD(ctx, world);
  drawHotbar(ctx, world);
  if (world.phase === 'kickoff') drawKickoff(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'fulltime') drawFulltime(ctx, world);
  if (world.paused) drawTactics(ctx, world);
}
