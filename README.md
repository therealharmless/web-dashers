
> [!NOTE]
> This project is still in development, and is not yet complete. Please be patient with us as we work on it, and please report any bugs you find to the Discord server (specifically on the #`bug-report` forum) or the Issues page on this repository. Thank you for your support!

<div align="center">
  <img  
  alt="Web Dashers" 
  src="./wd_branding/wordmark/wordmark_1080.png" 
  />
  <p>
  <strong>A modded Geometry Dash demo with extra features added!</strong>
  </p>
  <a 
  href="https://web-dashers.github.io/" 
  target="_blank">
    <img 
    width="279" 
    height="89" 
    alt="PlayOnline" 
    src="https://github.com/user-attachments/assets/830fc500-f289-4b96-9686-4fbb5b9af3f5" 
    />
  </a>
  &nbsp;
  <a 
  href="https://discord.gg/h6xYNUBFnq" 
  target="_blank">
    <img 
    width="279" 
    height="89" 
    alt="JoinTheDiscord" 
    src="https://github.com/user-attachments/assets/285a9de1-e72a-491a-9dd4-3d31887e73b2" 
    />
  </a>
</div>

<div align="center">
  <img
  width="640"
  alt="Web Dashers Preview"
  src="./wd_branding/thumbnail/thumbnail_1024.png"
  />
</div>

---

## Features currently implemented:
- **Main Menu** - A mostly fully working main menu with all 2.1 levels.
- **Online Levels** - You can play online levels, and create your own (when servers are working).
- **Icon Kit** - A working Icon Kit with different colors, glow, and custom icons to import and chose from!
- **All Gamemodes** - Currently, every Gamemode has been implemented (including Freemode).
- **Extra Settings** - You can enable and disable things like Noclip or Show Hitboxes from the settings menu, along with other settings, like the level percentage!

## Recent Fixes
- **2.2 Enter Move, Enter Rotate and Enter Scale Triggers** - Enter Move (3017), Enter Rotate (3018) and Enter Scale (3019) now run in play and editor playtest for objects with a matching Enter Channel (key 343). Enter Move supports Move Distance/Angle and XY Mode, Enter Rotate supports Rotation, and Enter Scale supports Scale X/Y. They use Length, Offset, Deadzone, Easing, Ease Rate, Enter/Exit mode and Effect ID. Enter Stop clears them and restores the object position, scale and rotation. The editor options popup now shows the right fields for these triggers. Checked on the real Dash level with the real channel 4 objects in normal play and editor playtest, using test Enter triggers near the 16425 start: objects moved, rotated and scaled by the same amounts in both modes and restored when the effect ended or Enter Stop fired. Enter Rotate includes the 1 degree base offset from real Geometry Dash. HSV Enter Tint is still to come.
- **2.2 Area Tint and Area Stop Triggers** - Area Tint (3010) and Area Stop (3024) now run in play and editor playtest. Area Tint tints objects in the Target Group toward a Color Channel by distance from the center, using Length, Offset, Offset Y, Deadzone, Inward, Main Only, Detail Only and Effect ID. The center can be Player 1, Player 2, a camera point or a Center Group. Area Stop clears matching Area effects by Effect ID (0 clears all). The editor options popup now shows the right fields for these triggers. Checked in editor playtest with Player 1 as the center, target group 10 and color channel 143: blocks near the player tinted by distance and returned to their normal color after the player moved away. Also checked on the real Dash level against target group 488 in normal play and editor playtest: the group 488 dots blended from their base colors (#001B25 and #004F6C) toward color channel 271 (#FFE100) by distance from Player 1, and an Area Stop test trigger cleared the effect and restored their base colors. Both modes gave the same result. Area Move, Area Rotate, Area Scale, Area Fade and Edit Area triggers are still to come.
- **2.2 Enter Fade, Enter Tint and Enter Stop Triggers** - Enter Fade (3020), Enter Tint (3021) and Enter Stop (3023) now run in play and editor playtest for objects with a matching Enter Channel (key 343). Enter Fade changes object opacity near the screen edge with Length, Offset, Deadzone, Easing, Opacity, Enter/Exit mode and Effect ID. Enter Tint blends the object color toward the target Color Channel by the Tint amount, with Main Only and Detail Only support, and returns the object to its normal color when it is deeper on screen. Enter Stop clears the matching effects by Enter Channel and Effect ID. The editor options popup now shows the right fields for these triggers. Checked with the real Dash Enter Fade and Enter Tint triggers, color channel 143 and the channel 4 objects: tint blended from #00FFA2 to the object color #4B00FF, fade raised alpha from 0 to 1, and both effects cleared. HSV Enter Tint is still to come.
- **Editor Playtest Pause Freeze** - When editor playtest is paused, player particles, trails, dash flash, dash animation and level particle effects now stop and stay in place, like normal play. Before, they kept moving while the player was frozen. Resuming makes them continue from the same point. Also checked on the real Dash level where Camera Zoom, Lens Circle, Grayscale, Sepia and Gradient triggers are active: pause keeps the view, Shader and Gradient, and resume continues the same path.
- **Editor Playtest Pause Camera Lock** - While editor playtest is paused, the mouse wheel, zoom buttons, arrow keys and mouse drag no longer move or zoom the view while a Camera trigger is active. Before, only active zoom or rotation was protected, so a Static Camera, Edge Camera or Camera Offset view, or a camera zoom or rotation that was still changing, could move or zoom while paused. The paused view now stays on the active Camera trigger, and Shader and Gradient effects stay in place until playtest resumes. Resuming keeps the camera view, Shader filter and Gradient for one and two players.
- **Editor Playtest Physics Order** - Editor playtest now moves the player forward, applies Force Block and Force Circle forces and checks collisions in the same order as normal play. This keeps the Dash Rotate Gameplay (2900) sideways spider section the same in editor playtest and normal play for one and two players. The entry and exit triggers fire at the same point, the spider slides down the wall at the same speed, the exit hop, ball portal and jump pad trigger at the same X, and dual Player 2 ends at the same place.
- **Dual Mode Trigger Support** - Dual mode now checks Player 2 for the touch triggers that run in normal play and editor playtest. In normal play, Zoom, Rotate, Static Camera, Edge Camera, Shader and Gradient touch triggers now check Player 2's position too, like the other touch triggers. Editor playtest now runs Scale, Options, Change Background, Random, Offset, End, BG Effect, Ghost Trail, Zoom, Camera Rotate, Static Camera, Edge Camera, Shader, Gradient and Rotate Gameplay (2900) with normal checks, touch checks and reset for both players. Rotate Gameplay triggers now move the spider up or down walls sideways in editor playtest for one and two players, with channel changes, exit triggers and touch checks for both players, and the sideways state resets when playtest stops or restarts. Options triggers now block editor playtest input while controls are disabled. End touch triggers now stop the playtest. The playtest camera now follows Offset camera movement and camera triggers, Change Background triggers now change the playtest background, Shader triggers now change the playtest screen, Gradient triggers now draw in the playtest, and Ghost Trail triggers now show the trail. Stopping and restarting playtest resets the new trigger state, so single playtest after dual playtest has no Player 2. Pausing and resuming editor playtest keeps the active camera zoom, rotation, static camera, Shader filter and Gradient. While paused, the playtest view now stays on the active camera triggers, and the zoom wheel, zoom buttons, arrow keys and mouse drag do not change it while camera triggers are active, including Static Camera, Edge Camera, Camera Offset and camera zoom or rotation that is still changing.
- **Editor Playtest Touch Triggers** - Fixed editor playtest for Rotate, Pulse, Enter Effect and Collision touch triggers. Enter Effect triggers now move objects near the screen edge during playtest. Collision trigger options (Touch Trigger, Activate Group, On Exit and block IDs) and Rotate/Pulse field edits now update the running trigger. Moving a Collision trigger or a Collision block in the editor now moves it in playtest too. Deleted triggers no longer stay active in playtest.
- **Touch Triggers Complete** - Every trigger with a Touch Trigger option now works on touch with the shared hit box helper. Rotate, Pulse, Alpha and Enter Effect triggers now read the Touch Trigger flag, skip the normal pass check, and fire on touch. Change BG now applies its background on touch. Collision triggers now arm on touch, then fire when their blocks touch. Rotate Gameplay triggers now fire on touch and follow their channels. The Scale and Options touch checks now use the near-trigger index instead of scanning the full list. The editor playtest now runs the touch checks for Rotate, Pulse, Enter Effect and Collision too.
- **Gradient Boundaries and Shader Fallback** - The Gradient trigger now uses its Up, Down, Left and Right boundary groups, so bounded gradients cover only their real area and move with their groups, camera zoom and rotation. Vertex Mode uses the same groups as the BL, BR, TL and TR points and blends colors smoothly across a small triangle grid instead of flat pieces. A Gradient trigger with Touch Trigger on now uses the same hit box as the other touch triggers: 30 units plus the player size on both axes. Before, it used a wider 80-unit height window. Shader triggers with Touch Trigger on now use the same hit box too; they also used the 80-unit window before. Time Warp triggers with Touch Trigger on now use the same hit box too; they used 60 units for a normal player and 48 for a mini player on both axes before. Zoom, Camera Rotate, Static Camera and Edge Camera triggers with Touch Trigger on now use the shared hit box helper too. Before, they used their own inline box: 50 units for a normal player and 48 for a mini player. The shader WebGL layer now keeps the game frame readable in Firefox and Safari. If a frame upload or canvas readback fails, it tries a 2D canvas copy, then falls back to CSS filters with a soft blur for radial and motion blur instead of leaving a stuck layer. A lost WebGL context now hides the layer safely.
- **2.2 Shader Triggers and Gradient** - All of the screen shader triggers now run in play: Grayscale, Sepia, Invert, Hue, Edit Color, Radial Blur, Motion Blur, Chromatic Aberration, Lens Circle, Bulge, Pinch, Glitch, Chromatic Glitch, Shock Wave, Shock Line and Pixelate. The color effects use CSS filters; the blur, lens, bulge, glitch, wave and pixelate effects use a WebGL layer over the game view. Each effect fades in or out over its duration with easing and resets when the level restarts. The Shader trigger's Disable All option clears every running effect. The Gradient trigger (2903) now draws its two-color gradients behind the level, follows color channel changes and rotation, supports additive blending, and obeys its ID, Disable, Disable All, boundary group and Vertex Mode options. Split Screen is still to come. Solid-shape gradients (the same color twice) are still not drawn, and Pinch, Glitch, Chromatic Glitch and Pixelate have no triggers in Dash, so those were checked with test values only.
- **Touch Trigger Fields** - The Touch trigger now reads its fields from the right keys: Hold (81), Toggle On/Off (82) and Dual (89). Before this fix, a Touch trigger set to On acted as a Hold trigger.
- **Dash Sideways Spider Section** - The Rotate Gameplay trigger (ID 2900) now runs in play. In Dash near 9%, the spider now moves onto the hanging wall, slides down its side, hops over the spike row and lands on the ball portal platform instead of hitting the wall and dying.
- **No Stale Cache** - `index.html` now asks the browser not to cache it, and every script and the stylesheet gets a new version stamp on each page load. Open tabs check for a new build and reload by themselves when a fix goes live. To release a change, set a new value in the `wd-build` meta tag in `index.html`.
- **Camera View on Death** - Fixed the view jumping when the player dies or finishes the level while the camera is zoomed or rotated. The view now stays in place during the death animation and the level complete screen, and it resets cleanly when the level restarts.
- **Ground Textures** - Fixed 7 ground texture files that were requested but do not exist. Ground styles 01-07 have no second layer texture, so the loader no longer asks for it. This removes the 404 errors from the browser console on startup.
- **Cache Update** - Bumped the script versions in `index.html`. Players with an older cached copy of the game now get the latest fixes.
- **Clearer Load Errors** - The loader now prints a console warning when a file fails to load, instead of hiding the error. This makes missing files easier to find.
- **Safe Saved Settings** - If the saved settings in the browser are broken, the game now uses the default settings instead of failing to start.
- **Fullscreen Button** - Fixed an error from the fullscreen button when it was clicked twice quickly. The game now opens fullscreen, or fails without an error when the browser blocks fullscreen.
- **Speedhack Audio** - The speedhack no longer slows the level complete sound, menu music or menu sound effects. Audio goes back to normal speed when a level ends or when you return to the menu.
- **Embed Text** - Fixed a small typo in the social media embed description ("a level search").
- **Coming Soon Info Popup** - The info button on the "Coming Soon!" page now shows Coming Soon info, not the stats of the last level you viewed. The deaths button on that page no longer calls the last level's stats.
- **Editor Trigger Positions** - Triggers that belong to a group no longer shift away from their place during editor playtest. Their editor icon now moves with the group, and returns to the right place after the test.
- **Editor Shortcuts** - Added Ctrl+C, Ctrl+X, Ctrl+V and Delete/Backspace for the level editor. While typing in the level title or description fields, Ctrl+C, Ctrl+X and Ctrl+V now copy, cut and paste text instead of typing the letters.
- **Editor Undo and Redo** - Added Ctrl+Z (undo), Ctrl+Y and Ctrl+Shift+Z (redo) for the level editor. Undo and redo cover placed, deleted, moved, rotated, duplicated and pasted objects, plus trigger, group, layer, color and text changes.
- **Deaths Button** - The deaths button now opens a Death Stats popup with the deaths for the current level and the total for all levels. It no longer calls a missing function. Deaths are now counted for each level.
- **Back Navigation** - Fixed a bug where exiting a Main Level could open the Play/Edit screen of an old custom level, and where the Back button could repeat screens.
- **2.1 Triggers** - Added the 2.1 Counter Label, Square Particles, Circle Particles, BG Effect On/Off and Ghost Trail Enable/Disable triggers.
- **Layer Order** - Fixed objects saved with layer 0 or order 0 using the object default instead. They now show in the right place.
- **Object Frames** - Fixed the broken frame names for objects 149 and 918, so their parts show again. Cleared glow frame names that point to frames that do not exist.
- **2.2 Start** - Added the 2.2 Random, Offset and End triggers. Added the 17 editor button icons that were missing from the GJ_GameSheet02 sheet. 2.2 objects and particle objects now show in levels.
- **Counter Label** - Counter Labels now show a running level timer (2 decimals) or whole seconds with Seconds Only. Main Time, Points (collected coins) and Attempts now show the right values, and the Attempts label uses the current attempt. Left and Right align now work.
- **Editor Counter Label Options** - You can now select a Counter Label in the level editor and open its options. You can set Item ID, Align, Time Counter, Seconds Only, Main Time, Points and Attempts.
- **Editor Counter Label Preview** - Counter Labels now show a live preview in the level editor. The text, placement and align update when you move the label or change its options, without starting playtest.
- **Editor Item Trigger Options** - You can now select a Pickup Trigger, Count Trigger or Instant Count Trigger in the level editor and open its options. You can set Item ID, Count, Group ID, Activate Group, Multi Activate, Touch Trigger, Spawn Trigger and Instant Count comparison. Pickup Triggers can now raise a Counter Label's Item ID count in custom levels.
- **Pickup Trigger Math** - Pickup Triggers now support Override, Multiply and Divide with a Modifier value in the editor and in play. A Counter Label with the same Item ID now shows the right count for real 2.2 levels that use these Pickup options.
- **Item Edit and Compare Triggers** - Added the Item Edit (3619) and Item Compare (3620) triggers in the editor and in play. Item Edit supports assignment, parameter and modifier operators, rounding and sign functions, item/points/time/attempts values and signed 32-bit item limits. Item Compare supports all six comparison operators with tolerance, Mod 1/Mod 2 operators and True/False group IDs.
- **Persistent Item Trigger** - Added the Persistent Item Setup trigger (3641) in the editor and in play. Persistent Item IDs keep their count across attempts in the same level. Reset and Target All work in play; Timer IDs are not simulated yet.
- **Item Trigger Editor Upgrades** - Count and Target Count fields now accept negative values. Item ID fields in Counter Label and item trigger popups now have a plus button that selects the next free Item ID. Item Edit and Item Compare popups now have controls for target, parameter and side types, rounding, and Abs/Neg modes.
- **General Trigger Options** - All remaining triggers now open an options popup instead of the Coming Soon panel. Every trigger gets Touch Trigger and Spawn Trigger toggles. Alpha, Pulse, Rotate, Follow, Follow Player Y, Shake, Animate, Stop, Touch, Collision, On Death, Random, Offset, End, Time Warp, Zoom, Camera Rotate, Camera Guide, Edge, Scale, Area Move, Area Tint, Enter Fade, Enter Tint and other 2.2 triggers also show their main fields.
- **Dash Level** - Dash (level 22) now shows in the main level select. Fixed a trailing NUL byte in the level parser that stopped compressed levels from decoding. The End trigger (3600) now ends the level in play. Some 2.2 effect, particle and keyframe triggers in Dash do not run yet.
- **2.2 Camera and Gameplay Triggers** - Zoom, Camera Rotate, Static Camera (with Camera Guide targets, Static Exit and Edge limits), Scale, Options (P1/P2 controls), Change BG and Force Block/Force Circle triggers now run in play. Camera zoom and rotation also move the ground and player.
- **Ghost Trail** - Ghost Trail now makes ghosts in ship, ball, UFO and wave modes, plus robot, spider and swing modes.
- **Offset Trigger Axis Lock** - The Offset trigger now reads key 101 (`xy_only`), so X-only and Y-only offsets match real 2.2 levels. Checked the Random (51, 71, 10) and Offset (28, 29, 10, 30, 85) trigger keys against real 2.2 level data; they match.

## Existing Features that are Bugged and are Planned on being Improved
- **Slopes** - Slopes are in game but extremely buggy in most Gamemodes but makes more levels possible than without them.

## Things currently in development:
- **Level Editor** - We wish to add a fully working level editor, with all of the objects in Geometry Dash to choose from, and more! Currently, the editor is very run down and still needs a big amount of it's features to be added.
- **All 2.1 Objects and Triggers Working** - In the current state of Web Dashers, you might notice some objects seem to be bugged, such as coloring being incorrect or objects layered in the wrong order. We are getting close with almost all 2.1 objects and levels working properly. All 2.1 triggers (Color, Move, Pulse, Alpha, Toggle, Spawn, Rotate, Scale, Follow, Shake, Animate, Touch, Stop, Count, Instant Count, Collision, Pickup, On Death and Time Warp) run in play now. Small field fixes still arrive from time to time, like the Touch trigger fix in Recent Fixes.
- **ALL 2.2 Objects and Triggers Working** - Many 2.2 triggers now run in play: Zoom, Rotate, Static, Offset and Edge Camera, Scale, Options, Change Background, Random, Offset, End, Time Warp, Counter Label, Item Edit, Item Compare, Persistent Item, Pickup math, the Rotate Gameplay (Arrow) trigger for the Dash sideways spider part, the Gradient trigger with its boundary groups, smooth Vertex Mode and the same touch hit box as other touch triggers, and Shader, Time Warp, Camera, Rotate, Pulse, Alpha, Enter Effect, Change BG, Collision and Rotate Gameplay triggers with the same shared touch hit box, and the screen shader triggers for Grayscale, Sepia, Invert, Hue, Edit Color, Radial Blur, Motion Blur, Chromatic Aberration, Lens Circle, Bulge, Pinch, Glitch, Chromatic Glitch, Shock Wave, Shock Line and Pixelate, Enter Move (3017), Enter Rotate (3018), Enter Scale (3019), Enter Fade (3020), Enter Tint (3021) and Enter Stop (3023) for Enter Channels, and Area Tint (3010) and Area Stop (3024) for Area effects. The Shader trigger can clear them all. Still to come: Split Screen, Area Move/Rotate/Scale/Fade, Edit Area triggers, HSV Enter Tint, Advanced Follow, Keyframe Animation, Spawn Particle, Edit Middleground and Link Visible. 2.2 object textures are imported but some are still the wrong size. Editor playtest now shows Enter Effect changes and follows Collision trigger, Collision block, Rotate and Pulse edits. Editor playtest now runs Scale, Options, Change Background, Random, Offset, End, BG Effect, Ghost Trail, Zoom, Camera Rotate, Static Camera, Edge Camera, Shader, Gradient, Enter Move, Enter Rotate, Enter Scale, Enter Fade, Enter Tint, Enter Stop, Area Tint, Area Stop and Rotate Gameplay (2900) triggers with touch support for one and two players. Editor playtest now moves the player forward, applies Force Block and Force Circle forces and checks collisions in the same order as normal play, so the Dash Rotate Gameplay (2900) sideways spider section runs the same for one and two players. Pausing and resuming editor playtest keeps the active camera, Shader and Gradient effects for one and two players, and freezes player particles, trails and animations and level particle effects until resume. While paused, the mouse wheel, zoom buttons, arrow keys and mouse drag do not change the playtest view while camera triggers are active. Normal play Zoom, Rotate, Static Camera, Edge Camera, Shader and Gradient touch triggers now check Player 2 too.

## Running the game locally
1. Download or clone this repository.
2. Open a terminal in the project folder.
3. Run `npm start` (or `npx serve .`).
4. Open the local address shown in the terminal (usually `http://localhost:3000`).

## What we hope to see added in the future:
- **GDPS** - In the future we may move to a GDPS system to become more of our own community but we will also keep Official GD Servers as an option.

### Come try out the WIP Web Dashers demo at:
**COMING SOON 👀👀**

<sub> Last updated: 12/23/2026

---
> - <sub>Special thanks to all of the people that help the project by contributing, and Please support us by starring the repo, as it helps us out a ton!!<sub>
> - <sub>Also, please report bugs found to the Discord server or the Issues page on github, just please dont be annoying about it, and don't make bug reports about bugs already being worked on or ones that are already known about.<sub>
