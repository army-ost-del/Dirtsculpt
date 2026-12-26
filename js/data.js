// Every build, video and article on the site lives in this file.
// To add a build: copy a line in BUILDS, change the words, and list its photos (files in /img).
//   t     terrain tags: pump, jump, trail, park, race
//   area  lv (Lehigh Valley and Carbon County), pa, us, intl
//   w     who it was for: town, resort, camp, club, event, private
//   big   1 to 4: leads the grid in that order
//   v     YouTube id, if the build has a video
//   y     year shown on the card, s = year used for sorting
const TERRAIN = {
  all: {
    name: 'All terrain',
    line: 'Pick a terrain and the whole page follows: the dirt sculpts itself, and the work below narrows to match.',
    who: 'Towns, resorts, camps, clubs, brands and private land owners.',
    made: 'Dirt, asphalt, concrete, wood and steel.',
    get: 'Design, construction and upkeep from one crew.'
  },
  pump: {
    name: 'Pump tracks',
    line: 'A loop of rollers and berms you ride without pedaling. First-timers and pros share the same track, which makes it the hub of a town park.',
    who: 'Townships, boroughs, schools and camps.',
    made: 'Asphalt for bikes, scooters, skateboards and inline skates, or sculpted dirt.',
    get: 'Beginner loops, full-size loops and jump lines that branch off them.'
  },
  jump: {
    name: 'Dirt jumps',
    line: 'Lips, landings and rhythm. This is where Dave started, on hand-dug Lehigh Valley trails, and the lines are still sculpted by riders.',
    who: 'Bike parks, clubs, camps and private trails.',
    made: 'Sculpted and compacted dirt, with paved lines where upkeep has to stay low.',
    get: 'Small, medium and large lines, so riders have somewhere to progress.'
  },
  trail: {
    name: 'Flow and downhill trails',
    line: 'Machine-cut and hand-sculpted mountain bike trail, from a mellow cross-country loop to a jump trail with step-ups, step-downs and long tables.',
    who: 'Ski resorts, county parks, land managers and trail associations.',
    made: 'Natural surface, with drainage, bridges and rock work.',
    get: 'Mapping, layout, sustainable design and construction.'
  },
  park: {
    name: 'Bike parks',
    line: 'Several kinds of riding in one place: pump tracks, jump lines, skills features and trail, laid out so every level loops back to the start.',
    who: 'Cities, recreation departments, resorts and foundations.',
    made: 'Dirt, asphalt, wood and metal features, plus signs, pavilions and drainage.',
    get: 'Site inventory, 3D design, phased construction and maintenance.'
  },
  race: {
    name: 'Race and contest courses',
    line: 'Sculpted on a deadline, for pros, in front of cameras. X Games, Red Bull, the Pan American Games and an Olympic training track.',
    who: 'Event producers, brands, broadcasters and race tracks.',
    made: 'Trucked-in dirt, sculpted on site and kept rideable through the event.',
    get: 'Course design, sculpting crew and on-site upkeep while riders practice.'
  }
};

const WHO = {
  town: 'Town or county', resort: 'Resort or bike park', camp: 'Camp or school',
  club: 'Club or trail group', event: 'Event or brand', private: 'Private land'
};
const AREA = {lv: 'Lehigh Valley area', pa: 'Rest of Pennsylvania', us: 'Across the US', intl: 'Outside the US'};

// What the dirt looks like. It follows the "Where" pick, and the round button in the game's Sculpt mode steps through them.
//   mix: how far the tan is washed out before coloring, 0 to 1.  tint: the color laid over it (red, green, blue).  chip: the button
const DIRT = {
  clay: {name: 'Golden clay', mix: 0, tint: [.78, .60, .43], chip: '#c98a4a'},
  loam: {name: 'Dark woods loam', near: 'lv', mix: .55, tint: [.23, .155, .10], chip: '#5a3d28'},
  shale: {name: 'Mountain shale', near: 'pa', mix: .85, tint: [.50, .46, .42], chip: '#8a8078'},
  sand: {name: 'Dry sand', near: 'us', mix: .6, tint: [1.05, .84, .60], chip: '#dcc090'},
  red: {name: 'Red earth', near: 'intl', mix: .3, tint: [.50, .155, .085], chip: '#a8452a'}
};
const soilFor = near => Object.keys(DIRT).find(k => near && DIRT[k].near === near) || 'clay';

const BUILDS = [
  {n:'Woodward skills park and trails', w:['camp','resort'], p:'Woodward, Pennsylvania', area:'pa', y:'2026', s:2026.5, t:['park','trail','jump'], ph:['woodward-1','woodward-2','woodward-3','woodward-4','woodward-5'], big:1,
   d:'Skills park lines and flow trails for Woodward’s first overnight mountain bike camp, with wood ramps, drops and rollers for beginner to high-intermediate riders. This is the park in the video at the top of the page.',
   l:[['Singletracks','https://www.singletracks.com/mtb-trails/woodward-is-building-trails-for-its-first-ever-overnight-mtb-program/']]},
  {n:'Hanover Township pump track', w:['town'], p:'Bethlehem, Pennsylvania', area:'lv', y:'2025', s:2025, t:['pump','jump'], ph:['yt-W9-O1aQ4Qdc'], v:'W9-O1aQ4Qdc', big:4,
   d:'A paved pump track and jump line at the township community center, in Dave’s home valley. About 200 riders on bikes, scooters and skateboards came to the October 4 opening, some from Philadelphia and New Jersey.',
   l:[['Lehigh Daily','https://lehighdaily.com/new-pump-track-brings-generations-of-riders-together-in-hanover-township/']]},
  {n:'X Games BMX Dirt', w:['event'], p:'Austin, Texas', area:'us', y:'2014 to 2016', s:2016, t:['race','jump'], ph:['xgames16-2','xgames16-1','xgames16-5','xgames16-8','xgames16-4','x-games-4','x-games-1','x-games-2','x-games-3'], big:2,
   d:'Three summers of BMX Dirt at Circuit of the Americas. The 2014 course was a downhill, trail-style line, a first for X Games. In 2015 the crew sculpted through about four inches of rain a day and still added a pump track for kids.'},
  {n:'Powder Ridge bike park', w:['resort'], p:'Middlefield, Connecticut', area:'us', y:'2018 on', s:2018, t:['park','trail','jump','pump'], ph:['yt-iKDm5KuhPpc'], v:'iKDm5KuhPpc', big:3,
   d:'Lift-served riding on a 225-acre mountain: the Gentle Giants jump line, three graded dirt jump lines, a pump track and a 50,000 square foot skills park with berms, rollers and a rock garden.',
   l:[['Powder Ridge','https://powderridgepark.com/activities/pump-track-progression-park/'],['2018 announcement','https://powderridgepark.com/powder-ridge-partners-with-dirtsculpt-to-bring-world-class-bike-park-to-connecticut/']]},
  {n:'Raystown skills park', w:['town','club'], p:'Hesston, Pennsylvania', area:'pa', y:'2016', s:2016, t:['park','jump'], ph:['raystown-5','raystown-3','raystown-16','raystown-8','raystown-15','raystown-13','raystown-17'],
   d:'About five acres on Army Corps of Engineers land at Raystown Lake, free to ride. Three lines, beginner to advanced, all loop back to their starts, with wood jumps, a whale tail and a run of tabletops.',
   l:[['Singletracks','https://www.singletracks.com/community/how-to-build-an-mtb-park-navigating-an-unprecedented-path-in-pennsylvania/']]},
  {n:'Jack of Diamonds', w:['club'], p:'Trexler Nature Preserve, Pennsylvania', area:'lv', y:'Refreshed 2023', s:2023, t:['trail','jump'], ph:['yt-5pNUaYFOGDk'], v:'5pNUaYFOGDk',
   d:'A black-diamond jump trail with step-ups, step-downs and 30-foot tables, among the largest features on public land in Pennsylvania. The crew came back in 2023 to resculpt the lips with the Valley Mountain Bikers and the Trexler Trail Crew.',
   l:[['Valley Mountain Bikers','https://bikevmb.com/news/trail/trexler-nature-preserve/']]},
  {n:'Fairhaven pump track', w:['town'], p:'Fairhaven, Massachusetts', area:'us', y:'2026', s:2026, t:['pump'], ph:['yt-8gsdTjbxtPY'], v:'8gsdTjbxtPY',
   d:'A small dirt track at Macomber and Pimental Park, rebuilt in asphalt a short walk from the water. Opened September 19, 2026.',
   l:[['Fairhaven Neighborhood News','https://fairhavenneighborhoodnews.com/pump-track-at-macomber-pimental-park-gets-class-a-redo/']]},
  {n:'Doylestown pump track', w:['town'], p:'Doylestown, Pennsylvania', area:'pa', y:'2026', s:2026, t:['pump'], ph:['yt-vtD7mhheP8I'], v:'vtD7mhheP8I',
   d:'The borough’s track at Chapman Park, now paved. It reopened with a community ride day that drew 80 families.',
   l:[['TAPinto Doylestown','https://www.tapinto.net/towns/doylestown/sections/sports/articles/doylestown-reopens-new-and-improved-pump-track-with-pedal-palooza']]},
  {n:'Red Bull Dirt Conquers', w:['event'], p:'Guadalajara, Mexico', area:'intl', y:'2013 and 2014', s:2014, t:['race','jump'], ph:['dirt-conquers-3','dirt-conquers-5','dirt-conquers-6','dirt-conquers-1','dirt-conquers-8','dirt-conquers-7','dirt-conquers-2'],
   d:'A full street park made of dirt, down to the bowl and a caged full pipe. In 2014 the crew had 14 days to add six new features and recoat the rest, working 16-hour days. The first course made magazine covers at Dig, BMX Plus and The Red Bulletin.'},
  {n:'Tillsonburg pump track', w:['town'], p:'Tillsonburg, Ontario', area:'intl', y:'', s:2016.5, t:['pump'], ph:['tillsonburg-15','tillsonburg-10','tillsonburg-3','tillsonburg-7','tillsonburg-5'],
   d:'An asphalt track with linked bowls, rollers and berms, giving riders many ways around the same loop.'},
  {n:'North Face Bike Park', w:['town'], p:'Carbondale, Colorado', area:'us', y:'2014', s:2014, t:['park','pump','jump','trail'], ph:['carbondale-4','carbondale-10','carbondale-2','carbondale-5','carbondale-9','carbondale-11'],
   d:'A month of sculpting on two acres: two pump tracks, three jump lines, two mountain bike trails and a cyclocross course, finished with a timber pergola and a hand-carved gateway.',
   l:[['The Sopris Sun','https://soprissun.com/crew-breaks-ground-on-carbondale-bike-park/']]},
  {n:'TRA Double Cross', w:['event'], p:'Trail Riders of America', area:'lv', y:'2014', s:2014, t:['race','jump'], ph:['tra-3','tra-4','tra-1','tra-8'],
   d:'Two riders, two crossing jump lines, one race. Dave designed the course with event organizer Mike Gentilcore, and it was sculpted in about two weeks.',
   l:[['Red Bull','https://www.redbull.com/us-en/double-cross-bmx-racing']]},
  {n:'Big Marsh', w:['town'], p:'Chicago, Illinois', area:'us', y:'', s:2016.4, t:['park','jump','pump'], ph:['big-marsh-12','big-marsh-14','big-marsh-28','big-marsh-4','big-marsh-22'],
   d:'Dirt lines, wood ramps and pump sections at the city’s big bike park on the Southeast Side.'},
  {n:'Basalt Bike Park', w:['town'], p:'Basalt, Colorado', area:'us', y:'2013 and 2014', s:2013.8, t:['park','jump','trail','pump'], ph:['basalt-12','basalt-15','basalt-7','basalt-5','basalt-9'],
   d:'A downhill berm and jump line runs into a small jump line, then into the pump track. Riders can turn out of any line or link them all into one long run.'},
  {n:'X Games Brazil', w:['event'], p:'Foz do Iguaçu, Brazil', area:'intl', y:'2013', s:2013.5, t:['race','jump'], ph:['xgames-brazil-1','xgames-brazil-2','xgames-brazil-5','xgames-brazil-7'],
   d:'The BMX Dirt course for the first X Games in Brazil, sculpted from the region’s deep red soil.',
   l:[['ESPN','http://www.espn.com/espn/photos/gallery/_/id/9160181/image/5/dave-king-x-games-foz-do-igua%C3%A7u-preview-bmx-trails-construction']]},
  {n:'Cranx Bike Park', w:['resort'], p:'Syracuse, New York', area:'us', y:'2014 and 2015', s:2015, t:['park','jump','pump'], ph:['cranx-1','cranx-2','cranx-6','cranx-5'],
   d:'The outdoor side of an indoor park, sculpted in two phases: beginner to advanced jump lines and pump tracks, including a five-berm loop 100 feet by 75.'},
  {n:'Port Jervis pump track', w:['town'], p:'Port Jervis, New York', area:'us', y:'2020', s:2020, t:['pump'], ph:['yt-OP6fEpcVdes'], v:'OP6fEpcVdes',
   d:'Two tracks side by side: a small one for beginners and a larger one with bigger rollers, taller berms and more lines to choose from.',
   l:[['Trailforks','https://www.trailforks.com/skillpark/port-jervis-pump-track/']]},
  {n:'Red Bull Berm Burners', w:['event'], p:'Richmond, Virginia and Windham, New York', area:'us', y:'2014 and 2015', s:2015, t:['race','pump'], ph:['bermburners-7','bermburners-5','bermburners-3','bermburners-6'],
   d:'A cat-and-mouse pump track race for two riders at a time, at Dominion River Rock in Richmond and the Mountain Bike World Cup in Windham.'},
  {n:'Slabtown pump track', w:['town'], p:'Philipsburg, Pennsylvania', area:'pa', y:'2015, paved 2019', s:2019, t:['pump'], ph:['slabtown-8','slabtown-1','slabtown-3'],
   d:'Sculpted in dirt with local volunteers, then paved by the same crew four years later at no cost to the borough, thanks to Centre Foundation. Dave called it the state’s second public paved pump track.',
   l:[['The Courier Express','https://www.thecourierexpress.com/tri_county_sunday/news/local/philipsburg-bmx-pump-track-now-paved/article_3cf6e074-0474-5b68-a84e-d9c894b2a00a.html']]},
  {n:'Camp Olympic pump track', w:['town'], p:'Emmaus, Pennsylvania', area:'lv', y:'', s:2016.3, t:['pump'], ph:['camp-olympic-4','camp-olympic-1','camp-olympic-5'],
   d:'Dirt loops laid into the grass of a Lehigh County park, with room to ride several lines at once.'},
  {n:'Carr Mountain trail', w:[], p:'Rockingham County, Virginia', area:'us', y:'', s:2016.2, t:['trail'], ph:['carr-mtn-7','carr-mtn-5','carr-mtn-3','carr-mtn-1'],
   d:'Bench-cut singletrack on a steep, wooded hillside, opened by machine and finished by hand.'},
  {n:'Locken Farm trails', w:['private'], p:'Rockingham County, Virginia', area:'us', y:'', s:2016.1, t:['trail'], ph:['locken-farm-6','locken-farm-7','locken-farm-4','locken-farm-2'],
   d:'Forest trail on private land, with timber bridges over the creek crossings.'},
  {n:'Grindlab', w:['resort'], p:'Camp Hill, Pennsylvania', area:'pa', y:'2012', s:2012, t:['jump','pump','park'], ph:['grindlab-2','grindlab-4','grindlab-10','grindlab-12'],
   d:'A 15,000 square foot dirt pump track with small and medium jump lines, threaded between the trees beside a skatepark.'},

  // No photos yet. These show in the list under the photo builds.
  {n:'Penn Forest pump track', w:['town'], p:'Penn Forest Township, Pennsylvania', area:'lv', y:'2022', s:2022, t:['pump'], d:'Beginner-friendly loop in a wooded township park', l:[['Times News','https://www.tnonline.com/20230501/penn-forest-pump-track-offers-bike-riding-adventures/']]},
  {n:'Blue Marsh Lake trails', w:['club'], p:'Berks County, Pennsylvania', area:'pa', y:'2019', s:2019, t:['trail'], d:'Updates to the lake trail system with BAMBA and the Army Corps of Engineers', l:[['IMBA','https://www.imba.com/blog/bamba-army-corps-engineers-partnership']]},
  {n:'X Games Minneapolis', w:['event'], p:'Minneapolis, Minnesota', area:'us', y:'2017', s:2017, t:['race','jump'], d:'BMX Dirt course, at an event that used about 600 truckloads of dirt', l:[['Star Tribune','https://www.startribune.com/the-making-of-x-games-minneapolis-how-massive-extreme-courses-are-constructed/433961293']]},
  {n:'Holman Family Bike Park', w:['town'], p:'Incline Village, Nevada', area:'us', y:'2017', s:2017, t:['park','pump','jump'], d:'Design plans for a public park near Lake Tahoe. Phase two opened in 2026', l:[['Incline Village','https://www.yourtahoeplace.com/parks-rec/outdoor-recreation/incline-bike-park/']]},
  {n:'Obbola bike park', w:['club'], p:'Obbola, Sweden', area:'intl', y:'2015', s:2015, t:['park'], d:'Designed remotely for a local cycling club and its contractor'},
  {n:'Iron Works Summer Blast', w:['town','event'], p:'Catasauqua, Pennsylvania', area:'lv', y:'2015', s:2015, t:['pump'], d:'Festival pump track sculpted with the Catty Woods riders'},
  {n:'Rockburn Skills Park', w:['town'], p:'Elkridge, Maryland', area:'us', y:'2013 and 2014', s:2014, t:['park','pump','jump'], d:'Resculpted jump line, new pump track lines and corrected drainage'},
  {n:'Blue Mountain Resort', w:['resort','camp'], p:'Palmerton, Pennsylvania', area:'lv', y:'2013 and 2014', s:2014, t:['trail','pump'], d:'Downhill flow trail, pump track and a balance bike track'},
  {n:'Texas Toast', w:['event'], p:'Texas', area:'us', y:'2014', s:2014, t:['race','jump'], d:'Contest course for Odyssey’s BMX jam'},
  {n:'Red Bull Trails Loop', w:['event','private'], p:'Macungie, Pennsylvania', area:'lv', y:'2013', s:2013, t:['jump'], d:'Trail jumps into a log-and-dirt full loop, sculpted for Mike Hucker Clark'},
  {n:'Red Bull Dreamline', w:['event'], p:'Wabasha, Minnesota', area:'us', y:'2011', s:2011, t:['jump','race'], d:'Downhill BMX jump line on a ski hill, with Anthony Napolitan'},
  {n:'Pan American Games', w:['event'], p:'Guadalajara, Mexico', area:'intl', y:'2011', s:2011, t:['race'], d:'BMX race track'},
  {n:'Jaburibari BMX track', w:[], p:'Aruba', area:'intl', y:'2011', s:2011, t:['race'], d:'Olympic training track'},
  {n:'Alexandria pump track', w:[], p:'Alexandria, New Jersey', area:'us', y:'2010', s:2010, t:['pump','jump'], d:'Track resculpted, with two new small jump lines'},
  {n:'Hackettstown Skate Park', w:['resort','private'], p:'Hackettstown, New Jersey', area:'us', y:'2010', s:2010, t:['jump'], d:'Dirt jump course for a private park'},
  {n:'Era race track', w:[], p:'Kingston, Ontario', area:'intl', y:'2009', s:2009, t:['race','jump'], d:'BMX race track and jump course, sculpted in three weeks'},
  {n:'FBM Brawlin’ at the Belmar', w:['event'], p:'Binghamton, New York', area:'us', y:'2007 to 2009', s:2008.5, t:['race','jump'], d:'Old-school single jump contest'},
  {n:'Whistler Bike Park', w:['resort'], p:'Whistler, British Columbia', area:'intl', y:'2005', s:2005, t:['jump'], d:'Dirt jump trail sculpted alongside Crankworx'},
  {n:'Red Bull community park', w:['town'], p:'Panama City, Panama', area:'intl', y:'2005', s:2005, t:['park','jump'], d:'Public course funded by Red Bull'},
  {n:'Oakley and Red Bull demo', w:['event'], p:'Isabela, Puerto Rico', area:'us', y:'2005', s:2005, t:['jump','race'], d:'Pro demo course'},
  {n:'Dew Tour', w:['event'], p:'Portland, Oregon', area:'us', y:'Early 2000s', s:2004, t:['race','jump'], d:'BMX dirt course, sculpted in three days'}
];

// Newest first. id is the part after watch?v= in the YouTube link.
const CHANNEL = 'https://www.youtube.com/@dirtsculpt9863/videos';
const UPLOADS = 'UUVaiuinyWBsufxtfGxWRzcg'; // every public upload on the channel, kept current by YouTube
const VIDEOS = [
  ['8gsdTjbxtPY','Fairhaven MA pumptrack','1:52','September 2026'],
  ['euURpXQ1Fnk','September 8, 2026','0:42','September 2026'],
  ['vtD7mhheP8I','Doylestown Pumptrack','2:42','May 2026'],
  ['W9-O1aQ4Qdc','Hanover township Pumptrack','2:09','October 2025'],
  ['5pNUaYFOGDk','Jack of Diamonds at Trexler','3:21','November 2023'],
  ['NAsaik2iQ4A','Skyline trail','3:15','May 2023'],
  ['iKDm5KuhPpc','Gentle Giants at Powder Ridge','3:03','June 2022'],
  ['IvarfpBwQlE','Deep Run Pumptrack','1:16','November 2020'],
  ['OP6fEpcVdes','Port Jervis pumptrack','2:01','November 2020'],
  ['72joCFdJTY8','Big Marsh paved jump line','Short','']
];

// a 1 at the end of a line puts it up front, the rest wait behind a tap
const PRESS = [
  ['Singletracks','Woodward is building trails for its first overnight MTB program','2025','https://www.singletracks.com/mtb-trails/woodward-is-building-trails-for-its-first-ever-overnight-mtb-program/',1],
  ['Lehigh Daily','New pump track brings generations of riders together in Hanover Township','2025','https://lehighdaily.com/new-pump-track-brings-generations-of-riders-together-in-hanover-township/'],
  ['The Joy of Ptap','From backyard jumps to the X Games: trail builder Dave King','2025','https://thejoyofptap.substack.com/p/from-backyard-jumps-to-the-x-games'],
  ['Trail EAffect podcast','Dirt Sculpt Dave, world class bike park and competition event builder','2023','https://traileaffect.podbean.com/e/dirt-sculpt-dave-of-dirtsculpt-llc-%E2%80%93-world-class-bike-park-and-competition-event-builder-117/'],
  ['Star Tribune','The making of X Games Minneapolis','2017','https://www.startribune.com/the-making-of-x-games-minneapolis-how-massive-extreme-courses-are-constructed/433961293',1],
  ['ESPN','X Games Foz do Iguaçu preview: Dave King on BMX trails construction','2013','http://www.espn.com/espn/photos/gallery/_/id/9160181/image/5/dave-king-x-games-foz-do-igua%C3%A7u-preview-bmx-trails-construction',1],
  ['Ride BMX','The story of legalizing Catty Woods and Posh','','https://www.ridebmx.com/features/the-friday-interview-the-story-of-legalizing-catty-woods-posh-with-mike-gentilcore/']
];

// The moving photo strip: [file in img/gallery, width, height, what it shows]. Two in one pair of brackets sit one above the other.
// To add a photo: put it in img/gallery and add a line.
const GALLERY = [
  ['crew-tamping', 1400, 933, 'Crew on top of a fresh asphalt roller with a plate compactor'],
  ['raking-berm', 640, 480, 'Three crew members raking hot asphalt up a berm'],
  ['loader-drop', 1400, 933, 'A track loader dropping asphalt while the crew waits with rakes'],
  [['fresh-pump-track', 640, 238, 'A freshly paved pump track under a blue sky'], ['fall-track', 640, 236, 'A paved pump track in the woods in fall']],
  ['crew-rinse', 1400, 933, 'Crew compacting and rinsing a paved landing'],
  ['track-rules', 640, 480, 'Kids riding a new track at sunset beside the DirtSculpt sign'],
  ['plan-black', 1400, 1072, 'Design drawing of a pump track, 155 feet long'],
  ['crew-loader', 1400, 507, 'The crew and a track loader around a pile of fresh asphalt'],
  ['park-track', 640, 336, 'A finished paved track in a town park'],
  ['loader-mono', 1400, 933, 'Steam rising off the asphalt as the loader tips its bucket'],
  [['park-wide', 640, 231, 'Wide view of a paved pump track beside a big oak'], ['shovels-mono', 1400, 507, 'Two of the crew hand finishing rollers against a gray sky']],
  ['machines', 640, 480, 'Excavators and a loader on a trailer, headed to a job'],
  ['checking-line', 1400, 464, 'Checking the line from the top of a roller'],
  ['fall-berm', 640, 480, 'A paved berm with fallen leaves around it'],
  ['plan-loop', 640, 322, 'Design rendering of a raised loop with bridges between the jumps'],
  ['asphalt-pour', 1400, 933, 'Asphalt pouring out of a loader bucket']
];
