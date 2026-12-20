# Credits & licences

All art in the game is original (drawn by the game's own code at load time). Third-party assets are audio only, all free for commercial use. The raw downloads are kept in `assets/raw/`; `tools/v3audio-cut.js` cuts the hover loops/one-shots into `assets/raw/hover/cut/`, and `tools/bundle-audio.js` packs everything into `assets/audio.js`.

## Fonts (bundled in `assets/fonts/`, Latin subset woff2 from Google Fonts; licence texts alongside)

| Font | Use | Author | Licence |
|---|---|---|---|
| Lilita One | display: titles, buttons, big numbers | Juan Montoreano | SIL Open Font License 1.1 (`OFL-LilitaOne.txt`) |
| Barlow Semi Condensed (600/700/800) | UI text, labels, timer | Jeremy Tribby | SIL Open Font License 1.1 (`OFL-BarlowSemiCondensed.txt`) |
| Permanent Marker | the COSMIC DETOUR logo | Font Diner | Apache License 2.0 (`LICENSE-PermanentMarker.txt`) |
| Teko | the DETOUR plate in the logo | Indian Type Foundry | SIL Open Font License 1.1 (`OFL-Teko.txt`) |

## V3 hover-bike sounds

| Asset (file used) | Author | Licence | Source | Used for |
|---|---|---|---|---|
| Sci-Fi Sounds pack | Kenney (kenney.nl) | CC0 | https://kenney.nl/assets/sci-fi-sounds | Hover hums (`spaceEngineSmall_002/003`, `spaceEngineLow_003`, `spaceEngineLarge_000`), turbine whines (`engineCircular_001/003/004`), boost rush and nitro (`thrusterFire_000/002`), LASER (`laserSmall_*`), LASER BURST (`laserRetro_*`), PLASMA layer (`laserLarge_*`), low booms under BLAST / EMP / crashes (`lowFrequency_explosion_*`), ARMOR/REPAIR/OVERCHARGE shimmer and beam onset (`forceField_*`) |
| Digital Audio pack | Kenney (kenney.nl) | CC0 | https://kenney.nl/assets/digital-audio | HOMING (`phaserUp1-3`), nitro/armor sparkle (`phaserUp6-7`), ARC PULSE (`zap1`, `zap2`, `zapTwoTone`), OVERCHARGE (`zapThreeToneUp`), EMP (`zapThreeToneDown`), hit sparks (`spaceTrash1-3`), capsule pickup (`powerUp2`, `powerUp5`), repair (`powerUp8`), low-HP warning (`lowThreeTone`), target lock (`highUp`), countdown beeps (`tone1`, `threeTone1`) |
| Sci-Fi Engine Seamless Loop (#858707) | qubodup | CC0 | https://freesound.org/s/858707/ | Main hover hum base (ATLAS, ORBIT, NEBULA) |
| Soft Subtle Sci-Fi Hovercract Engine Humm (#861960) | qubodup (cut of Modern Rogue's CC0 Dry Ice pack) | CC0 | https://freesound.org/s/861960/ | ZEPHYR hum base |
| damaged space ship core loop (#861429) | qubodup | CC0 | https://freesound.org/s/861429/ | SCRAP hum base |
| Hover engine 2 (#213528) | peridactyloptrix | CC0 | https://freesound.org/s/213528/ | Hover reboot (start-up, 0.4-3.7 s), hover shutdown (wind-down, 42.3-47.6 s) |
| AC-buzz 01 (#222680) | unfa | CC0 | https://freesound.org/s/222680/ | SCRAP irregular electrical buzz |
| Garden Hose Spraying Hitting Pavement (#383714) | Freesound user (account since deleted) | CC0 | https://freesound.org/s/383714/ | WATER BLASTER sustained jet (0.3-9.6 s, crossfaded loop) |
| CO2 Water Jet (#532492) | unfa | CC0 | https://freesound.org/s/532492/ | WATER BLASTER spray start (0.45-2.3 s) |
| Waboba Moon Ball Water Splash 2 (#867457) | qubodup | CC0 | https://freesound.org/s/867457/ | `splash` (water hit), variation 1 |
| Splash (#398032) | swordofkings128 | CC0 | https://freesound.org/s/398032/ | `splash`, variation 2 |
| Small Puddle Splash (#841834) | Robo9418 | CC0 | https://freesound.org/s/841834/ | `splash`, variation 3 |
| sci fi device powers down (#443465) | squidge316 | CC0 | https://freesound.org/s/443465/ | Hover shutdown (first layer) |
| Forcefield Hum 2 (#812392) | Zeraora | CC0 | https://freesound.org/s/812392/ | ORBIT smooth electronic tone layer |
| Oscillating energy [loop] 01 slow stable (#351456) | cabled_mess | CC0 | https://freesound.org/s/351456/ | NEBULA neon pulse layer |

Freesound files are the site's HQ previews of the CC0 originals (`assets/raw/hover/fs_<id>.mp3`, `assets/raw/water/fs_<id>.mp3`).
The PULSE BEAM's "Weapons Beam Loop" (unfa, Freesound #584191) was dropped when the weapon became the WATER BLASTER.

## V3.1 sound polish (shots, hits, crashes, scrapes, UI)

Real recordings replaced the weakest effects. They are cut by `tools/v3audio-cut.js` (32 kHz mono; trims and fades only) into `assets/raw/hover/cut/`.
- **Downloads:** `tools/fs-fetch.js` fetches the Freesound files into `assets/raw/sfx2/`, which only accepts a page whose licence link is the CC0 deed.
- **Licence proofs:** a page text and screenshot for every sound (`assets/raw/sfx2/fs_<id>.txt/.png`).

| Asset | Author | Licence | Source | Used for |
|---|---|---|---|---|
| Car Crash (#237375), 0.42-2.6 s | squareal | CC0 | https://freesound.org/s/237375/ | `crash` (VEHICLE DISABLED, heavy hits, traffic crashes), `crashPlate` |
| Fall debris (crash) (#703248), 0-2.0 s | xkeril | CC0 | https://freesound.org/s/703248/ | `crash` settling-debris tail layer |
| Energy impact 4 (#413224), 0.33-0.95 s | ihitokage | CC0 | https://freesound.org/s/413224/ | `hitEnergy` (shot hits on bikes) |
| Heavy blaster shot 05 (#702000), 0-0.7 s | xkeril | CC0 | https://freesound.org/s/702000/ | PLASMA and ENERGY BLAST fire, a little body under LASER |
| Short Rusty Metal Scrape (#743259) and Short Rusty Metal Scrape 2 (#743258) | qubodup | CC0 | https://freesound.org/s/743259/, https://freesound.org/s/743258/ | `scrape` (rail / wall scrapes) |
| Soft UI Button Click (#528561) | Jummit | CC0 | https://freesound.org/s/528561/ | `ui` (menu clicks) |
| sqeeeek_bell_ting1.wav (#237106) | sqeeeek | CC0 | https://freesound.org/s/237106/ | `coin` (track coins): the bell ting |
| Plingy Coin (#538146), 0-0.3 s | Fupicat | CC0 | https://freesound.org/s/538146/ | `coin`: quiet metallic layer under the ting |
| Impact Sounds pack | Kenney (kenney.nl) | CC0 | https://kenney.nl/assets/impact-sounds | `bump` (`impactPlate_heavy_*` + `impactMetal_heavy_*`), body thud under `hitEnergy` (`impactPunch_medium_000-002`) |

**Replaced:**
- Kenney `explosionCrunch_*`: a flat 1.3 s noise block that was in `crash` and `hitEnergy`;
- the Sci-Fi pack's `impactMetal_*` for `bump` and `scrape`;
- `pepSound1` for UI clicks.

The Sci-Fi pack's `impactMetal_*` and `explosionCrunch_*` are still in `assets/raw/` but no longer bundled.

**Mix changes in `js/audio/sound.js`:**
- the random variations of each sound are matched in loudness;
- at most a few copies of one sound play at once (LASER 3);
- rapid-fire shots and hits have capped tails;
- distant sounds are quieter and duller (low-pass);
- crashes are mixed lower.

## Music (instrumental)

The music streams from `assets/music/`; it is not in `assets/audio.js`.
- **Encoding:** `tools/encode-music.js` re-encodes the originals in `assets/raw/music/instrumental/` to stereo MP3: upbeat tracks at 128 kbps, lo-fi tracks at 112 kbps and about 2 dB quieter. It also matches loudness, trims silence and adds short fades. Two long tracks are cut with a 7 s fade-out (Chiptronical at 3:10, Drops of H2O at 3:40). Nothing else is changed.
- **Size:** 23.1 MB in total.
- **Licence evidence** is in `assets/raw/music/licenses/`:
  - ccMixter page text and screenshots (`ccmixter_<id>.txt/.png`), plus the API records for each track and its remix sources (`ccmixter_<id>.json`, `ccmixter_<id>_sources.json`);
  - incompetech track pages (`incompetech_<title>.txt/.png`), the catalogue metadata, and the Licenses, FAQ and Content ID pages;
  - the CC BY 3.0 and CC BY 4.0 legal texts.
- **Content ID:** incompetech's YouTube FAQ says all of Kevin MacLeod's music is on YouTube's Content ID whitelist. The ccMixter tracks are uploads by their artists under CC BY; none is a Pixabay or NCS track.
- **In game:** the "♪ Title – Artist" toast plays when a track starts, and the full attribution lines below are under SETTINGS > MUSIC STYLE > MUSIC CREDITS (`S.musicCredits` in `sound.js`). Keep them in the store listing as well.

| Title (file) | Artist | Licence | Source | Plays |
|---|---|---|---|---|
| Drive (`drive.mp3`) | Alex Beroza feat. cdk & Darryl J | CC BY 3.0 | https://ccmixter.org/files/AlexBeroza/43098 | UPBEAT (races): drum'n'bass rock |
| Rampage (Original RumbleStep Mix) (`rampage.mp3`) | cdk | CC BY 3.0 | https://ccmixter.org/files/cdk/47578 | UPBEAT: electro-rock / dubstep |
| Chiptronical (`chiptronical.mp3`) | Patrick de Arteaga | CC BY 3.0 | https://ccmixter.org/files/PatrickdeArteaga/59795 | UPBEAT: chiptune electro |
| Eighties Action (`eighties_action.mp3`) | Kevin MacLeod | CC BY 4.0 | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100243 | UPBEAT: 80s synth action |
| Exhilarate (`exhilarate.mp3`) | Kevin MacLeod | CC BY 4.0 | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300028 | UPBEAT: electro-rock |
| Funkorama (`funkorama.mp3`) | Kevin MacLeod | CC BY 4.0 | https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100474 | UPBEAT: funk |
| Space Bazooka (`space_bazooka.mp3`) | Kirkoid | CC BY 3.0 | https://ccmixter.org/files/Kirkoid/43005 | LO-FI (menus): chill downtempo |
| Shiro (Kirkoid Mix) (`shiro.mp3`) | Kirkoid | CC BY 3.0 | https://ccmixter.org/files/Kirkoid/43938 | LO-FI: chill downtempo |
| Drops of H2O (The Filtered Water Treatment) (`drops_of_h2o.mp3`) | J.Lang (djlang59) feat. Airtone | CC BY 3.0 | https://ccmixter.org/files/djlang59/37792 | LO-FI: laid-back hip-hop beat |

**Remix sources** (all CC BY 3.0, recorded in the `_sources.json` files):
- Drive uses "Drive (Original RumbleStep Mix)" by cdk, https://ccmixter.org/files/cdk/43076.
- Space Bazooka uses "Space Bouzouki" by doxent, https://ccmixter.org/files/doxent/42265.
- Shiro (Kirkoid Mix) uses "Shiro" by hansatom (Hans Atom), https://ccmixter.org/files/hansatom/33396.
- Drops of H2O uses "H2O instrumental" by airtone, https://ccmixter.org/files/airtone/33469.

**Required attribution:** keep these lines in the game's credits and the store listing.
- "Drive" by Alex Beroza (c) 2013, feat. cdk & Darryl J. Licensed under CC BY 3.0, https://creativecommons.org/licenses/by/3.0/
- "Rampage (Original RumbleStep Mix)" by cdk (c) 2014. Licensed under CC BY 3.0.
- "Chiptronical" by Patrick de Arteaga (c) 2019. Licensed under CC BY 3.0.
- "Eighties Action", "Exhilarate" and "Funkorama" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0 License, http://creativecommons.org/licenses/by/4.0/
- "Space Bazooka" by Kirkoid (c) 2013, using "Space Bouzouki" by doxent. Licensed under CC BY 3.0.
- "Shiro (Kirkoid Mix)" by Kirkoid (c) 2013, using "Shiro" by Hans Atom. Licensed under CC BY 3.0.
- "Drops of H2O (The Filtered Water Treatment)" by J.Lang (c) 2012, feat. Airtone. Licensed under CC BY 3.0.

## Removed in V3.1

The seven vocal songs were removed when the owner asked for instrumental music:
- "Girls Like You" (JeffSpeed68);
- "Paint the Sky" (hansatom);
- "Come Up For Air" (SackJo22);
- "We Gotta Move" (MonkeyBandito, Pixabay);
- "Make Me Feel Alive" (PinLabs, Pixabay);
- "This Beat" (Alex Beroza ft. Donnie Ozone);
- "Strangers To Ourselves" (Donnie Ozone).

Their shipped and original files, and the old `tools/v3audio-songs.js`, are archived in `assets/raw/music/old_songs/`, which is git-ignored. Their licence proofs stay in `assets/raw/music/licenses/`.

## Removed in V3

The motorcycle engine recordings (Freesound #454572, #651750, #119774, and the OpenGameArt "Racing car engine
sound loops") and the Kenney Impact Sounds melee hits (punches, bat/wood, chain/metal, glass) are no longer
bundled.
The V2 instrumental music, "Last Stand Lets Go" (Peachtea, CC0) and "Racing Menu" (Eric Matyas, CC BY 3.0), was
removed when the songs replaced it.

Made in code (no files): wind noise, traffic car horns (unchanged from V2), and the NEBULA hum's tremolo (a
low-frequency gain wobble applied to the recorded hum, not a sound source).
