# Harbor Kick — a 2D soccer game for make.fun

[![bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/exc-ana/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/exc-ana/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Harbor Kick** is an original 2D soccer game: the Harbor Reds (you, red) take on
the Dockside Blues (blue), 5 a side including the goalkeeper, in a 2:00 match
played on a marked harbor-side pitch in front of a reacting crowd.

Entry for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## How to play

Open `game/index.html` in desktop Chrome — no build step, no network requests,
everything is static files under `game/`.

- **Move:** WASD or arrow keys. **Sprint:** hold Shift (drains stamina).
- **Pass:** Space or K, or click the pitch to pass toward the cursor.
- **Shoot:** J or L, or Shift+click to shoot at the cursor.
- **Restart:** R after full time (or click the result screen).

You drive the outfield Red nearest the ball; control switches automatically to
whoever has the ball, so you shape the move instead of chasing it.

## What makes it a soccer game

- **Complete match:** marked pitch (boxes, spots, corner arcs, centre circle),
  two goals with nets, two teams, ball, scoreboard, 2:00 clock, kickoff, goals,
  full-time result screen with the scorers, and restart.
- **Depth:** passing to the open team-mate, pressing and tackling, shooting,
  per-player stamina — sprint everywhere and your team fades late on.
  Team-mates hold their shape and make runs; opponents press, pass and shoot;
  goalkeepers track the ball and dive at fast shots.
- **Feel:** a pass that travels (and can be trapped), a shot that rises over
  defenders, a deflection off a diving keeper or a blocking defender, and a
  crowd that erupts — confetti, bouncing stands and a synthesized roar — when
  the ball crosses the line.
- **Original:** Harbor Kick's teams, names, art and sounds are all its own;
  every sound is synthesized with WebAudio, no audio files.

## Layout

```
game/
  index.html            page shell
  style.css             page chrome around the canvas
  src/
    config.js           every tunable number (pitch, speeds, stamina)
    pitch.js            pitch geometry: lines, boxes, goals
    players.js          players, stamina, movement, formations
    ball.js             ball physics, flight, passes, deflections
    ai.js               team-mates, opponents, goalkeepers, tackling
    input.js            keyboard + mouse
    audio.js            synthesized WebAudio: kicks, whistle, crowd roar
    match.js            phases, clock, score, goals, full time
    render.js           pitch, crowd, players, ball, scoreboard, banners
    shots.js            ?shot= staging for the screenshots
    main.js             game loop and wiring
screenshots/            1-kickoff, 2-action, 3-goal, 4-fulltime (1280x720)
vendor/makefun-game.ts   make.fun dossier library (kit copy, unchanged)
main.ts                  hand-in program (Node 22, stdlib only)
```

Screenshot states are real states of the real game:
`game/index.html?shot=kickoff|action|goal|fulltime` (add `?auto=1` for a
demo where the AI plays both sides, `?speed=N` to run the clock faster).

## License

MIT — see [LICENSE](LICENSE).
