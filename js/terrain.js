/* ===================== terrain =====================
   What the land is coloured with. Everything here is schematic.

   BIOMES       colour and legend name for each kind of ground.
   BELTS        for each past period, climate belts by latitude, south to
                north: [from, to, biome]. They are fixed to the globe, so a
                continent changes colour as it drifts through them. Before the
                Devonian land plants were small and sparse, and the land stays bare.
   ARID_OVERRIDES  for a past period, regions that the rock record shows were
                arid whatever latitude they sat at. They are painted over the
                belts in their own colour, and the key says where they come from.
   RANGES       mountain belts, pinned to a plate, drawn from the period in
                which they rose (`from`) until they were worn down (`to`).
   SEAS         shallow seas that flooded a continent's interior in a period.

   Today has none of this: js/earth.js draws it from imagery and measured maps.

   Shapes are clipped to the coastline, so they can overrun it freely.        */

const BIOMES = {
  bare:    { colour:"#C9A97B", name:"Bare rock, no forests yet" },
  frost:   { colour:"#B4AE9F", name:"Cold bare ground" },
  desert:  { colour:"#E2BA68", name:"Desert" },
  scrub:   { colour:"#B3B170", name:"Seasonally dry, open growth" },
  forestT: { colour:"#4A8A48", name:"Tropical forest" },
  forestW: { colour:"#73A25A", name:"Temperate forest" },
  forestC: { colour:"#4C7C68", name:"Cool and polar forest" },
  tundra:  { colour:"#A2A88E", name:"Tundra and high plateau" },
  /* not a belt: painted from ARID_OVERRIDES, in the colour of a red bed */
  aridRock:{ colour:"#D6905A", name:"Arid, from the rock record" }
};
const SEA_COLOUR = "#4E96B3";

const BELTS = {
  cam: [[-90, 90, "bare"]],
  ord: [[-90, -55, "frost"], [-55, 90, "bare"]],
  sil: [[-90, -60, "frost"], [-60, 90, "bare"]],
  dev: [[-90, -60, "frost"], [-60, -32, "scrub"], [-32, -15, "desert"], [-15, 12, "forestT"],
        [12, 32, "desert"], [32, 60, "scrub"], [60, 90, "frost"]],
  car: [[-90, -45, "tundra"], [-45, -30, "scrub"], [-30, -15, "desert"], [-15, 15, "forestT"],
        [15, 32, "desert"], [32, 70, "forestC"], [70, 90, "tundra"]],
  per: [[-90, -38, "forestC"], [-38, -8, "desert"], [-8, 8, "scrub"], [8, 38, "desert"],
        [38, 70, "forestC"], [70, 90, "tundra"]],
  tri: [[-90, -65, "forestC"], [-65, -40, "forestW"], [-40, -18, "desert"], [-18, 18, "scrub"],
        [18, 40, "desert"], [40, 65, "forestW"], [65, 90, "forestC"]],
  jur: [[-90, -65, "forestC"], [-65, -36, "forestW"], [-36, -12, "desert"], [-12, 12, "scrub"],
        [12, 36, "desert"], [36, 65, "forestW"], [65, 90, "forestC"]],
  cre: [[-90, -60, "forestC"], [-60, -30, "forestW"], [-30, -15, "desert"], [-15, 15, "forestT"],
        [15, 30, "desert"], [30, 60, "forestW"], [60, 90, "forestC"]],
  pgn: [[-90, -65, "forestC"], [-65, -33, "forestW"], [-33, -25, "desert"], [-25, 25, "forestT"],
        [25, 33, "desert"], [33, 65, "forestW"], [65, 90, "forestC"]]
};

/* Each entry names its evidence in `source`, which is for maintainers and is
   not shown. Shapes are modern [lon, lat] pinned to a plate. */
const ARID_OVERRIDES = {
  ord: [
    { plate:"AFR", name:"North Africa, polar desert at the ice margin",
      source:"Hirnantian tillites and glacial pavements from Mauritania to Libya; outwash sands beyond them",
      pts:[[-17,12],[-17,21],[-12,28],[-4,35],[10,37],[20,32],[30,31],[35,24],[39,15],[43,11],[40,2],[30,-3],[18,-5],[9,-1],[3,5],[-5,4.5],[-13,8]] },
    { plate:"AFR", name:"Arabia, polar desert at the ice margin",
      source:"Late Ordovician glacial valleys of the Sarah Formation, Saudi Arabia",
      pts:[[35,29],[38,22],[43,13],[50,13],[56,18],[59,23],[57,25],[48,29],[41,31]] }
  ],
  dev: [
    { plate:"EUR", name:"Old Red Sandstone continent, Britain",
      source:"Old Red Sandstone: red river, lake and dune sandstones; Rhynie at about 25 degrees south, arid to semi-arid",
      pts:[[-7,50],[-2,50.5],[1.5,52],[-1,58.5],[-5.5,58.5],[-7,55],[-10,54],[-9,51]] },
    { plate:"EUR", name:"Old Red Sandstone continent, Scandinavia",
      source:"Old Red Sandstone basins of western Norway and the Baltic",
      pts:[[4,58],[10,57],[18,56],[30,58],[34,64],[30,70],[20,70],[12,66],[5,62]] },
    { plate:"NAM", name:"Old Red Sandstone continent, eastern North America",
      source:"Catskill Delta red beds, from the Appalachian basin to the Maritimes",
      pts:[[-84,36],[-76,36],[-68,43],[-58,47],[-56,52],[-64,52],[-74,47],[-82,43]] },
    { plate:"NAM", name:"Old Red Sandstone continent, East Greenland",
      source:"Devonian red beds of East Greenland",
      pts:[[-30,69],[-21,70],[-19,75],[-26,78],[-30,74]] }
  ],
  per: [
    { plate:"NAM", name:"Pangaean sand sea, American southwest",
      source:"Coconino, De Chelly and Cedar Mesa dune sandstones",
      pts:[[-118,42],[-104,42],[-100,34],[-104,29],[-112,30],[-117,34]] },
    { plate:"EUR", name:"Pangaean sand sea, Britain and Germany",
      source:"Penrith Sandstone and Rotliegend dune sandstones; Zechstein salt",
      pts:[[-7,50],[0,49],[8,48],[15,49.5],[16,54],[8,56],[0,58],[-6,58],[-8,54]] }
  ],
  tri: [
    { plate:"EUR", name:"Pangaean interior, Britain and Germany",
      source:"Sherwood Sandstone, Buntsandstein and the salt of the Mercia Mudstone",
      pts:[[-7,50],[0,49],[8,48],[15,49.5],[16,54],[8,56],[0,58],[-6,58],[-8,54]] }
  ]
};

/* from / to are PERIODS ids, inclusive; `to` defaults to the last period before today */
const RANGES = [
  { plate:"NAM", name:"Appalachians",        from:"ord", pts:[[-86,33.5],[-82.5,35.8],[-79,38.5],[-76,41],[-73,43.5],[-69,46],[-65,48]] },
  { plate:"EUR", name:"Caledonides, Scotland", from:"sil", pts:[[-5.5,56.3],[-4,58]] },
  { plate:"EUR", name:"Caledonides, Norway", from:"sil", pts:[[6,59],[8,62],[13,66],[18,69]] },
  { plate:"NAM", name:"Caledonides, Greenland", from:"sil", pts:[[-24,70],[-22,74],[-22,78]] },
  { plate:"EUR", name:"Variscan mountains",  from:"car", to:"jur", pts:[[-8,43],[-3,45.5],[3,46],[8,48.5],[13,50.5],[17,50]] },
  { plate:"AFR", name:"Mauritanides",        from:"car", to:"tri", pts:[[-15,17],[-13,23],[-10,28]] },
  { plate:"SIB", name:"Urals",               from:"per", pts:[[58,51],[59,56],[60,61],[62,65],[66,68]] },
  { plate:"AFR", name:"Cape Fold Belt",      from:"per", pts:[[18.5,-32.5],[20,-33.7],[24,-33.6],[27,-33]] },
  { plate:"AUS", name:"Great Dividing Range", from:"cre", pts:[[145,-17],[147,-22],[150,-27],[151,-31],[149,-35],[146.5,-37.5]] },
  { plate:"SAM", name:"Andes",               from:"cre", pts:[[-72,9],[-77,1],[-78,-6],[-75,-13],[-69,-18],[-68.5,-24],[-70,-32],[-71,-40],[-73,-48],[-70,-54]] },
  { plate:"NAM", name:"Rocky Mountains",     from:"cre", pts:[[-135,62],[-128,57],[-120,52],[-114,47],[-110,43],[-106,39],[-105.5,35]] },
  { plate:"NAM", name:"Sierra Nevada",       from:"cre", pts:[[-122,41],[-120,38.5],[-118,35.5]] },
  { plate:"AFR", name:"Drakensberg",         from:"cre", pts:[[28,-31],[29.5,-29],[30.5,-25.5]] },
  { plate:"SIB", name:"Verkhoyansk Range",   from:"cre", pts:[[128,64],[130,67],[133,70]] },
  { plate:"IND", name:"Himalaya",            from:"pgn", pts:[[73,34],[77,32],[81,30],[85,28.2],[89,27.6],[93,28],[96,28.5]] },
  { plate:"CHI", name:"Kunlun",              from:"pgn", pts:[[78,36],[85,35.5],[92,35],[100,35]] },
  { plate:"CHI", name:"Tian Shan",           from:"pgn", pts:[[78,41.5],[82,42],[88,43]] },
  { plate:"EUR", name:"Alps",                from:"pgn", pts:[[6,44.5],[8,46],[11,47],[14.5,47.2]] },
  { plate:"EUR", name:"Pyrenees",            from:"pgn", pts:[[-1.8,43],[0.5,42.7],[3,42.5]] },
  { plate:"EUR", name:"Caucasus",            from:"pgn", pts:[[38,44],[42,43],[46,41.5]] },
  { plate:"AFR", name:"Atlas",               from:"pgn", pts:[[-9,30.5],[-5,32],[0,34],[6,35.5],[10,36]] },
  { plate:"NAM", name:"Sierra Madre",        from:"pgn", pts:[[-108,29],[-105,24],[-101,19.5]] },
  { plate:"ANT", name:"Transantarctic Mountains", from:"pgn", pts:[[162,-72],[160,-77],[165,-82],[180,-85]] },
];

const SEAS = {
  cam: [
    { plate:"NAM", name:"Sea over Laurentia", pts:[[-125,52],[-115,35],[-100,30],[-88,32],[-82,38],[-78,45],[-85,52],[-100,58],[-118,60]] },
    { plate:"SIB", name:"Sea over Siberia",   pts:[[90,58],[110,56],[125,60],[120,68],[100,70],[88,65]] },
    { plate:"AUS", name:"Sea over Australia", pts:[[125,-18],[138,-16],[140,-28],[135,-32],[128,-28]] }
  ],
  ord: [
    { plate:"NAM", name:"Sea over Laurentia", pts:[[-125,52],[-115,35],[-100,30],[-88,32],[-82,38],[-78,45],[-85,52],[-100,58],[-118,60]] },
    { plate:"EUR", name:"Sea over Baltica",   pts:[[10,56],[20,55],[32,56],[40,60],[30,62],[18,60]] },
    { plate:"SIB", name:"Sea over Siberia",   pts:[[90,58],[110,56],[125,60],[120,68],[100,70],[88,65]] }
  ],
  sil: [
    { plate:"NAM", name:"Sea over Laurentia", pts:[[-120,50],[-112,36],[-100,31],[-88,33],[-83,40],[-88,50],[-104,57]] },
    { plate:"EUR", name:"Sea over Baltica",   pts:[[10,56],[20,55],[32,56],[40,60],[30,62],[18,60]] }
  ],
  dev: [
    { plate:"NAM", name:"Kaskaskia Sea",      pts:[[-120,55],[-112,40],[-100,35],[-90,37],[-84,42],[-90,50],[-105,58]] },
    { plate:"EUR", name:"Sea over the Russian Platform", pts:[[30,50],[45,50],[50,58],[40,62],[30,58]] }
  ],
  car: [
    { plate:"NAM", name:"Midcontinent sea",   pts:[[-115,45],[-108,35],[-98,32],[-92,38],[-98,45]] },
    { plate:"EUR", name:"Sea over the Russian Platform", pts:[[30,50],[45,50],[50,58],[40,62],[30,58]] }
  ],
  per: [
    { plate:"EUR", name:"Zechstein Sea",      pts:[[-2,54],[5,52],[14,52],[20,54],[12,57],[3,57]] },
    { plate:"NAM", name:"Permian Basin sea",  pts:[[-106,34],[-101,30.5],[-99,33],[-103,36]] }
  ],
  tri: [
    { plate:"EUR", name:"Muschelkalk Sea",    pts:[[4,48],[12,48],[18,51],[10,53],[5,51]] }
  ],
  jur: [
    { plate:"EUR", name:"Sea over Europe",    pts:[[-5,44],[5,43.5],[16,45],[28,46],[36,50],[30,56],[14,56],[4,58],[-3,55],[-5,50]] },
    { plate:"NAM", name:"Sundance Sea",       pts:[[-125,62],[-115,50],[-108,42],[-104,44],[-110,55],[-118,64]] }
  ],
  cre: [
    { plate:"NAM", name:"Western Interior Seaway", pts:[[-128,69],[-112,55],[-106,45],[-104,35],[-99,28],[-94,29],[-96,40],[-98,50],[-105,60],[-115,68]] },
    { plate:"EUR", name:"Chalk sea",          pts:[[-5,44],[5,43.5],[16,45],[28,46],[38,50],[32,57],[14,57],[4,59],[-4,56],[-6,50]] },
    { plate:"AFR", name:"Trans-Saharan Seaway", pts:[[-2,33],[8,34],[12,28],[8,18],[6,8],[2,7],[3,18],[0,26]] },
    { plate:"AUS", name:"Eromanga Sea",       pts:[[138,-18],[145,-20],[146,-28],[140,-30],[135,-26]] }
  ],
  pgn: [
    { plate:"EUR", name:"North Sea and Paris basins", pts:[[-1,51],[3,49],[8,52],[14,53.5],[10,55],[2,53]] },
    { plate:"SIB", name:"West Siberian Sea",  pts:[[62,54],[72,54],[78,62],[72,70],[64,68]] },
    { plate:"NAM", name:"Mississippi Embayment", pts:[[-98,29],[-90,30],[-88,35],[-91,37],[-95,33]] }
  ],
  now: []
};
