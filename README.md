# When the Mountain Calls

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/gorippe-jpg/mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/gorippe-jpg/mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for the desktop browser. Each seed builds a mountain pass of nine connected
regions and gives you one quest: recover the Sunstone relic, break the curse of the frozen bells, or drive
out the Gloam Stag. Climb east through the pass, find the gear that opens its dangers, read the one true
rune-stone clue (traveller's scrawls lie), do the quest at the right one of three summit sites, then get
back down to the trailhead. The mountain changes behind you: bridges snap, avalanches bury the trail,
fresh snow falls and frost wights walk the path. Die and the run ends with its outcome.

## How fights work

Every dangerous attack is shown a turn before it lands, so ordinary encounters are choices:

- **Wolves** run in pairs and bite when adjacent. Shove one (Shift+direction) over a cliff drop `:` and it is
  gone; shove it into rock and it is stunned for 2 turns.
- **Goblin slingers** aim first: the stone's path is marked `*`. Step off the line, or carry the hide shield.
- **Rockbacks** are too heavy to shove; when adjacent they rear up and mark every tile around them `!`.
  Step away, or take the hit to land two more blows.

## Gear gates the pass

| Gear | Opens |
| --- | --- |
| Lantern | sight 8 in the Hollow Cave (else 2) |
| Fur Cloak | no cold damage in regions 6-9 |
| Ice Axe | cuts the Icefall's ice wall, +1 damage |
| Climbing Rope | crosses the chasm once the bridge has fallen (on the way back) |
| Hide Shield | blocks sling stones |

## Keys

Arrows / numpad / `hjklyubn` move and attack, Shift+direction shoves, `.` waits, `E` eats a herb,
bump a `Π` site to act on it. After a run: Enter for a new seed, `R` to retry the seed. `?seed=123` picks a seed.

## Run it

```sh
node serve.ts            # then open http://localhost:8080
node test/selfcheck.mjs  # every seed is climbable and descendable; scenes stage
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of `?shot=fight|summit|return|end&seed=7`, taken by `shoot.sh` with headless Chrome.

## Source

`game/src/`: `rng.js` seeded randomness, `data.js` tables, `region.js` region generation and the
return-trip changes, `fov.js` line of sight, `ai.js` monster turns, `game.js` the rules, `render.js`
drawing, `input.js` keys, `shots.js` screenshot scenes, `main.js` start-up.

Credits: game, ASCII map and code are original work. No itch.io art pack is used.

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
