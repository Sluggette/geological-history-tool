/* ===================== stories =====================
   Longer threads that run across periods: how moving ground, climate and the
   magnetic field bear on life and on people.

   A story: title, sub (one line for the list), body (paragraphs), steps, `sure`
   (what is settled and what is argued over), sources.
   A step takes the globe to `age` (millions of years ago, negative is the future)
   and marks `places`, which are modern lon, lat like any site.

   EXTINCTIONS are also drawn as marks on the temperature chart.                 */

const EXTINCTIONS = [
  { id:"ordovician", name:"End of the Ordovician", age:445, loss:"About 85 percent of marine species",
    cause:"Ice spread over the South Pole and sea level dropped, in two pulses. Several stresses arrived together, and the losses came when the ice grew fastest.",
    places:[{ lon:3, lat:26, label:"Ice sheet on the Sahara", short:"Sahara ice" }], sources:[571,595] },
  { id:"devonian", name:"Late Devonian", age:372, loss:"About 16 to 20 percent of marine genera in this crisis, on one estimate",
    cause:"New land plants rooted, broke up rock and sent phosphorus down the rivers. Algae bloomed on it and their decay used up oxygen in the sea. Volcanoes added carbon dioxide, and neither cause is enough alone.",
    places:[{ lon:-74.4, lat:42.4, label:"Early forests, New York", short:"Early forests" }], sources:[572,575] },
  { id:"permian", name:"End of the Permian", age:252, loss:"About 81 percent of marine species, on one estimate",
    cause:"The Siberian Traps poured out lava before, during and after the losses. Dated ash and lava put the start of the eruptions ahead of the extinction.",
    places:[{ lon:94, lat:69, label:"Siberian Traps", short:"Siberian Traps" }, { lon:119.7, lat:31.1, label:"Meishan, China", short:"Meishan" }], sources:[565,575] },
  { id:"triassic", name:"End of the Triassic", age:201, loss:"The toll is disputed",
    cause:"Lava broke through as Pangaea split. The oldest flows in the rift basins match the date of the extinction, and the eruptions came in four pulses over about 600,000 years.",
    places:[{ lon:-74.5, lat:40.8, label:"Newark Basin, New Jersey", short:"Newark" }, { lon:-7, lat:31.5, label:"Atlas lavas, Morocco", short:"Morocco" }], sources:[573] },
  { id:"cretaceous", name:"End of the Cretaceous", age:66, loss:"About 38 to 40 percent of marine genera, on one estimate",
    cause:"An asteroid struck what is now Yucatán. Lava was also erupting in India, but most of its gas came out well before the impact, and only the impact lines up with the losses.",
    places:[{ lon:-89.5, lat:21.4, label:"Chicxulub crater", short:"Impact" }, { lon:75, lat:19, label:"Deccan lavas, India", short:"Deccan" }], sources:[574,575] }
];

const STORIES = [
  { id:"extinctions", title:"Five great losses of life", sub:"Mass extinctions and their likely causes",
    body:["Five breaks in the fossil record are deep enough to end chapters of the timescale. Each has a leading cause, and lava, ice or an impact shows up in the rock at the right date.",
          "The five are marked on the temperature chart under the globe. Figures for how much died vary between studies, partly because some count species and others count genera, the larger groups that hold them."],
    extinctions:true,
    sure:"The dates of the end-Permian and end-Triassic lavas are measured to within tens of thousands of years. The mixture of causes in the Ordovician and Devonian is still argued over. A team with geologists from India's oil survey reads boreholes on its east coast as giving the Deccan lavas the main part in the end of the Cretaceous.",
    sources:[565,571,572,573,574,575,595,604] },

  { id:"temperature", title:"Half a billion years of temperature", sub:"How warm the whole planet was",
    body:["Over the last 485 million years the average temperature at the Earth's surface has ranged from about 11 to 36°C. The Holocene, the warm spell since the last ice age, averages about 14°C in the same record, which puts it near the cold end.",
          "The curve joins chemical clues in fossils and sediment to climate models. Its warmest point falls in the Cretaceous, about 92 million years ago, and its coldest in the ice ages just past. Temperature follows carbon dioxide through the whole record."],
    steps:[
      { age:92, label:"The warmest point", text:"About 36°C, with shallow sea across the middle of North America.", places:[{ lon:-100, lat:42, label:"Western Interior Seaway", short:"Inland sea" }] },
      { age:444, label:"A cold snap in the Ordovician", text:"About 21°C, with an ice sheet over what is now the Sahara.", places:[{ lon:3, lat:26, label:"Saharan ice sheet", short:"Ice sheet" }] } ],
    sure:"The band on the chart shows the range the authors give. It is wide in the older periods, where fewer clues survive. The record starts at 485 million years, so the Cambrian has no line.",
    sources:[568] },

  { id:"poles", title:"The poles have switched, many times", sub:"Magnetic flips, and a planet that tipped",
    body:["A compass that points north today would have pointed south 800,000 years ago. Lava records the direction of the field as it cools, and stacks of flows in Tahiti, Chile, the Caribbean and the Canary Islands hold the last full flip. It finished about 773,000 years ago. The field had been unsteady for at least 22,000 years before that, and the last swing took under 4,000. Sea-floor mud, now in a river cliff at Chiba in Japan, gives the same date and shows the field sinking to about 30 percent of its present strength.",
          "Flips keep no schedule. For 37 million years in the Cretaceous the field held one direction, and at other times it has turned over several times in a million years. The Earth itself stays upright through all of this, because only the field changes.",
          "The solid Earth can also shift over its spin axis, which carries every continent with it. Limestone in Italy records a tilt of about 12 degrees and back again between 86 and 78 million years ago. That finding runs against the view that the axis has been steady for the last 100 million years."],
    steps:[
      { age:0, label:"The last full flip", text:"Lava and sea-floor mud that caught the field turning over, about 773,000 years ago.",
        places:[{ lon:140.1, lat:35.3, label:"Chiba, Japan", short:"Chiba" }, { lon:-149.5, lat:-17.6, label:"Punaruu Valley, Tahiti", short:"Tahiti" }, { lon:-17.9, lat:28.7, label:"La Palma, Canary Islands", short:"La Palma" }, { lon:-156.2, lat:20.7, label:"Haleakalā, Maui", short:"Maui" }] },
      { age:84, label:"A tilt of the whole Earth", text:"Pink limestone in the Apennines records the tilt and the return.", places:[{ lon:12.7, lat:43.6, label:"Furlo and Apiro, Italy", short:"Italy" }] } ],
    sure:"A short flip about 41,000 years ago lasted some 440 years, with the field at a quarter of its present strength or less. One team tied it to climate change and extinctions. A second team answered that animals and people of the time show no such crisis, and that ice cores show no clear effect.",
    sources:[585,586,587,588,589,590,596] },

  { id:"joining", title:"Two continents join, and their animals mix", sub:"Panama and the great exchange of mammals",
    body:["North and South America were separate until a strip of volcanic land rose between them. Rocks, fossils and genes point to a finished bridge about 2.8 million years ago. A few animals had already crossed by water.",
          "Cats, horses, llamas and bears walked south. Armadillos, porcupines, opossums and ground sloths came north. The trade ended up lopsided: northern families did well in the south, and one study finds the reason in heavy extinction among South American mammals, which left fewer kinds to move north. About half the mammal species of South America today descend from the arrivals."],
    steps:[
      { age:20, label:"Before the bridge", text:"Open water separates the two continents.", places:[{ lon:-80, lat:8.8, label:"Where Panama will be", short:"Panama gap" }] },
      { age:2.8, label:"The bridge closes", text:"Animals cross on foot in both directions.", places:[{ lon:-80, lat:8.8, label:"Isthmus of Panama", short:"Panama" }] } ],
    sure:"Some researchers put the first closing much earlier, more than 10 million years ago. The most recent review cited here weighs that evidence and finds it inconclusive. An earlier review in a Colombian journal has the bridge finished 3.5 to 3.1 million years ago.",
    sources:[576,577,578,597,602] },

  { id:"mountains", title:"Mountains rise, and plants multiply", sub:"New species on new slopes in south-west China",
    body:["The Hengduan Mountains hold about 12,000 kinds of flowering plants, ferns and their relatives in an area about the size of Spain. India's push into Asia crumpled this ground into steep ridges and deep gorges.",
          "Family trees of 19 plant groups show new species forming faster here from about 8 million years ago, around the time these mountains are thought to have risen. On the older plateau of Tibet and in the Himalaya the rate stayed level, and more of the plants arrived from elsewhere.",
          "Fossil plants from nine places in the south of these mountains show the patchwork of forest types already in place by the Pliocene, which ended 2.6 million years ago. Different forests grew a short distance apart, a sign that high peaks already stood there."],
    steps:[
      { age:50, label:"India arrives", text:"The collision that raises the mountains gets going.", places:[{ lon:80, lat:28, label:"Northern India", short:"India" }, { lon:100, lat:28, label:"Hengduan region", short:"Hengduan" }] },
      { age:8, label:"New species form faster", text:"Slopes, gorges and cold tops split plant populations apart.", places:[{ lon:100, lat:28, label:"Hengduan Mountains", short:"Hengduan" }] } ],
    sure:"The match in timing is measured from plant family trees. The date the mountains rose is less certain, and the authors say the link depends on it.",
    sources:[332,579,593,594] },

  { id:"breakup", title:"When continents split, sea life gains variety", sub:"Drift and the number of kinds of animal",
    body:["Every time a continent breaks, new coastlines and shallow shelves open, and animals on either side stop mixing. Counts of fossil sea creatures follow this. Through the last half billion years the number of kinds rises with how broken up the continents are, and the effect lasts for tens of millions of years.",
          "Joining continents back together does much less damage than splitting them does good. The breakup of Pangaea shows up as one of the main controls on the variety of life in the sea today."],
    steps:[
      { age:260, label:"One continent", text:"Pangaea, with a single long coast.", places:[{ lon:14, lat:11, label:"Centre of Pangaea", short:"Pangaea" }] },
      { age:90, label:"Many continents", text:"New oceans, with new shelves along both sides.", places:[{ lon:-38, lat:-10, label:"Brazil", short:"Brazil" }, { lon:9, lat:3, label:"Cameroon", short:"Cameroon" }] } ],
    sure:"The link is a correlation in the fossil record. The authors say the cause behind it has not been singled out.",
    sources:[591] },

  { id:"origins", title:"Rifted ground and the first people", sub:"A debated idea about human origins",
    body:["Many of the best-known early human fossils come from the East African Rift, where the crust is pulling apart. Two archaeologists proposed that the broken ground itself helped. Faults make cliffs to shelter behind, lava flows make natural traps for game, and dropped basins hold water. Movement on the faults keeps renewing all of it.",
          "An older idea gives the main role to spreading grassland, and a third to lakes that filled and dried as the climate swung. The rift matters to each of these, since its raised shoulders also dried out East Africa. At Mille-Logya in Ethiopia, bones between 2.9 and 2.4 million years old show grazing animals of open country taking over in the same interval that early Homo appears."],
    steps:[
      { age:3, label:"The rift at the time of the early hominins", text:"Four places with early human fossils, all along the rift.",
        places:[{ lon:40.6, lat:11.1, label:"Hadar, Ethiopia", short:"Hadar" }, { lon:40.8, lat:11.6, label:"Mille-Logya, Ethiopia", short:"Mille-Logya" }, { lon:36.2, lat:3.9, label:"Lake Turkana, Kenya", short:"Turkana" }, { lon:35.35, lat:-3, label:"Olduvai Gorge, Tanzania", short:"Olduvai" }] } ],
    sure:"This one is an open debate. The authors of the rift idea say it is too early to tie any one step in human evolution to the movement of the ground, and fossils are found here partly because rift basins bury and preserve them well.",
    sources:[580,581,582,600] },

  { id:"coal", title:"Swamps that became city lights", sub:"Carboniferous coal and the Industrial Revolution",
    body:["Three hundred million years ago the rock that is now Newcastle and the Ruhr lay close to the equator under wet forest. Pangaea was being assembled, and the crust in front of its rising mountains sagged, so peat kept sinking and piling up. It is now coal.",
          "Steam engines burned it. Across Europe, cities near coal-bearing Carboniferous rock grew faster from 1800 on, and one study credits coal with around 60 percent of the growth in city populations between 1750 and 1900. The researchers used the map of old rock strata to separate the effect of coal from everything else that made a city grow. Dortmund, on the Ruhr coalfield, went from about 10,000 people in 1850 to 144,000 in 1900."],
    steps:[
      { age:310, label:"The coal forests", text:"Future coalfields within about 11 degrees of the equator.",
        places:[{ lon:-1.6, lat:55, label:"Newcastle, England", short:"Newcastle" }, { lon:7.2, lat:51.4, label:"The Ruhr, Germany", short:"Ruhr" }, { lon:19, lat:50.2, label:"Upper Silesia, Poland", short:"Silesia" }] },
      { age:0, label:"The coalfields today", text:"The same rock, now far north of the tropics.",
        places:[{ lon:-1.6, lat:55, label:"Newcastle, England", short:"Newcastle" }, { lon:7.2, lat:51.4, label:"The Ruhr, Germany", short:"Ruhr" }, { lon:19, lat:50.2, label:"Upper Silesia, Poland", short:"Silesia" }] } ],
    sure:"An older explanation, that nothing had yet evolved to rot the wood, does not fit the fossil record. The wet tropics and the sinking basins account for the coal. The 60 percent figure is one study's estimate.",
    sources:[284,583,584,599] },

  { id:"next", title:"The next supercontinent", sub:"Where the plates may be in 250 million years",
    body:["The continents have gathered before and are expected to gather again. The version drawn here closes the Atlantic and brings the Americas back against Africa in about 250 million years. It is called Pangea Ultima.",
          "One climate model of that world has the Sun about 2.5 percent brighter and most of the land far from the sea. With carbon dioxide at 560 parts per million, about 16 percent of the land would suit mammals, against 66 percent before industry."],
    steps:[
      { age:-100, label:"In 100 million years", text:"The continents on their way together, in the model used here.", places:[{ lon:134, lat:-25, label:"Australia", short:"Australia" }] },
      { age:-250, label:"In 250 million years", text:"One continent again.", places:[{ lon:-74, lat:40.7, label:"New York", short:"New York" }, { lon:-17.4, lat:14.7, label:"Dakar", short:"Dakar" }] } ],
    sure:"This is a forecast and one of four that have been published. In the others the Pacific closes, or both oceans do, or the continents gather around the North Pole.",
    sources:[569,570,283] }
];

/* ---------- the stop in the future ---------- */
PERIODS.push({
  id:"fut", name:"Future", ma:-250, span:"About 250 million years from now",
  colour:"#8C7BB8", accent:"#B3A4DC", view:[-10,8],
  headline:"The continents may gather again",
  body:[
    "In this forecast the Atlantic has closed and the Americas have come back against Africa and Europe. Nearly all the land lies in one block, called Pangea Ultima, around the equator.",
    "The Sun is expected to be about 2.5 percent brighter by then, and most of the land is a long way from any coast. One climate model gives much of the interior summers too hot for mammals to survive."
  ],
  facts:[
    ["How sure","One of four published forecasts"],
    ["Average temperature","About 20 to 27°C in the model runs, depending on carbon dioxide"],
    ["Land fit for mammals","About 16 percent at 560 parts per million of carbon dioxide, against 66 percent before industry"],
    ["Other forecasts","Novopangea, Aurica and Amasia, which close different oceans"]
  ],
  strata:"Whatever settles today in the deltas, reefs and deep basins, squeezed and lifted into the new mountains where the oceans closed.",
  sources:[283,569,570],
  ice:[],
  sites:[
    { lon:-74, lat:40.7, cat:"event", title:"New York meets Africa", sub:"The Atlantic, closed",
      body:"Today New York looks out over an ocean that widens by about 2.5 centimetres a year. This forecast needs that to reverse: a trench opens along the edge of the Atlantic and the sea floor sinks into it until the two sides meet. Whether a trench will start there is an open question among researchers.",
      sources:[570,283],
      then:{ where:"Inside a supercontinent", icon:"dune", text:"Far inland, with the old coast folded into a mountain belt." },
      now:{ where:"Atlantic coast, United States", icon:"city", text:"A harbour city on the trailing edge of its continent." } },
    { lon:20, lat:10, cat:"event", title:"The hot interior", sub:"Too far from the sea",
      body:"Rain has a long way to come in the middle of a supercontinent. In the climate model, land temperatures average about 25 to 35°C over the year, depending on carbon dioxide, and heat and drought rule out mammals over most of the block. The authors assume that no new kind of adaptation helps them.",
      sources:[569],
      then:{ where:"Centre of Pangea Ultima", icon:"dune", text:"Desert, hot through most of the year." },
      now:{ where:"Chad and the Central African Republic", icon:"grass", text:"Savanna and woodland south of the Sahara." } },
    { lon:134, lat:-25, cat:"event", title:"Australia, still heading north", sub:"Joined to Asia",
      body:"Australia rides a plate that moves north today. Carry that forward and it reaches south-east Asia long before the supercontinent is complete. In this forecast the two are one land by then.",
      sources:[570,283],
      then:{ where:"Welded to Asia", icon:"volcano", text:"The islands between them, crushed into mountains." },
      now:{ where:"Central Australia", icon:"scrub", text:"Dry red plains with spinifex and mulga." } }
  ]
});
PERIOD_LABELS.fut = {
  lands:[{ at:[-4,14], text:"Pangea Ultima" }],
  oceans:[{ at:[170, 0], text:"Pacific Ocean" }]
};
