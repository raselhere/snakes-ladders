# Snakes & Ladders

A cozy, modern take on the classic 100-square board game — play online in a private room with up to four players, or pass one device around the table with humans and bots. No accounts, no database, no downloads.

Built with Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons and PeerJS.

## Highlights

- **Three live-preview board themes** — Classic Wood (parchment & sage, wooden ladders, painted snakes), Neon Dark (slate, glowing cyan energy ladders, magenta snakes) and Minimal Daylight (clean grid, pastel accents). Switching a swatch re-themes the whole app instantly.
- **Online private rooms** — create a room, share the 6-character code or invite link (`/room/ABC123`), and play up to four seats. If someone drops out, a bot keeps their seat moving until they return; refreshing the page puts you straight back in your seat.
- **Local pass & play** — 2–4 seats, each toggled Human or Bot, with editable names.
- **Two rule sets** — Classic and Speed Mode (see below).
- **Game feel** — tumble-animated die with pips, step-by-step token hops along the zig-zag grid, ladder zips, snake slides, bounce-back and bumps, emote bubbles, CSS confetti and a winner card.
- **Synthesized sound** — dice rattle, hops, ladder arpeggios, snake glissando, bumps, fanfare and UI ticks are all generated with the Web Audio API (no audio files), with a mute toggle.
- **Keyboard and screen-reader friendly** — `Space` or `Enter` rolls, a polite live status banner narrates every event, tokens carry a pulsing turn ring, and player positions are mirrored in a screen-reader list.
- **Zero backend** — game state lives in the browser; online play uses PeerJS data channels (host-authoritative), with only the public PeerJS broker for signalling. Name, theme and sound preference are saved in `localStorage`.

## Rules

| | Classic | Speed Mode |
|---|---|---|
| Finish | Exact roll needed on 100 — overshooting bounces back from 100 | Reaching 100 or more wins |
| Roll a 6 | Bonus roll | Bonus roll |
| Ladders | Standard set | Extra ladders across the board |
| Snakes | Standard set | Fewer, shorter snakes |
| Collisions | — | Landing on a rival bumps them back 3 spaces |

Both players start on square 1 (position 0 until their first move). Snakes and ladders trigger on the square you land on, including ladders that reach 100 (an instant win).

## Getting started

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm build      # production build
pnpm start      # serve the production build
```

There are no environment variables to configure.

To try online play locally, open the site in two browser windows: create a room in one, then open the invite link (or enter the 6-character code) in the other.

## Project structure

```
app/
  layout.tsx            Fonts (Bricolage Grotesque + DM Sans), metadata, pre-paint theme boot script
  globals.css           Design tokens for all three themes, board/token/dice/confetti styles
  page.tsx              Home + lobby
  room/[code]/page.tsx  Private room (server wrapper → RoomView)
  icon.svg              Favicon
components/snakes/
  AppShell.tsx          Themed page chrome: brand, theme picker, sound toggle
  Board.tsx             10×10 grid, numbers, tokens (with shared-square fan-out) and emote bubbles
  SVGOverlay.tsx        Inline SVG ladders and wavy snakes with heads, eyes, tongues and spots
  Dice.tsx              Pip die with tumble and land animations
  ThemePicker.tsx       Three live mini-board swatches
  EmoteBar.tsx          Preset reactions (GG, Lucky!, Nooo!, Haha!) — no free-text chat
  Lobby.tsx             Create/join a room, local seat setup, rule picker
  GameScreen.tsx        Banner, board, turn + dice card, player list, activity log, winner overlay
  HomeView.tsx          Wires settings, sound and the lobby together
  LocalGameView.tsx     Pass-and-play screen
  RoomView.tsx          Room lobby, connecting/error states and the online game screen
hooks/
  useLocalGame.ts       Turn runner for pass-and-play, bot auto-rolls, rematch
  useOnlineRoom.ts      PeerJS host/guest lifecycle, message protocol, reconnects, auto-play
  useTurnPlayer.ts      Plays a resolved turn: dice tumble → hops → jumps, with sounds
  useSettings.ts        Name / theme / mute persisted in localStorage
  useSound.ts           Mute-aware wrapper around the synthesizer
lib/snakes/
  boards.ts             Zig-zag cell → coordinate math, token placement, Classic & Speed maps
  rules.ts              Pure game logic: create/start/rematch, resolveRoll, animation steps, timings
  sound.ts              Web Audio API synthesized effects
  themes.ts             Theme metadata, player colours
  room.ts               Room codes, invite links, PeerJS host id, emote presets
components/ui/button.tsx  shadcn/ui button (Base UI primitive)
next.config.mjs         Baseline security headers (CSP is report-only)
```

## How the engine works

- `lib/snakes/boards.ts` maps square numbers to a 1000×1000 board: square 1 is bottom-left, the path zig-zags up to 100 at top-left. It also exports the Classic and Speed snake/ladder maps and the token layout for shared squares.
- `lib/snakes/rules.ts` is pure: `resolveRoll(state, roll)` returns the next `GameState` plus an ordered list of animation steps (`hop`, `bounce`, `ladder`, `snake`, `bump`) and the banner line to show. No React, no DOM — easy to reason about and test.
- `hooks/useTurnPlayer.ts` plays those steps: it tumbles the die for ~640 ms, reveals the result, then moves each token one step at a time using CSS transitions, choosing durations and easing from `STEP_TIMINGS` (Speed Mode is noticeably snappier).
- Tokens are positioned with percentage `left`/`top`, so the board scales fluidly from mobile to desktop inside a container query, with the SVG overlay drawn in board units.

### Online room protocol

The room code (`A–Z`, `2–9`, six characters) maps to a host peer id, `snakes-ladders-<code>`. The host owns `GameState` and:

1. welcomes each guest (`hello` → `welcome`, reclaiming an existing seat when the guest's stored client id matches),
2. publishes lobby changes and presence (`state`, `presence`),
3. validates actions from guests before applying them — rolls only from the seat whose turn it is and only while idle, reactions only from the preset list, renames only in the lobby and trimmed to 16 characters,
4. broadcasts each resolved turn (`turn` with the roll, animation steps and resulting state) so every client plays the same animation, and
5. auto-rolls for bots and for seats whose connection dropped.

Guests who lose their connection retry with backoff and re-send `hello`, so reopening the tab or briefly dropping off Wi-Fi puts them back in their seat. New players cannot join a game already in progress or finished; refresh to reattach instead.

## Local storage keys

| Key | Storage | Contents |
|---|---|---|
| `snakes-ladders:settings` | localStorage | `{ name, theme, muted }` |
| `snakes-ladders:client-id` | sessionStorage | Guest identity used to reclaim a seat after a refresh |

## Deployment

Deploys to Vercel as-is with no environment variables. The home page is statically prerendered and `/room/[code]` renders on demand. `next.config.mjs` adds `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy` and a `Content-Security-Policy-Report-Only` starter policy that allows the PeerJS signalling origins — tighten it and switch to the enforcing header once you have checked the reports.
