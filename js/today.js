/* ===================== today's globe =====================
   Everything that belongs to the present and to no other period: the map views,
   places to explore, comparisons with a table of figures, and labels. Loaded
   after data.js, which it adds to. The imagery itself is in img/today and is
   built by tools/build-textures.py; js/earth.js draws it.

   A site here has the same shape as a site in data.js, plus `region`, which
   groups the list in the panel. Its `then` is the past in general, not one date.
   `plate` is needed by the shared code; today every plate sits at home, so any
   plate puts a marker at its plain modern longitude and latitude.             */

const REGIONS = ["Asia", "Africa", "Europe", "The Americas", "Australia and the Pacific", "Antarctica"];

/* the maps the globe can wear today: `key` is the colour key under the globe */
const TODAY_VIEWS = [
  { id:"satellite", name:"Satellite", title:"Seen from space", sources:[516,517],
    note:"Cloud-free NASA imagery from 2004. The sea is coloured by the depth of its floor, and floating sea ice is left out.",
    key:[["#0c2646","Deep ocean floor"], ["#4a97b4","Shallow shelf"]] },
  { id:"biomes", name:"Biomes", title:"What grows where", sources:[518],
    note:"The natural vegetation of each region, before farms and cities.",
    key:[["#2f7d3c","Tropical moist forest"], ["#8fa84a","Tropical dry forest"], ["#5f9a6b","Tropical conifer forest"],
         ["#6aa558","Temperate broadleaf forest"], ["#3f8068","Temperate conifer forest"], ["#3c6b62","Boreal forest"],
         ["#cdb455","Savanna"], ["#d8cf86","Temperate grassland"], ["#6fb0a8","Flooded grassland"],
         ["#a68f6d","Mountain grassland"], ["#a9b4a0","Tundra"], ["#b8763f","Mediterranean scrub"],
         ["#e6c68a","Desert"], ["#b04f7a","Mangrove"], ["#eef4f7","Rock and ice"]] },
  { id:"relief", name:"Relief", title:"Height and depth", sources:[517,519],
    note:"Heights are exaggerated in the shading. Look for the ridge down the middle of the Atlantic and the trenches around the Pacific.",
    key:[["#1a1c5c","7,500 m deep"], ["#245a94","4,500 m deep"], ["#9accda","200 m deep"], ["#5f8a5c","Sea level"],
         ["#cdbb84","900 m"], ["#9c7350","2,800 m"], ["#bdb0a8","5,000 m"], ["#e8f0f5","Ice"]] }
];
const BOUNDARY_KINDS = [
  { id:"ridge",  colour:"#FF9A5C", name:"Plates moving apart" },
  { id:"trench", colour:"#FF5D73", name:"Plates colliding" },
  { id:"slide",  colour:"#FFE27A", name:"Plates sliding past" }
];
const BOUNDARY_SOURCES = [520];

const TODAY_SITES = [
  /* ---------- Asia ---------- */
  { region:"Asia", plate:"IND", lon:86.9, lat:27.99, cat:"event",
    title:"Mount Everest", sub:"Sea floor at the highest point on Earth",
    body:"The summit of Everest is limestone from the floor of an Ordovician sea. Samples from the top hold broken pieces of trilobites, ostracods and crinoids, animals that lived on the northern edge of India more than 440 million years ago. India met Asia about 59 million years ago, and the collision folded and stacked that sea floor into the Himalaya. A fault just below the summit pyramid separates the limestone from rock that was cooked at depth.",
    sources:[521,522,523],
    then:{ where:"Shelf sea, northern edge of India", icon:"sea",
           text:"Lime mud and shell fragments settled in the Ordovician, long before India moved north." },
    now:{ where:"Border of Nepal and China", icon:"ice",
          text:"Fractured grey limestone at the summit, above a band of yellow marble and schist." } },
  { region:"Asia", plate:"CHI", lon:88, lat:33.2, cat:"event",
    title:"The Tibetan Plateau", sub:"A high plain behind the mountains",
    body:"The dry interior of Tibet averages 5,023 metres above sea level, and most of it is surprisingly flat: across 100 kilometres the ground rises and falls by about a kilometre or less. The crust of western and central Tibet shortened and thickened after India collided with Asia. Eastern Tibet rose later. One explanation is that weak rock deep in the crust flowed east and lifted the surface from below.",
    sources:[524,525],
    then:{ where:"Southern margin of Asia", icon:"scrub",
           text:"Crust that was squeezed and thickened after India arrived." },
    now:{ where:"Tibet, China", icon:"tundra",
          text:"High, cold and dry grassland, with slopes averaging about 5 degrees in the interior." } },
  { region:"Asia", plate:"SIB", lon:107.8, lat:53.3, cat:"event",
    title:"Lake Baikal", sub:"A continent pulling apart",
    body:"Baikal fills a crack where Asia is slowly splitting. The lake is about 25 million years old and more than 1,600 metres deep. Seismic surveys show another 3.5 to 7.5 kilometres of sediment under the lake bed, so the rift itself is far deeper than the water. A change in the layers suggests that the rift opened slowly at first and then faster.",
    sources:[526,87],
    then:{ where:"An early rift basin", icon:"swamp",
           text:"The oldest of three thick sediment units collected while the rift opened slowly." },
    now:{ where:"Southern Siberia, Russia", icon:"taiga",
          text:"A deep, clear lake ringed by mountains and forest, and home to the only seal that lives wholly in fresh water." } },
  { region:"Asia", plate:"CHI", lon:101.4, lat:43.5, cat:"fossil",
    title:"Nesting dinosaurs of the Gobi", sub:"Ukhaa Tolgod, Mongolia",
    body:"Late Cretaceous sandstone at Ukhaa Tolgod preserved an oviraptorid, a bird-like dinosaur, sitting on its nest. It crouches over the centre of the clutch with its arms spread around the edge, a posture otherwise known only in birds. Three more skeletons have been found on nests of the same type. They show that sitting on an open nest began before modern birds existed.",
    sources:[527,528],
    then:{ where:"Late Cretaceous dune country", icon:"dune",
           text:"Oviraptorids nested on the ground, with the eggs left uncovered beneath the adult." },
    now:{ where:"Gobi Desert, southern Mongolia", icon:"dune",
          text:"Desert badlands of the Djadokhta Formation, still yielding skeletons." } },
  { region:"Asia", plate:"SIB", lon:143.9, lat:38.1, cat:"event",
    title:"The Japan Trench", sub:"Where the 2011 tsunami began",
    body:"The Pacific plate slides under northern Japan at the Japan Trench. On 11 March 2011 the boundary broke in a magnitude 9.0 earthquake. Surveys made before and after show that the sea floor on the landward side moved about 50 metres sideways and 10 metres up, all the way out to the trench. That sudden lift of the sea floor helped to raise the tsunami.",
    sources:[529,530,531],
    then:{ where:"The same plate boundary", icon:"sea",
           text:"Strain built up here for centuries while the two plates were locked together." },
    now:{ where:"Off the coast of Tohoku, Japan", icon:"sea",
          text:"A trench at the foot of the continental slope, watched by instruments on the sea floor." } },
  { region:"Asia", plate:"CHI", lon:98.8, lat:2.65, cat:"event",
    title:"Lake Toba", sub:"The crater of a super-eruption",
    body:"The lake fills part of a caldera 100 kilometres long and 30 wide, left by an eruption about 73,900 years ago. The eruption produced some 5,300 cubic kilometres of magma. More than 5 millimetres of ash fell over about 40 million square kilometres, an area four times the size of Europe. Stone tools lie beneath the ash in Malaysia.",
    sources:[532,533],
    then:{ where:"Volcano on the Sunda Arc", icon:"volcano",
           text:"About 73,900 years ago the ground collapsed into the emptied magma chamber." },
    now:{ where:"North Sumatra, Indonesia", icon:"broadleaf",
          text:"A long lake with steep walls and a large island in the middle." } },
  { region:"Asia", plate:"CHI", lon:115.75, lat:-8.65, cat:"forest",
    title:"The Wallace Line", sub:"Asian animals on one side, Australian on the other",
    body:"Animals change sharply between neighbouring islands here. When ice sheets held more of the world's water, the sea stood as much as 120 metres lower and wide plains lay exposed on the Sunda Shelf to the west and the Sahul Shelf to the east. Deep water still ran between the two. A study of more than 20,000 vertebrate species found that the ones that did cross were good at dispersing and could live in both wet and dry climates.",
    sources:[534,535,536],
    then:{ where:"Two shelves, one deep channel", icon:"grass",
           text:"With the sea 120 metres lower, rivers ran across plains that are now sea floor." },
    now:{ where:"Lombok Strait, between Bali and Lombok", icon:"sea",
          text:"A deep strait between two islands in sight of each other. Switch to Relief to see the shallow shelf stop at its edge." } },
  { region:"Asia", plate:"IND", lon:73.7, lat:17.9, cat:"event",
    title:"The Deccan Traps", sub:"Lava from the time of the last dinosaurs",
    body:"These flat-topped hills are stacked lava flows. They erupted around 66 million years ago, across the same interval as the Chicxulub impact and the extinction. Two teams dated them with different methods. One found four large pulses, the first of them before the impact. The other found steadier eruption, with most of the lava arriving afterwards. How much the volcanism contributed to the extinction is still debated.",
    sources:[537,538],
    then:{ where:"India, an island continent", icon:"volcano",
           text:"Flood basalt poured out in flow after flow across western India." },
    now:{ where:"Western Ghats, India", icon:"broadleaf",
          text:"Stepped hills of dark basalt, green in the monsoon and brown in the dry season." } },
  { region:"Asia", plate:"SIB", lon:60, lat:45, cat:"sea",
    title:"The Aral Sea", sub:"A sea that people drained",
    body:"The Aral Sea has filled and dried several times in the past 10,000 years. The latest drying began in the early 1960s and is almost entirely the work of irrigation, which took the water of the two rivers that feed it. By the mid-2000s the level had dropped 23 metres, the area had shrunk by 74 percent and the volume by 90 percent. Part of it can be restored, but a full recovery is unlikely.",
    sources:[539],
    then:{ where:"A large inland lake", icon:"sea",
           text:"Two rivers kept it full until the early 1960s." },
    now:{ where:"Kazakhstan and Uzbekistan", icon:"dune",
          text:"Scattered remnants of water beside a new desert on the old lake bed." } },
  { region:"Asia", plate:"AFR", lon:51.5, lat:30, cat:"event",
    title:"The Zagros Mountains", sub:"Arabia pushing into Asia",
    body:"Arabia moves north toward Eurasia at about 22 millimetres a year. GPS stations across Iran show where that motion goes. The central Zagros takes up about 6.5 millimetres of it each year by folding and faulting, and ranges in northern Iran absorb much of the rest. Farther east, off the Makran coast, ocean floor is still sliding under the continent at about 19.5 millimetres a year.",
    sources:[540],
    then:{ where:"The edge of an ocean", icon:"sea",
           text:"Ocean floor lay between Arabia and Asia. The last of it is going under at Makran." },
    now:{ where:"Southwestern Iran", icon:"scrub",
          text:"Long parallel ridges and valleys. The folds are clear in the Relief view." } },
  { region:"Asia", plate:"AFR", lon:57.8, lat:23, cat:"event",
    title:"The Samail Ophiolite", sub:"Ocean floor you can walk on",
    body:"The mountains of Oman carry a slab of ocean crust and the mantle beneath it, pushed up onto the edge of Arabia. Most of the crust formed between 96.1 and 95.6 million years ago, just as one plate began to sink under another. The mantle rock reacts with air and rainwater and locks away carbon dioxide as white veins of carbonate, some 10,000 to 100,000 tons of it a year.",
    sources:[541,542],
    then:{ where:"A spreading ridge in the Tethys", icon:"sea",
           text:"Molten rock rose and froze into new ocean crust about 96 million years ago." },
    now:{ where:"Al Hajar Mountains, Oman", icon:"bare",
          text:"Bare brown peaks of mantle rock, cut by white carbonate veins." } },
  { region:"Asia", plate:"AFR", lon:35.45, lat:31.4, cat:"event",
    title:"The Dead Sea Fault", sub:"Arabia sliding past the Levant",
    body:"A fault runs north from the Red Sea through the Dead Sea and the Jordan Valley. Arabia, on its eastern side, has moved north about 105 kilometres since the fault formed 18 to 20 million years ago. Twelve years of GPS measurements put the present rate at about 3 to 5 millimetres a year, slower in the north than in the south.",
    sources:[543],
    then:{ where:"Unbroken ground", icon:"scrub",
           text:"Rocks that now lie 105 kilometres apart were side by side before the fault formed." },
    now:{ where:"Israel, Jordan and the West Bank", icon:"dune",
          text:"A long, straight valley with a salt lake in it." } },

  /* ---------- Africa ---------- */
  { region:"Africa", plate:"AFR", lon:40.5, lat:12.6, cat:"event",
    title:"The Afar Rift", sub:"The start of an ocean",
    body:"Africa is tearing in Ethiopia. In September 2005, mostly within a single week, a stretch of the Afar rift 60 kilometres long opened by up to 8 metres. More than 2 cubic kilometres of molten rock rose into the crack below ground. The episode suggests that rising magma does much of the work of dividing a splitting continent into segments.",
    sources:[544],
    then:{ where:"The middle of a continent", icon:"grass",
           text:"Arabia and Africa were joined here before the rift opened." },
    now:{ where:"Afar, northern Ethiopia", icon:"volcano",
          text:"Hot lowland desert with fissures, young lava and active volcanoes." } },
  { region:"Africa", plate:"AFR", lon:10, lat:23, cat:"forest",
    title:"The Green Sahara", sub:"Grass and lakes until about 5,000 years ago",
    body:"Between about 11,000 and 5,000 years ago the Sahara was green. Sediment off the coast records a typical rainfall of around 640 millimetres a year in the west, where 35 to 100 fall now. Linked lakes and rivers let water animals spread across it, and people followed. The rain faltered about 8,000 years ago for a thousand years or so, and settlements were abandoned over the same interval.",
    sources:[545,546],
    then:{ where:"Lakes and grassland", icon:"grass",
           text:"Monsoon rain reached as far north as 31°N, about the latitude of Cairo." },
    now:{ where:"North Africa", icon:"dune",
          text:"The largest hot desert on Earth. Old lake beds and river channels still cross it." } },

  /* ---------- Europe ---------- */
  { region:"Europe", plate:"EUR", lon:-19, lat:64.6, cat:"event",
    title:"Iceland", sub:"The Atlantic ridge above water",
    body:"The ridge that runs down the middle of the Atlantic comes ashore in Iceland. North America and Eurasia move apart here by up to 2 centimetres a year, and rising magma fills the gap. The stretching comes in bursts: at Krafla, in the north, one rift episode went on for about ten years. Turn on the plate boundaries to follow the ridge out to sea in both directions.",
    sources:[547,544,548],
    then:{ where:"Open ocean", icon:"sea",
           text:"The island is built entirely of lava that rose as the plates separated." },
    now:{ where:"Iceland", icon:"volcano",
          text:"Fissures, lava fields and ice caps, with GPS stations recording the spread." } },

  /* ---------- the Americas ---------- */
  { region:"The Americas", plate:"NAM", lon:-119.83, lat:35.27, cat:"event",
    title:"The San Andreas Fault", sub:"Wallace Creek, California",
    body:"A stream channel on the Carrizo Plain takes a sharp sideways step of 128 metres where it crosses the San Andreas Fault. The step gives the speed of the fault: 33.9 millimetres a year, averaged over the past 3,700 years. The Pacific plate slides northwest past North America here. The movement comes in great earthquakes that shifted the ground about 9.5 to 12.3 metres each time.",
    sources:[549],
    then:{ where:"A stream running straight", icon:"grass",
           text:"The channel crossed the fault directly until repeated earthquakes pulled it apart." },
    now:{ where:"Carrizo Plain, California", icon:"grass",
          text:"Dry grassland where the bent stream can be seen from the air." } },
  { region:"The Americas", plate:"NAM", lon:-110.6, lat:44.43, cat:"event",
    title:"Yellowstone", sub:"Three giant eruptions in two million years",
    body:"Yellowstone has had three eruptions large enough to collapse the ground into a caldera, about 2.1 million, 1.3 million and 640,000 years ago. The first was the largest, at about 2,500 cubic kilometres. Earthquake waves show a plume of hot rock rising from the mantle and two bodies of partly molten rock in the crust above it. The most recent lavas inside the caldera are about 70,000 years old.",
    sources:[550,551,552],
    then:{ where:"A caldera-forming eruption", icon:"volcano",
           text:"The Huckleberry Ridge eruption, about 2.1 million years ago." },
    now:{ where:"Wyoming, Montana and Idaho", icon:"conifer",
          text:"Pine forest, hot springs and geysers across a caldera 85 by 45 kilometres." } },
  { region:"The Americas", plate:"SAM", lon:-67.8, lat:-20, cat:"event",
    title:"The Altiplano", sub:"The high plain of the Andes",
    body:"Behind the western Andes lies a plateau 1,800 kilometres long and 350 to 400 wide, at an average height of 3.65 kilometres. No continent collided here. The ocean floor of the Nazca plate slides under South America, and the squeeze has shortened and thickened the crust. The plateau has been rising in pulses since about 25 million years ago. One explanation is that dense rock at its base broke off and sank, which let the surface float higher.",
    sources:[553,554],
    then:{ where:"Lower ground", icon:"scrub",
           text:"The Altiplano began to rise about 25 million years ago." },
    now:{ where:"Bolivia, Peru, Chile and Argentina", icon:"tundra",
          text:"Cold grassland, salt flats and volcanoes." } },
  { region:"The Americas", plate:"SAM", lon:-64, lat:-3.5, cat:"forest",
    title:"The Amazon rainforest", sub:"Shaped by mountains far to the west",
    body:"The variety of life in the Amazon was once put down to the ice ages of the past few million years. Fossils, sediments and DNA point to an older origin. The rise of the Andes changed the climate and turned the rivers around again and again over tens of millions of years, and plants and animals adapted to each new landscape.",
    sources:[555],
    then:{ where:"Shifting rivers and wetlands", icon:"swamp",
           text:"Drainage was rearranged repeatedly as the Andes rose." },
    now:{ where:"Northern South America", icon:"broadleaf",
          text:"Tropical moist forest from the foot of the Andes to the Atlantic." } },

  /* ---------- Australia and the Pacific ---------- */
  { region:"Australia and the Pacific", plate:"AUS", lon:147.8, lat:-18.6, cat:"sea",
    title:"The Great Barrier Reef", sub:"Five deaths in 30,000 years",
    body:"Drill cores show that this reef has died back five times in the past 30,000 years and returned each time. It crept seaward when the sea fell in the last glaciation and landward when it rose, by 0.2 to 1.5 metres a year. It now faces warming water. A survey of 100 reefs around the world found that the gap between bouts of mass bleaching is less than half what it used to be.",
    sources:[556,557],
    then:{ where:"A dry coastal plain", icon:"grass",
           text:"About 20,000 years ago the sea was at its lowest and the reef grew at the edge of the shelf." },
    now:{ where:"Queensland, Australia", icon:"reef",
          text:"Coral reefs in shallow water along the shelf, under growing heat stress." } },
  { region:"Australia and the Pacific", plate:"AUS", lon:170.2, lat:-43.4, cat:"event",
    title:"New Zealand and Zealandia", sub:"The visible part of a hidden continent",
    body:"New Zealand is the highest part of Zealandia, 4.9 million square kilometres of continental crust, 94 percent of it under the sea. It once belonged to Gondwana. The Alpine Fault crosses the South Island and slips about 27 millimetres a year. Mud beside one creek records 24 large earthquakes there, spaced about 329 years apart. The Relief view shows the drowned continent as a pale shape around the islands.",
    sources:[558,559,560],
    then:{ where:"Part of Gondwana", icon:"conifer",
           text:"Joined to Australia and Antarctica before it thinned, broke away and sank." },
    now:{ where:"South Island, New Zealand", icon:"ice",
          text:"High mountains beside the fault, with rainforest on the wet western side." } },
  { region:"Australia and the Pacific", plate:"NAM", lon:-155.3, lat:19.4, cat:"event",
    title:"Hawaii", sub:"A plate passing over a hot spot",
    body:"The Hawaiian Islands are the young end of a line of volcanoes that crosses the Pacific floor. Each one grows for a million or two years over a hot spot in the mantle. The plate then carries it away, and it cools and sinks. The line has a sharp bend in it far to the northwest. It began to form about 50 million years ago, when the Pacific plate changed direction.",
    sources:[561,562],
    then:{ where:"A chain of older islands", icon:"volcano",
           text:"Earlier volcanoes in the chain are now seamounts, visible in the Relief view." },
    now:{ where:"Island of Hawaii", icon:"volcano",
          text:"The youngest island in the chain, with a newborn volcano on the sea floor beside it." } },
  { region:"Australia and the Pacific", plate:"AUS", lon:142.2, lat:11.33, cat:"sea",
    title:"The Mariana Trench", sub:"The deepest place in the ocean",
    body:"A sonar survey in 2010 measured the deepest point of the Mariana Trench at 10,984 metres, give or take 25. Here the Pacific plate bends down and sinks into the mantle. Trenches like this one ring the Pacific, and most stand out as dark lines in the Relief view.",
    sources:[563,520],
    then:{ where:"A spreading ridge", icon:"sea",
           text:"The plate now sinking here began as new crust at a ridge." },
    now:{ where:"Western Pacific, near Guam", icon:"sea",
          text:"A curved trench along the eastern side of the Mariana Islands." } }
];

/* Comparisons with a table. `table.cols` matches `places` in order. */
const TODAY_COMPARISONS = [
{ id:"plateaus", group:"convergent", period:"now", sources:[521,524,525,553,554],
  title:"Himalaya and Andes",
  body:"The two highest plateaus on Earth stand behind the two highest mountain chains, and they were built in different ways. In Asia one continent ran into another. In South America there was no collision, and the push comes from ocean floor sliding under the coast. Thick, squeezed crust holds up both.",
  places:[
    { plate:"CHI", lon:87, lat:30.5, label:"Himalaya and Tibet", short:"Tibet" },
    { plate:"SAM", lon:-68, lat:-19, label:"Andes and Altiplano", short:"Altiplano" } ],
  table:{ cols:["Tibet","Altiplano"], rows:[
    ["Average height", "5,023 m", "3,650 m"],
    ["What collided", "India, a continent", "The floor of the Pacific"],
    ["Began", "About 59 million years ago", "Rising since about 25 million years ago"] ] } },
{ id:"slidingfaults", group:"convergent", period:"now", sources:[543,549,559,560],
  title:"Three places where plates slide past each other",
  body:"At each of these faults two plates grind sideways, and the strain goes in large earthquakes. The Alpine Fault is unusually regular. The San Andreas moves faster and keeps a less even timetable, and the Dead Sea Fault is several times slower than either.",
  places:[
    { plate:"AFR", lon:35.5, lat:31.8, label:"Dead Sea Fault", short:"Dead Sea" },
    { plate:"NAM", lon:-119.8, lat:35.3, label:"San Andreas Fault, California", short:"San Andreas" },
    { plate:"AUS", lon:170, lat:-43.5, label:"Alpine Fault, New Zealand", short:"Alpine Fault" } ],
  table:{ cols:["Dead Sea","San Andreas","Alpine Fault"], rows:[
    ["Slip each year", "3 to 5 mm", "About 34 mm", "About 27 mm"],
    ["What the record shows", "105 km of movement in 18 to 20 million years", "Great earthquakes 240 to 450 years apart", "Large earthquakes about 329 years apart"] ] } },
{ id:"rifts", group:"convergent", period:"now", sources:[526,87,564],
  title:"Lake Baikal and Lake Tanganyika",
  body:"Both lakes are long, narrow and very old, because both fill rifts where a continent is being pulled apart. Mud pours into them, but the floor of a rift keeps sinking and makes room for it, so the lakes have lasted for millions of years. Under Baikal the mud is up to 7.5 kilometres thick.",
  places:[
    { plate:"SIB", lon:107.8, lat:53.3, label:"Lake Baikal, Russia", short:"Baikal" },
    { plate:"AFR", lon:29.6, lat:-6.2, label:"Lake Tanganyika, East Africa", short:"Tanganyika" } ],
  table:{ cols:["Baikal","Tanganyika"], rows:[
    ["Age", "About 25 million years", "9 to 12 million years in the oldest basins"],
    ["Where", "Inside Asia", "Western branch of the East African Rift"] ] } },
{ id:"openings", group:"convergent", period:"now", sources:[544,547],
  title:"Iceland and Afar",
  body:"These are two of the few places where plates move apart on dry land. Iceland sits on an ocean ridge that is already mature. In Afar a continent is still tearing. In both, long quiet spells end in bursts when magma forces the crust open.",
  places:[
    { plate:"EUR", lon:-16.8, lat:65.7, label:"Krafla, Iceland", short:"Krafla" },
    { plate:"AFR", lon:40.5, lat:12.6, label:"Afar, Ethiopia", short:"Afar" } ],
  table:{ cols:["Iceland","Afar"], rows:[
    ["Setting", "Ocean ridge", "Splitting continent"],
    ["Recorded burst", "Krafla, over about ten years", "2005, mostly in one week"],
    ["Movement", "Up to 2 cm a year on average", "Up to 8 m in the 2005 burst"] ] } },
{ id:"supervolcanoes", group:"convergent", period:"now", sources:[520,532,533,550,551,552],
  title:"Toba and Yellowstone",
  body:"Both have produced eruptions of thousands of cubic kilometres, and both left calderas so wide that they are hard to recognise from the ground. The heat has different origins. Toba stands above a sinking plate, and Yellowstone above a plume of hot mantle far from any plate edge.",
  places:[
    { plate:"CHI", lon:98.8, lat:2.65, label:"Lake Toba, Sumatra", short:"Toba" },
    { plate:"NAM", lon:-110.6, lat:44.43, label:"Yellowstone, Wyoming", short:"Yellowstone" } ],
  table:{ cols:["Toba","Yellowstone"], rows:[
    ["Largest eruption", "About 73,900 years ago", "About 2.1 million years ago"],
    ["Volume", "About 5,300 km³", "About 2,500 km³"],
    ["Heat source", "Sinking plate", "Mantle plume"] ] } },
{ id:"floodlavas", group:"convergent", period:"now", sources:[475,537,538,565],
  title:"Siberian Traps and Deccan Traps",
  body:"Two of the largest outpourings of lava on land each fall at a mass extinction. In Siberia the match is close: about two thirds of the lava came out in the 300,000 years before and during the end-Permian extinction. In India the eruptions share the moment with an asteroid, and the two are hard to tell apart.",
  places:[
    { plate:"SIB", lon:98, lat:66, label:"Siberian Traps, Russia", short:"Siberian Traps" },
    { plate:"IND", lon:74.5, lat:18.5, label:"Deccan Traps, India", short:"Deccan Traps" } ],
  table:{ cols:["Siberian Traps","Deccan Traps"], rows:[
    ["Age", "About 252 million years", "About 66 million years"],
    ["Extinction", "End of the Permian", "End of the Cretaceous"],
    ["Timing of the lava", "Two thirds before and during the extinction", "Four pulses or steady flow, still debated"] ] } }
];

/* labels for today only, on ground the ten plates of the past have no outline for */
const TODAY_LANDMARKS = [
  { plate:"SIB", lon:138.5, lat:36.5,  kind:"region",   name:"Japan" },
  { plate:"CHI", lon:114,   lat:0.5,   kind:"forest",   name:"the Borneo rainforest" },
  { plate:"CHI", lon:122,   lat:12.5,  kind:"region",   name:"the Philippines" },
  { plate:"AFR", lon:51.5,  lat:31.5,  kind:"mountain", name:"the Zagros Mts." },
  { plate:"SIB", lon:67,    lat:48.5,  kind:"region",   name:"the Kazakh Steppe" },
  { plate:"CHI", lon:101.5, lat:-0.8,  kind:"forest",   name:"Sumatra" },
  { plate:"CHI", lon:127.8, lat:36.6,  kind:"region",   name:"Korea" },
  { plate:"SIB", lon:50.5,  lat:41.5,  kind:"region",   name:"the Caspian Sea" },
  { plate:"EUR", lon:33,    lat:39,    kind:"region",   name:"Anatolia" },
  { plate:"SIB", lon:70,    lat:35.5,  kind:"mountain", name:"the Hindu Kush" },
  { plate:"CHI", lon:76.5,  lat:35.9,  kind:"mountain", name:"the Karakoram" },
  { plate:"IND", lon:80.7,  lat:7.6,   kind:"region",   name:"Sri Lanka" },
  { plate:"CHI", lon:110,   lat:-7.3,  kind:"region",   name:"Java" },
  { plate:"CHI", lon:121,   lat:-2,    kind:"region",   name:"Sulawesi" },
  { plate:"CHI", lon:121,   lat:23.7,  kind:"mountain", name:"Taiwan" },
  { plate:"SIB", lon:105,   lat:47.5,  kind:"region",   name:"the Mongolian Steppe" },
  { plate:"SIB", lon:143,   lat:43.4,  kind:"region",   name:"Hokkaido" },
  { plate:"AFR", lon:54,    lat:32.5,  kind:"region",   name:"the Iranian Plateau" },
  { plate:"AFR", lon:37.4,  lat:-3.1,  kind:"mountain", name:"Kilimanjaro" },
  { plate:"AFR", lon:33,    lat:-1,    kind:"region",   name:"Lake Victoria" },
  { plate:"EUR", lon:-18.5, lat:65.1,  kind:"region",   name:"Iceland" },
  { plate:"NAM", lon:-79,   lat:21.7,  kind:"region",   name:"Cuba" }
];
const TODAY_LANDS = [
  { plate:"NAM", lon:-100, lat:48,  text:"North America" },
  { plate:"SAM", lon:-58,  lat:-12, text:"South America" },
  { plate:"AFR", lon:20,   lat:8,   text:"Africa" },
  { plate:"EUR", lon:22,   lat:51,  text:"Europe" },
  { plate:"SIB", lon:92,   lat:47,  text:"Asia" },
  { plate:"AUS", lon:134,  lat:-25, text:"Australia" },
  { plate:"ANT", lon:60,   lat:-80, text:"Antarctica" }
];

/* join it all to the shared data */
(function(){
  const now = PERIODS.find(p => p.id === "now");
  now.sites = TODAY_SITES.concat(now.sites).sort((a, b) => REGIONS.indexOf(a.region) - REGIONS.indexOf(b.region));
  now.view = [92, 24];                 // open on Asia
  now.ice = [];                        // the imagery shows the real ice
  PERIOD_LABELS.now.lands = TODAY_LANDS;
  COMPARISONS.unshift(...TODAY_COMPARISONS);
})();
