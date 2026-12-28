# Box Cricket | Night Chase

**Product requirements · Version 1.0 · Current frontend**

This document replaces the Railly train-booking PRD. The product is a single-player timing game at the root of the Next.js site. The game runs in the browser with locally bundled artwork, fonts and sound effects.

## Player goal

Score **24 runs in at most 12 legal deliveries** before losing three wickets. A player should be able to understand the chase from the opening screen, play with one hand or a keyboard, and replay immediately to improve their personal best.

## Match flow

1. **Ready.** Show the night stadium, batter, bowler, target, 0/0 score, 0.0 overs, three wickets left, best score and timing meter. Wait for the player to start.
2. **Delivery.** Give the bowler an 840 ms run-up. Ignore swings before release. Vary the ball speed across a fixed sequence of 12 deliveries. Move the timing marker from early through perfect to late.
3. **Shot.** Accept one swing per delivery. Show the ball trajectory, runs or dismissal and a short timing message. Update the chase immediately. An untouched delivery costs a wicket.
4. **Next ball.** Show the outcome for about 1.48 seconds, then bowl automatically. After the sixth ball, start a fresh six-slot over display. Preserve the cumulative score and wickets.
5. **Finish.** End the chase as soon as the target is reached, three wickets fall or the twelfth ball is resolved. A winning shot on the final ball counts. Show the result, runs, wickets and balls used. Offer replay.

## Scoring

The ideal contact point is 80% of the delivery duration after release. Timing error is the absolute difference between the swing and ideal contact, expressed as a percentage of that duration. Evaluate the rows in order.

| Timing error | Outcome | Score |
| --- | --- | --- |
| Up to 5.2% | Perfect hit | 6 runs |
| Up to 11.2% | Boundary | 4 runs |
| Up to 18% | Two runs | 2 runs |
| Up to 24.5% | Single | 1 run |
| Larger error or no swing | Too early, too late or bowled | 0 runs and 1 wicket |

Every resolved delivery consumes one ball. The over counter uses cricket notation, so 0.5 becomes 1.0 on the next ball. Runs needed never go below zero. The scoreboard records the full value of the winning shot.

## Controls and feedback

| Action | Player interaction | Required behavior |
| --- | --- | --- |
| Start and bat | Space, primary action button, click or tap the field | Start the match or swing once the ball is live. Holding Space must not generate extra shots. |
| Learn | How to play | Explain timing, scoring, wickets and pause. Freeze an active match while the dialog is open. |
| Pause | Pause button, P or Escape during play | Freeze the current delivery. Resume from the same point. Hiding the browser tab also pauses play. |
| Restart | Restart button | Ask for confirmation during a match. Cancel preserves play. Confirm returns to the ready screen. |
| Replay | Play again or Space after the result | Start a new innings with zero runs, no wickets lost and 12 balls remaining. |
| Sound | Speaker button | Toggle generated effects. Score and outcome must remain understandable without audio. |

Use the illustrated enclosed ground, floodlights and sunset skyline as the playing surface. Keep the ball visible against the pitch. Pair timing colours with text labels and show each completed ball as runs or W. Keep the primary control reachable on phones and visible at laptop sizes. Provide keyboard focus indicators and accessible names for icon buttons.

## Scope and data

- **Included** — one batting challenge, fixed target and delivery sequence, animated players and ball, timing feedback, match controls and a local best score.
- **Persistence** — update the best score whenever a new high is reached. Use the browser's local storage key `box-best`. Restart and replay preserve it. If storage is unavailable, the current session still works. Refresh starts a fresh match.
- **Outside this release** — multiplayer, bowling controls, accounts, online leaderboards, payments, backend services, railway APIs and the former booking screens.

## Acceptance and verification

| Scenario | Expected result | Evidence so far |
| --- | --- | --- |
| Swing on each side of ideal contact | Equal timing errors earn equal scores | Automated scoring test passed |
| Leave three deliveries untouched | Innings ends at 0/3 after three balls | Automated and browser checks passed |
| Hit four perfect shots | Win at 24 with eight balls unused | Automated scoring test passed |
| Play 12 singles or 12 doubles | Singles lose at 12 runs. Doubles win on ball 12. | Automated scoring test passed |
| Replay and pause | Reset the innings, then show the paused state | Browser check passed |
| Complete a scoring swing with keyboard and touch | One input produces one outcome and advances the over once | Browser verification pending |
| Reload after scoring, mute and hide the tab | Best persists, sound can be disabled and play pauses when hidden | Mute checked. Persistence and tab hiding pending |
| Review phone, landscape and laptop layouts | Pitch, timing bar and controls remain usable without clipping | Viewport dimensions checked. Visual review pending |

Run `npm test`, `npm run typecheck` and `npm run build` at the repository root. The four scoring tests, TypeScript check and production build passed for this implementation. Test remaining interactions in the running game before release sign-off.

## Implementation references

- [Scoring rules and delivery speeds](../frontend/app/cricket.ts)
- [Match loop, controls and interface](../frontend/app/page.tsx)
- [Stadium and player illustrations](../frontend/app/ground.tsx)
- [Responsive layout](../frontend/app/style.css)
- [Scoring regression tests](../frontend/tests/cricket.test.mjs)
