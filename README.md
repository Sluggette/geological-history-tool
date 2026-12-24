# GeoGlobe

An interactive globe of the last half billion years. Drag it, step through eleven
geological periods from the Cambrian to today and one forecast of the future, and watch the continents travel.
Markers pin fossil beds, forests, ice sheets and tectonic events to the ground they
sit on, and each one describes the place then and what grows there now.

It is a teaching tool. It is written in plain JavaScript and SVG, has no build step
and no runtime dependencies beyond two Google Fonts, and runs from a folder on disk.

## What is in it

- **The globe.** An orthographic sphere whose crust is cut into 396 pieces, moved by a
  published plate model. A slider stops it at any age. Period colours follow
  the International Commission on Stratigraphy timescale, and the page accent follows
  the colour of the current period.
- **Labels on the globe.** Capitals give the name a continent had at the time (Laurentia,
  Gondwana, Pangaea), italics name the oceans of the time (Iapetus, Tethys, Panthalassa),
  and small labels mark modern landmarks on the ground they now occupy: in the Permian,
  "now the Appalachian Mts." sits beside "now the Atlas Mts." in the middle of Pangaea.
  A name is tried on each side of its point; if none is free, the icon stays without it.
  A toggle turns all labels off.
- **Past globes.** Each period has a painted picture of its crust: land, shallow sea and mountains from
  published maps of ancient height, and colour from climate belts and the rock record. They are
  reconstructions, and the page says so. A key under the globe names the colours in use. Where the
  rocks show a region was arid whatever its latitude, it is painted red-brown and labelled so.
- **Temperature.** A chart of global average temperature over 485 million years sits with the slider, with the
  five great extinctions marked on it.
- **Stories.** Nine threads that run across periods: extinctions, temperature, magnetic reversals, the
  joining of the Americas, mountains and plants, breakup and sea life, human origins, coal and cities,
  and the next supercontinent. Each says what is settled and what is argued over.
- **Today's globe.** The present is drawn from measurements, with its real
  coastlines. It has three maps: NASA satellite imagery, natural vegetation (biomes), and land height
  with sea depth. Plate boundaries can be laid over any of them. Its places are listed by region, its
  comparisons carry a small table of figures, and each one writes out its papers under
  "Read the research".
- **Zoom.** Use the + and − buttons or keys, pinch on a touch screen or trackpad, or double-click.
  The plain scroll wheel is left to the page. Zooming in makes room for more landmark names.
- **The timeline** runs down the left of the globe, youngest at the top like a rock column.
- **Sites.** More than seventy clickable places, each with a then/now panel.
- **Animals.** Six to ten animals for each period, spread across sea, fresh water, land and
  air, each with a size comparison, why it matters, and a fossil locality pinned to the crust.
  Clicking one turns the globe to that locality and pulses it. An animal that a site already
  describes links through to it. Silhouettes come from PhyloPic under CC0 or CC BY.
- **Comparisons.** Pairs and sets of places that look alike, sorted into *inherited*
  (alike because they were once joined, such as the Dwyka, Itararé and Talchir glacial
  beds) and *convergent* (alike for other reasons, such as the Atacama and the Namib).
  Each one turns the globe to the places involved and pulses them. Inherited places
  stay marked as you move through the timeline, so you can watch them separate.
- **Layers.** Two stratigraphic columns, the Grand Canyon with the Grand Staircase and
  southern England from Somerset to Dover, drawn in the same colours as the timeline.
  Click a layer to see where that ground was when the rock was laid down.
  Unconformities are drawn as wavy breaks.
- **Glossary.** Technical words explain themselves in place. The first appearance of a term
  in a panel gets a dotted underline; hover, focus or click it for a plain definition and its
  sources. A second click or Escape closes it.
- **Rock record.** Each period's fact list ends with the kind of rock typically being
  laid down at the time and where to see it.

## Run it locally

Open `index.html` in a browser. That is all.

The scripts are ordinary `<script>` tags loaded in order, not ES modules, so the page
works from `file://` as well as from a web server.

## Tests

```
npm install
npm test
```

`test/smoke.js` loads the page in jsdom and checks that the crust has geometry in
every period, markers exist, the globe labels appear, every panel mode renders, the comparisons, columns and stories
drive the globe, sites stand where the plate model puts them, and every citation points at a listed source.
`node test/smoke.js --reduced` runs the same checks with `prefers-reduced-motion` set.
jsdom is a devDependency only; nothing from `node_modules` is used by the site.

## Layout

```
index.html          page structure
css/globe.css       all styles
js/geometry.js      spherical maths, icon drawings (ICONS)
js/plates.js        PLATE_MODEL: pieces of crust and their rotations (generated)
js/motion.js        MOTION: where a piece of ground was at a given age
js/data.js          PERIODS, COMPARISONS, COLUMNS, LANDMARKS, PERIOD_LABELS: all content
js/today.js         TODAY_VIEWS, TODAY_SITES, TODAY_COMPARISONS, TODAY_LANDMARKS: content for the present only
js/today-shapes.js  COAST, BOUNDARIES: today's coastline and plate boundaries (generated)
js/stories.js       STORIES, EXTINCTIONS, and the future period
js/climate.js       CLIMATE: global temperature by age (generated)
js/earth.js         EARTH: draws the globe, today from imagery and the past from painted crust, with WebGL 2
img/today/          the three map images, as scripts holding data URIs (generated)
img/past/           the painted crust of each period, and the map of crust pieces (generated)
tools/build-textures.py   makes today's images and shapes from public data
tools/build-plates.py     makes js/plates.js and img/past/pieces.js from the plate model
tools/paint-past.py       paints img/past/ from ancient height maps and tools/paint-rules.json
js/terrain.js       COVER, LOOKS: the colour key of each past globe, and its sources
js/animals.js       ANIMALS: the animals of each period
js/glossary.js      GLOSSARY: the terms defined in place
js/sources.js       SOURCES: every reference, numbered; SILHOUETTES: image credits
js/app.js           runtime: drawing, camera, panel modes, controls
sources.html        the numbered reference list (rendered by js/sources-page.js)
test/smoke.js       jsdom smoke test
test/links.js       checks that every source link resolves (npm run links; needs the network)
.github/workflows/pages.yml   test, then deploy the repo root to GitHub Pages
```

## How the reconstruction works

Two published models do the work, and nothing is placed by eye.

**Where the crust was** comes from Merdith and others (2021): 396 pieces of crust, riding on 237 rotations stored
every ten million years back to 540 Ma. `MOTION.where(place, age)` joins them
and averages over up to ten million years on each side, so that plates do not change speed with a jolt at each step. The
average narrows to nothing at the age of each period, which stands exactly where the model puts it; between periods it
moves the ground by up to about 4 degrees. A trip is paced by how far the ground travels. The future comes
from the rotations of the PALEOMAP model, which closes the Atlantic. `tools/build-plates.py` packs both.

**What it looked like** comes from the PaleoDEM height maps of Scotese and Wright (2018), one for each period.
That model puts some ground in a different place from the first, so `tools/paint-past.py` works on *today's* map:
for each pixel it asks where the height model puts that ground, reads the height there, and stores the result at
the modern position. The globe then carries the picture with the crust. Climate belts are set by the latitude at
which this globe draws the ground. Fine texture, below about 50 kilometres, is borrowed from today's relief.

Sites, comparison places and column locations are given in modern coordinates and carried by the same
rotations, which is why a fossil bed drifts with the ground it sits in.

**Reconstructions differ**, and more so the further back you go. Before about 200 million years ago there is no
surviving ocean floor to measure, and models rest on paleomagnetism, which gives latitude but not longitude, and
on matching rocks and fossils. This globe is not a source for distances or for plate boundaries.

Without WebGL 2 the past is drawn as plain outlines of the crust, and today's globe is drawn in software.

## Adding content

All content lives in `js/data.js`. Prose follows the voice guide in
`.claude/skills/geological-writing-voice/SKILL.md`, which Claude Code also loads as a skill
in this project, and the smoke test checks its mechanical rules.

### A site

Add an object to the `sites` array of a period. Coordinates are **modern** longitude
and latitude; the plate model carries the site to where it was.

```js
{ lon:-116.5, lat:51.4,        // modern position, degrees; west and south negative
  cat:"fossil",                // fossil | forest | event | ice | sea  (marker colour)
  title:"Burgess Shale",
  sub:"508 million years old",
  body:"One paragraph.",
  then:{ where:"Equatorial sea floor", icon:"reef", text:"One or two sentences." },
  now: { where:"Yoho National Park, British Columbia", icon:"conifer", text:"..." } }
```

`icon` is a key of `ICONS` in `js/geometry.js`: `bare microbe moss lycopod fern conifer
cycad broadleaf palm grass scrub dune ice tundra taiga sea reef volcano city swamp`.

### A period field

Each period has `id`, `name`, `ma`, `span`, `colour` (ICS), `accent`, `view`
(the camera's starting longitude and latitude), `headline`, `body`, `facts`,
`strata` (the "Rock record" sentence), `end` (when it ended, in Ma), `ice` and `sites`. A new `ma` also needs
a painted globe, from `tools/paint-past.py`.

### A landmark or a label

```js
// LANDMARKS: a modern feature. `name` reads after the word "now".
{ lon:-82.5, lat:35.8, kind:"mountain", name:"the Appalachian Mts." }
//   kind: mountain | forest | desert | ice | region | city   (the small icon)

// PERIOD_LABELS[periodId].lands: what a continent was called then
{ lon:20, lat:5, text:"Gondwana" }

// PERIOD_LABELS[periodId].oceans: fixed at [lon, lat] in that period's globe
{ at:[66, 5], text:"Paleo-Tethys" }
```

A place may carry `on`, a plate number of the 2021 model, where the nearest piece of today's map is the wrong
ground to ride on, as for sea floor that is younger than the site.

Landmarks earlier in the list win when labels collide, and the first `LANDMARK_TOP`
are always placed first. `npm test` checks that every ocean label sits over open water.

### The painted globes

`tools/paint-rules.json` holds the climate belts, the ground that the rocks show was arid (with the evidence),
and the ranges and seas that the height maps miss. Shapes are lists of modern `[lon, lat]`. After a change, run
`tools/paint-past.py` for the periods it touches. `js/terrain.js` holds the colour key and the sources.

### A story

Add an entry to `STORIES` in `js/stories.js`: `title`, `sub`, `body`, `steps` (each takes the globe to an `age` and
marks `places`), `sure` (what is settled and what is argued over) and `sources`.

### Today

Sites, comparisons and labels for the present go in `js/today.js`. A site there also has a `region`
from `REGIONS`. A comparison can have a table, with one column for each of its places in order:

```js
table:{ cols:["Tibet","Altiplano"], rows:[["Average height", "5,023 m", "3,650 m"], ...] }
```

The map images are built once and committed. To change them, follow the notes at the top of
`tools/build-textures.py`. They are stored as data URIs because a page opened from a folder may not
read the pixels of an image file beside it.

### An animal

Add an entry to `ANIMALS[<period id>]` in `js/animals.js`.

```js
{ genus:"Dunkleosteus", group:"armoured fish",   // shown as "Dunkleosteus (armoured fish)"
  habitat:"marine",                              // marine | freshwater | land | air
  environment:"One sentence on where it lived.",
  size:"A comparison a reader can picture, with the measurement.",
  matters:"One sentence on why it matters for this period.",
  lon:-81.7, lat:41.4,              // a well-known locality, modern coordinates
  place:"Cleveland Shale, northeast Ohio",
  site:null,                                     // title of a site in the same period, or null
  img:null,                                      // "img/animals/<genus>.svg", or null for a habitat icon
  sources:[7, 8] }
```

A silhouette may be used only if PhyloPic gives it as CC0 or CC BY. Save the SVG under
`img/animals/` and add a line to `SILHOUETTES` in `js/sources.js` recording the licence,
the contributor and the image page. `npm test` checks that every file referenced exists
and is credited.

### A glossary term

Add an entry to `GLOSSARY` in `js/glossary.js`.

```js
"cyclothem": {
  def:"A repeating stack of sandstone, shale, seatearth and coal, produced as sea level rose and fell.",
  also:["cyclothemic"],          // optional; the term and its simple plural are matched anyway
  sources:[220] }
```

The renderer marks the first appearance of each term in a panel and nowhere else, so a term
must be spelled in the prose the way it is spelled here. Keep a definition free of other
jargon. Static prose outside the panels is marked too if its element carries `data-gloss`.
`npm test` fails if a term never appears in the prose, or if it cites a source that does not
exist.

### A comparison

```js
{ id:"mesosaurus",
  group:"inherited",           // inherited | convergent
  period:"per",                // the period id that shows it best
  title:"Mesosaurus",
  body:"Two or three sentences.",
  places:[
    { lon:-50.5, lat:-25.5, label:"Irati Formation, Brazil", short:"Brazil" },
    { lon:18.5,  lat:-26.5, label:"Whitehill Formation, Namibia", short:"Namibia" }
  ] }
```

`label` appears in the panel and `short` on the globe. A place can carry its own
`period` when the two halves of a comparison belong to different times (see the
Sahara and Antarctica entry); the globe then shows them one after the other.

### A column layer

Layers run **bottom to top**.

```js
{ name:"Coconino Sandstone",
  age:"Permian",               // label shown under the name
  period:"per",                // period id; null if older than the timeline
  to:"tri",                    // optional: unit spans into a younger period
  lith:"sandstone",            // sandstone shale limestone chalk coal mixed crystalline till
  m:100,                       // metres, used for drawing; null draws a fixed block
  env:"One sentence on the environment.",
  thick:"About 100 m" }

{ gap:true, name:"Great Unconformity", age:"Precambrian to Cambrian",
  period:null, note:"About 1.2 billion years missing", env:"One or two sentences." }

{ marker:true, name:"Canyon rim", note:"A labelled line with no thickness." }
```

Thickness is drawn at 0.3 pixels per metre. Thin layers are held to a height that fits
their label, and anything over 500 m is cut short and marked with a zigzag.

## Sources

Every site, animal, comparison, rock layer and period carries `sources:[12, 34]`, a list of
entry numbers from `js/sources.js`. The panel shows them as a "Sources" line, and each
number links to its entry on `sources.html`. To cite something new, append an entry to
`SOURCES` with the next unused number (numbers are never reused), and `lang` if it is not in English, then add that number to
the item. `npm test` fails if an item cites a number that does not exist, and
`npm run links` checks that every link still resolves.

[CORRECTIONS.md](CORRECTIONS.md) records every claim that was changed or removed during the
sourcing pass, and what is still unsettled.

The sourcing rules are: peer-reviewed papers and monographs first; then geological surveys,
museums, park services and universities; science press for framing only and never as the
sole source for a number. No encyclopaedias, blogs, content farms or dealers. A claim that
cannot be traced to the first two kinds of source is removed.

## Accessibility

Markers, layers and places are keyboard reachable, and the globe turns with the arrow
keys. With `prefers-reduced-motion` the globe does not auto-spin, period changes and
camera moves are instant, and the location pulse is a static ring.

## Caveats

- Past globes are reconstructions. Their height maps have cells of about 11 kilometres, and the shapes of
  modern coastlines still show in them, because the model works with the crust that survives.
- Plate and height come from two different models. Reading one through the other keeps the pictures on the right
  ground, but a sea or range can still sit a little off.
- The satellite map leaves out floating sea ice. Beyond 85 degrees north the sea floor is smoothed,
  because the elevation tiles stop there.
- Biomes are the natural vegetation of a region, so farmland and cities do not appear.
- Each period is shown at a single moment (for example the Carboniferous at 310 Ma),
  so a rock unit from early or late in a period is shown on a globe that is some
  tens of millions of years off.
- Layer thicknesses are approximate and vary from place to place. The columns are
  composites: no single cliff shows every layer.
- Ice sheets are drawn as simple circles.
- Past climates are drawn as belts of latitude, which ignores rain shadows, monsoons and the distance from the
  sea. `arid` in `tools/paint-rules.json` corrects the belts where the rock record is clear, and only there.
- Each period is painted at one age. Between two ages the ground moves but the paintings only fade across.
- The future globe is one forecast among several.

## Credits

Concept, research and text by Julia Tetrud. Period colours are those of the
International Commission on Stratigraphy's International Chronostratigraphic Chart.
Typefaces are Newsreader and IBM Plex Sans, served by Google Fonts under the SIL Open
Font License. Satellite imagery is NASA Earth Observatory's Blue Marble Next Generation (Stöckli et al. 2005). Biomes are
from Ecoregions 2017 (Dinerstein et al. 2017, CC BY 4.0). Sea depth is from ETOPO1 and land height from the
Terrain Tiles on AWS. Plate boundaries are from Bird (2003), digitised by Hugo Ahlenius, Nordpil (ODC-By 1.0).
Coastlines, rivers and lakes are from Natural Earth (public domain). Past plate motion is from Merdith et al. (2021,
CC BY 4.0), future motion from the PALEOMAP rotations, ancient heights from the PaleoDEMs of Scotese and Wright (2018, CC BY 4.0),
and global temperature from PhanDA (Judd et al. 2024, CC BY 4.0). The refactor into a repository and the Comparisons and Layers features
were built with Claude Code.

## Licence

Code is released under the **MIT License**. Content, meaning the texts, the
comparisons and columns, and the icon drawings, is
released under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.
See [LICENSE](LICENSE).
