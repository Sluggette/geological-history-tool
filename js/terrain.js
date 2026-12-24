/* ===================== the painted ground =====================
   What the colours of the past and future mean, and what each picture rests on.
   The pictures themselves are built by tools/paint-past.py from the rules in
   tools/paint-rules.json, and js/earth.js draws them.

   COVER   a colour and a name for each kind of ground
   LOOKS   for each period, the ground its picture uses, a note, and sources   */

const COVER = {
  bare:    { colour:"#a48a6b", name:"Bare rock, no forests yet" },
  frost:   { colour:"#93897b", name:"Cold bare ground" },
  desert:  { colour:"#d2ab72", name:"Desert" },
  scrub:   { colour:"#a19a5e", name:"Seasonally dry, open growth" },
  forestT: { colour:"#2f5c30", name:"Tropical forest" },
  forestW: { colour:"#4f7340", name:"Temperate forest" },
  forestC: { colour:"#3b5d4b", name:"Cool and polar forest" },
  tundra:  { colour:"#868a72", name:"Tundra and high plateau" },
  aridRock:{ colour:"#b9754a", name:"Arid, from the rock record" },
  shallow: { colour:"#4793b0", name:"Shallow sea over the continent" },
  ice:     { colour:"#e8f1f6", name:"Ice sheet" }
};
const LOOKS = {
  cam:{ key:["bare", "shallow"], sources:[284,566,567,282],
        note:"Heights and flooded land follow a published model of ancient relief. No plants grew on land, so the ground is bare." },
  ord:{ key:["bare", "frost", "aridRock", "ice", "shallow"], sources:[284,566,567,302,303],
        note:"The ice sheet is drawn at its Late Ordovician size, centred on the Sahara." },
  sil:{ key:["bare", "frost", "shallow"], sources:[284,566,567,282],
        note:"The first plants with stems were centimetres tall and too sparse to colour the land." },
  dev:{ key:["forestT", "scrub", "desert", "aridRock", "frost", "shallow"], sources:[284,566,567,289,354],
        note:"Plant cover follows climate belts by latitude. Red ground is the Old Red Sandstone, which the rock shows was dry." },
  car:{ key:["forestT", "desert", "scrub", "forestC", "tundra", "ice", "shallow"], sources:[284,566,567,289,298],
        note:"Coal forest along the equator and ice over the south. The ice came and went; it is drawn at one of its larger sizes." },
  per:{ key:["forestC", "scrub", "desert", "aridRock", "tundra", "shallow"], sources:[284,566,567,293,297],
        note:"Plant cover follows climate belts mapped from fossil floras. Red ground marks dune sandstones and salt." },
  tri:{ key:["forestC", "forestW", "scrub", "desert", "aridRock", "shallow"], sources:[284,566,567,296,297],
        note:"Plant cover follows climate belts, with wide deserts on both sides of the equator and forest to the poles." },
  jur:{ key:["forestC", "forestW", "scrub", "desert", "shallow"], sources:[284,566,567,294,295],
        note:"Plant cover follows climate belts mapped from fossil floras. Grass did not exist, so the green is conifer, cycad and fern." },
  cre:{ key:["forestT", "forestW", "forestC", "desert", "shallow"], sources:[284,566,567,295,289],
        note:"Seas stood high and flooded Europe, North Africa and the middle of North America." },
  pgn:{ key:["forestT", "forestW", "forestC", "desert", "shallow"], sources:[284,566,567,299,300],
        note:"Forest reached both polar regions in the warm early Eocene." },
  fut:{ key:["forestT", "scrub", "desert", "forestW", "shallow"], sources:[283,569,570],
        note:"The positions follow one forecast. Today's hills and coasts are kept so that you can find your way, and the deserts follow the climate model in outline." }
};
