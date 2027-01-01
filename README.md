# Studio Showdown V1

## Start on Android

1. Extract the ZIP in Files. Keep the assets folder beside index.html and the other files.
2. Open the extracted folder in Spck Editor. The game has no build step or package dependencies. Preview index.html in landscape.
3. For home-screen installation, put the extracted contents in your GitHub Pages publishing folder. Keep index.html at the top of that folder. Use the HTTPS game URL in Chrome.
4. Open the bottom-left profile badge. Wait for **Offline ready** before closing the page. Use Chrome’s home-screen install option. Test a second launch in airplane mode.

Opening index.html directly from Files can restrict storage and service workers. Use the hosted version for offline installation. Browser orientation locks depend on the browser and launch mode. Portrait mode pauses a fight and covers the play area until you rotate.

## First session

- Tap Campaign, then 1–1, Choose Squad and Fight. A full team is preselected. The starter lineup is Shrek, Tigress, Aang, Dexter and Princess Peach. Every fighter starts at level 1, one star and Grey rank.
- Tap a glowing portrait to queue its ultimate. Auto starts enabled. Tap Auto to take control. Switch speed with 1× or 2×. The top-left button pauses the fight.
- A three-star clear opens Quick Fight. Normal costs 6 stamina and Elite costs 12. Normal clears open their matching Elite stages. Each Elite stage allows three daily attempts. Entry consumes stamina and attempts, including retreats.
- Select Heroes to train, upgrade skills and equip badges. The Find buttons point to stages with the required materials. Open your profile for the Field Guide and enemy list.
- Swipe across the city for the other buildings. The upper-right menu opens every mode directly. Supply Docks unlocks at profile level 8 and Studio Tower at level 20.
- Rivals and clans are simulated on this device. The game has no remote accounts, real purchases or online matchmaking. Days reset at midnight UTC. Weeks reset on Monday.

## Save, restore and update

Your game autosaves to localStorage on this browser, site and folder. The Spck preview, a different browser, or a different Pages URL can use a separate save. Clearing site data or uninstalling can remove the save.

Choose Profile → Export for a JSON backup in Downloads. To restore it, choose Profile → Import and select your own backup. Import replaces the current profile after confirmation. Keep a backup before updating the project.

After publishing a change to an existing file, use Profile → Refresh files while online to download the updated files and restart. For added or renamed files, update the FILES list in service-worker.js. Increment VERSION for each published release. All URLs are relative to the project folder.

## What comes from V3

The uploaded 24-page gameplan gives the names, studio groups, roles, Rune colours and individual base stats of all 60 heroes. The build follows the individual stat rows, including Quasimodo’s SPD of 90. It includes all seven chapters, the six badge slots, Grey through Purple +1, the combat queue, the five XP items and the specified hero XP curve. It uses the requested unlock and star-up costs of 20, 30, 50, 80 and 120 shards. A shared studio never grants a team buff.

Page 24 lists sections 6–29 without the underlying tables. The move kits, starter choices, chapter encounters, material recipes, drop quantities, profile XP, shop prices, timed activities and other missing balance values are V1 design choices. The PDF does not supply character artwork. The 60 portraits and full-body sprites are original illustrated avatars associated with the supplied roster entries. The art uses a single pose per fighter with motion, flashes and projectiles during combat. The reference screenshots are not bundled.

## Balance choices for this build

- Hero and profile levels cap at 100. Profile XP to next level is 55 + 20 × level. Level-ups grant 14 stamina and 5 diamonds. Stamina regenerates by 1 per 4 minutes up to 90 + 2 × profile level.
- A Grey hero can use basics and the meter-driven ultimate. Green unlocks slot 2. An upgrade costs one skill token and 40 × current skill level in coins. Skill levels cannot exceed hero level. Slot 4 is a locked preview. Runes and Endless Waves have no reward or power effects at launch.
- Normal drops 3 shards on first clear and 1 thereafter. Elite drops 8 then 4. All 60 heroes have a repeatable shard stage. Grey, Green and Blue badges drop whole. Blue +1 drops pieces. Purple and Purple +1 use multiple materials. The first clear gives two extra badge materials. Promotion absorbs equipped bonuses permanently.
- The four crates grant 4, 6, 20 or 40 shards, two XP items and three badge materials. The first three select a hero uniformly. Spotlight rotates daily. The Daily Crate is free once each day.
- Arena allows five fights per day. The top 500 qualify for weekly promotion. Simulated defense checks occur every four hours. Clan War gives three daily attacks. Attack at least once for a settlement reward. Clan membership can change once per day before attacking.
- Three daily attempts per dock, three shared daily raid attempts, 60 free Tower floors and bonus payouts every tenth floor.

## Editing map

| File | Contents |
| --- | --- |
| index.html, start.js | Relative script order, input and screen routing |
| characters.js | Stable character IDs, names, baselines, moves, Rune previews, badges and XP |
| combat.js, battle-ui.js | Fixed 60 Hz simulation, damage, status effects, HUD, audio cues and results |
| game.js, players.js | Profile, save validation, offline catch-up, 3,000 rivals and 150 clans |
| modes.js, economy.js | Enemy waves, drops, shops, crates, quests and unlock checks |
| ui.js, roster.js, missions.js | City, shared controls, character sheets, map and formation |
| multiplayer.js, market.js | Arena, clan, store, quests and profile screens |
| style.css, views.css, battle.css | Shared layout, individual screens and the combat view |
| manifest.json, service-worker.js | Installation and full offline cache |
| sprites.js | Atlas names and source rectangles |

## Replacing the artwork

Use the same filenames and dimensions to replace art without changing the code. The six studio sheets follow the PDF order from 0 to 5. Cells run left to right, then top to bottom, with the first hero in the top-left corner. Keep the CAST row order stable so old saves retain their IDs.

| WebP files in assets | Grid | Single cell |
| --- | --- | --- |
| heroes_0 through heroes_5 | 5 × 2 | 320 × 320 |
| portraits_0 through portraits_5 | 5 × 2 | 160 × 160 |
| sprites_enemies | 5 × 3 | 288 × 288 |
| sprites_items | 6 × 6 | 192 × 192 |
| runes | 5 × 1 | 192 × 192 |
| scenes and sets | 2 × 2 | One rectangular background per quadrant |

The first four item rows contain Power, Vitality, Guard, Haste, Focus and Studio Crest in each colour. Row five contains the XP cells and coin. Row six contains diamonds, stamina and four chests. Font licences are in assets.

## Verification

Desktop Chrome checks used landscape phone-sized layouts, a portrait overlay and a cached reload with the game directory removed from the preview server. Simulation checks covered combat, all roster entries, Normal and Elite stages, 60 Tower floors, shops, profile resets, offline rival progression and save reloads. A fixed simulation rate does not guarantee a display frame rate. Physical Android performance, installation on your handset and your own GitHub Pages host still need device testing.
