# Ski Snowboard Xtreme

Arcade snowboarding and skiing in the browser, in low-poly 3D. Pick one of ten riders (five snowboarders, five
skiers, every one with lopsided stats), win gold medals on three mountains in Races and Showoffs, land Uber tricks,
fill your Trick Book, and unlock better boards, skis, outfits and riders. Or jump online with up to three friends
and bots, with mystery boxes full of snowballs, ice patches, avalanches, a yeti and more.

**Play:** https://josephjackman.com/games/SkiSnowboardXtreme/

Everything is original: the riders, the mountains, the music (synthesized live), the art (drawn in code).

## Controls
| | Keyboard | Gamepad |
| - | - | - |
| Carve / spin | A D or ← → | stick, d-pad |
| Tuck / brake, flips in the air | W S or ↑ ↓ | stick |
| Jump (hold to crouch, let go at a lip) | Space | A |
| Grabs (alone or two at once) | J K L I | LB RB LT RT |
| Boost | Shift | X |
| Item | E | B |
| Shove | F | Y |
| Uber trick | XTREME lit + Shift + a grab, in the air | XTREME lit + X + a grab |
| Pause | Esc | Start |
| Menus | arrows, Enter, Esc (or the mouse) | stick or d-pad, A pick, B back |

Pads rumble on wipeouts, hits and hard landings where the browser allows it. Touch screens get on-screen buttons.

## Modes
- **World Circuit**: each rider has sixteen events (8 courses x Race and Showoff). Race: top 3 medal. Showoff:
  points before the clock runs out. Golds (all riders together) open riders and courses; each rider's boards and skis
  open with their own golds. XTREME lasts 15 s after your last trick.
- **Courses**: Sunpeak Summit, Aurora Abyss and Magma Mountain, then five themed runs: Neon Metroplex (a snowed-in
  city at dusk), Sunscorch Dunes (sand, no snow), Drive-Thru Drop (made-up fast-food chains and giant food), Sakura
  Starfall (anime everything) and Megaramp Mayhem (huge jumps; with Air 7.5+ you can land on the sky rails after them).
- **Quick Race**: any open course, either event, items and bots as you like.
- **Online**: sign in (the Shoallhell account shared by all of Joseph's games), host a room and share the 4-digit
  code or invite link; bots fill the empty spots.

## Development
```powershell
npm install
npm run dev          # Vite on :5192 (proxies the account server; set SHOALLHELL_SERVER, default http://localhost:3031)
npm run typecheck; npm test
npm run build        # dist/
```
Dev URLs: `?quick=sunpeak&event=race&rider=roxy` drops straight into a run; add `&autopilot` and a bot rides for
you (used for the games-site card clip); `?slot=2` signs in as a second account in the same browser.

Code map: `src/data` (riders, gear, courses, trick catalogue), `src/game` (track, physics and tricks in `sim.ts`, bots),
`src/render` (Three.js world, rider models and animation, camera), `src/ui` (HUD), `src/net` (accounts, online rooms),
`src/main.ts` (screens and the loop), `src/audio.ts` (synth music and effects).

Deploy: a push to `main` builds `site/` on the `ready` branch; the games repo publishes it at /games/SkiSnowboardXtreme/.
