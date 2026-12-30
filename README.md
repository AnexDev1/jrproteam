# JR Pro Cycling Team website

A static site (Astro) with a 3D bike and a 3D model of the real Dire Dawa to Kulubi road (three.js).

## Run it

    npm install
    npm run dev        # http://localhost:4321, updates as you edit
    npm run build      # writes the finished site to dist/
    npm run preview    # serves dist/ at http://localhost:4321

Needs Node 22.23.4 or newer.

## Change things

| What | Where |
| --- | --- |
| All text, English and Amharic | `src/data/content.js` |
| Phone, email, social links, partners | `site` at the top of `src/data/content.js` |
| Photos | `src/assets/` (keep the file name to swap a picture) |
| Colours | the first lines of `src/styles/site.css` |
| Bike shape and paint | `src/three/bike.js` |
| Camera moves | `poses` in `src/three/stage.js` |
| Share image, icons, no-3D bike picture | `public/` |

Page addresses match the old site, so existing links keep working.

## Put it online

Live at https://anexdev1.github.io/jrproteam/ (GitHub Pages). Every push to `main` builds the site and puts it online in a minute or two: see `.github/workflows/deploy.yml`.

To move it to jrprocyclingteam.com, change `build:pages` to `build` in that workflow (which drops the `/jrproteam` folder from every address), then set the domain under Settings, Pages.

The contact form opens the visitor's own email app with the message filled in, addressed to the team. No form service or account is involved.

## Take it for a spin (the rideable bike)

- `src/scripts/ride.js`: hold to pedal, shift, coast. Speed is cadence x gear ratio x wheel size, with drag and rolling resistance. Sound is off until a visitor turns it on.
- `src/scripts/hub.js` and `public/hub-sound.bin`: the sound, cut from two real recordings. Pedalling plays the chain and the wheel. Coasting plays single pawl clicks, 36 to a turn, at the true wheel speed.
- `src/three/drivetrain.js`: 52-36 rings, a 12-speed 11-34 cassette and 114 links. The chain path and the derailleur angle are solved for every gear.
- `src/three/gears.js`: tooth counts, shared by both.

## Photo pairs (home page)
`src/components/Reel.astro` lists the pairs, their words and how each photo is framed. Words and descriptions are under `reel` in `src/data/content.js`.

## 3D jersey
- `src/three/jersey.js`: the print, fabric, seams, zip and collar, redrawn from the team photos. Swap in official artwork when the partners send it.
- `src/three/kit.js`: `SPOTS` says where each partner is printed and the best angle to show it. The third value of each partner in `site.partners` links a name to its spot.
- `scripts/bake-jersey.mjs`: shapes and drapes the cloth into `public/jersey.bin` (about 12 seconds). Only needed if you change the cut.

## Paint shop (bike colour and saved picture)
The colours are in `src/components/Sponsor.astro`, the picture is drawn in `src/scripts/paintshop.js`. Colours only change the front half of the frame, as on the real bike; the back stays black. The lettering on the bike is in `src/three/marks.js`, redrawn from photos.

## Studio light
`public/studio-light.bin` is the studio's reflections, worked out once and saved. If you change the lamps in `studioEnv()` in `src/three/stage.js`, this file no longer matches: delete it and the site makes the light on each visit instead (slower to start).

## Credits

Bike sound: "Bike, back wheel coasting" by SpliceSound (https://freesound.org/people/SpliceSound/sounds/218302/) and "Bike freewheel 1" by donkpow (https://freesound.org/people/donkpow/sounds/161966/), both CC0. Elevation: AWS Terrain Tiles. Road: © OpenStreetMap contributors (ODbL). That licence asks for a visible credit wherever the map is shown, so keep the small "© OpenStreetMap" at the foot of the climb scene (or remove the climb with it). Fonts: Anybody, Instrument Sans, Noto Sans Ethiopic (SIL OFL). Libraries: Astro, three.js, Lenis (MIT), GSAP (free standard licence).
