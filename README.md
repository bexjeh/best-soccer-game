[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bexjeh/best-soccer-game/rank.svg)](https://make.fun/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bexjeh/best-soccer-game/reward.svg)](https://make.fun/best-soccer-game-20261207-1600)

# Harbor Cup — 5-a-side Arcade Soccer

A complete, original arcade soccer game for the
[make.fun bounty "Make the best soccer game"](https://make.fun/best-soccer-game-20261207-1600):
Harbor Gulls vs Ember Foxes, five-a-side, played with keyboard and mouse in a
desktop browser from static files — no network, no build step.

## Play

Serve `game/` with any static server, or run `node serve.ts` and open
http://localhost:8080. Move with WASD or arrow keys, SPACE to shoot, K to pass,
L to tackle, SHIFT to sprint, TAB to switch player, T for tactics, P to pause,
R to restart. Click the pitch to pass toward the cursor; click the attacking
third to shoot.

A full match runs 150 seconds of play against a 90:00 clock, with a scoreboard,
match stats, corners, goal kicks, and a full-time result screen. The striker
you control (J. Ashford, #9) has AI teammates and opponents, a keeper who
guards his line, and a 6-tick input buffer so actions fired a frame early
still land.

## Layout

- `game/index.html` — the page; `game/src/` — the game, plain ES modules
  (`config`, `random`, `input`, `world`, `render`, `shots`, `main`)
- `screenshots/` — three real renders of the game's own code: live play, the
  tactics team sheet, and full time
- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny static server for local play-testing

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
