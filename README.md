# Cyber Fortress: Build & Defend Your IT Company

A single-player 3D strategy game. Grow your company, protect customer traffic and survive ten waves, including the Mega-Breach.

## Run locally

1. Extract the ZIP. Open a terminal in the folder containing `index.html`.
2. Start a loopback-only static server with Python 3.

   ```sh
   python -m http.server 8000 --bind 127.0.0.1
   ```

   On macOS or Linux, use `python3` if needed. On Windows, `py` also works with the Python launcher.
3. Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Press Ctrl+C in that terminal to stop the server.

Use a current WebGL 2 browser with ES modules and import maps. Opening the HTML through `file://` can block module loading. The only network dependency is JavaScript from jsDelivr. The import map pins Three.js and its addons to **0.170.0**. All models, textures, icons, music and effects are generated locally. There is no installation, build step, backend, API key or asset download.

## Deploy to GitHub Pages

1. Create a repository with a `main` branch. A public repository works with GitHub Free.
2. Upload the extracted `index.html`, `styles.css`, `src/` directory and `README.md` directly to the repository root. Preserve file names and the six files inside `src/`. Commit to `main`.
3. Open **Settings → Pages → Build and deployment → Source → Deploy from a branch**.
4. Under **Branch**, select **main → / (root)**. Click **Save**.
5. Wait for the Pages deployment to complete. Open **Settings → Pages → Visit site**. Future pushes to `main` update the site.

See [GitHub’s publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for repository permissions and deployment troubleshooting.

## First run

- The office, team, app, servers, gateway and vault rise automatically on a fixed campus. You control expansion and security spending. Start with ₹40,000, 100 health, 100% integrity, 100 energy and no defenses.
- Choose **Easy**, **Normal** or **Hard** in Settings before starting wave 1. The default is Normal.
- Select **Firewall → Build** for ₹10,000. **IDS + IPS** costs ₹15,000. An early **Office HQ** expansion costs ₹12,000 and increases income from each request. All three fit the initial budget.
- Select **Start wave**. Blue and green traffic earns money and reputation during waves. Build phases show preview traffic and let you plan without a timer. Higher reputation raises revenue.
- Tap the red **Threats** button during a wave to inspect attack types and their counters. Specialists deal 1.7× damage. Defenses fire automatically. Use **Pulse** for 50 energy to damage every active threat. Energy regenerates, so time a pulse for groups or the boss.
- Install the eight layers in order. You can upgrade any installed layer to level 2 or 3 without waiting to finish the chain. Expand buildings by selecting their models or name tags.
- Incidents on even waves pause play. Each choice shows its price and consequences. A player with insufficient funds can still choose a free response.
- On Hard, consider early Office HQ and Internet Gateway expansions. Use the extra income to increase firing power and keep energy for the final surge. The Mega-Breach appears 32 seconds into wave 10. Letting it reach the vault ends the run.
- Survive all ten waves with positive health and integrity to win. Select **Start new company** after victory or defeat. To abandon a run, open Settings and choose **Restart game**. Only your best score and highest wave reached persist, under `fortress.best` in local storage for the current browser origin.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Orbit | Left drag | One-finger drag |
| Zoom | Wheel | Pinch |
| Pan | Right drag, WASD or arrow keys | Two-finger drag |
| Inspect | Click building, tag, defense or card | Tap the same target |
| Reset view | R or crosshair | Crosshair |
| Pause / resume | Space or pause control | Pause / Resume |
| Speed | 1, 2, 3 | 1×, 2×, 3× |
| Mute | M or speaker | Speaker |
| Dismiss panel | Esc or close button | Close button |

Select the live feed to review recent activity. Settings includes independent Music and SFX sliders. Audio begins on interaction. Backgrounding an active wave pauses it. Low disables shadow maps. Medium and High increase resolution and shadows. Ultra requests bloom and falls back to direct rendering if post-processing fails.

## File guide and tuning

| File | Responsibilities and tuning points |
| --- | --- |
| `index.html` | Game shell, HUD and pinned import map. Change both CDN entries together if upgrading Three.js. |
| `styles.css` | HUD layout, responsive rules, glass panels and palette variables in `:root`. |
| `src/main.js` | Boot, resize, cleanup and the clamped 60 Hz simulation loop. |
| `src/game.js` | Economy and combat. Edit `reset` for starting funds, `cost` for upgrade multipliers, `deliver` and `complete` for income, `defend` for damage and cooldowns, and `pulse` for active damage. |
| `src/attacks.js` | Edit `difficulty` for enemy HP, damage and income multipliers. The third field in each `layers` row is its base price in rupees. The fourth is its color. `waves` rows specify seconds, packet count and threat IDs. The strength formula follows those rows. Edit `threats` for target, counters, damage, leak and HP factors. |
| `src/world.js` | Procedural campus and actors, material palette `C`, lights, particles, camera, quality caps and optional bloom. |
| `src/ui.js` | SVG icons, resource colors, radar, inspector, tutorial, menus, input and incident choices. |
| `src/audio.js` | Web Audio instruments, ambient hum, dynamic score, effects and default volumes. |

Use whole rupees. The HUD formats values using Indian digit grouping, such as ₹1,50,000. If changing costs, stats or controls, update the matching guide text and inspector descriptions. Keep layer and threat IDs stable because model placement, targeting and progression use them.

## Quick checks after changes

- Verify locked and unaffordable purchases leave balances unchanged. Confirm level 3 disables further upgrades.
- Pause a wave, change speed, resume and switch tabs. Verify the timer stops on pause and during incident choices.
- Test a run with no defenses for defeat. Then play through wave 10, restart and reload to check saved records.
- Test narrow portrait and landscape layouts, camera reset, mute, all four quality settings and a deployment in a repository subdirectory.
