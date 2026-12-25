// Which stores count. By default only well-known retailers and brands' own stores do, and marketplace sellers never do.
// This is a list of familiar names, not a guarantee. You can add or remove stores in the app.
const NAMES = `
Amazon, Woot, Woot! An Amazon Company, Walmart, Target, Best Buy, Costco, Costco Wholesale, Sam's Club, BJ's Wholesale Club, Home Depot, Lowe's, Ace Hardware, Harbor Freight, Harbor Freight Tools, Menards, Tractor Supply, Tractor Supply Co, Northern Tool, Northern Tool + Equipment, Grainger, McMaster-Carr, Acme Tools, Ohio Power Tool, Tool Nut, KC Tool, Zoro, Rockler, Woodcraft,
Macy's, Kohl's, Nordstrom, Nordstrom Rack, Bloomingdale's, JCPenney, Dillard's, Saks Fifth Avenue, Saks OFF 5TH, Neiman Marcus, T.J. Maxx, Marshalls, Belk, QVC, HSN, Zappos, DSW, Famous Footwear, Foot Locker, Finish Line, JD Sports,
B&H Photo, B&H Photo Video, B&H, B&H Photo-Video-Audio, Adorama, Newegg, Micro Center, Crutchfield, GameStop, Staples, Office Depot, Monoprice, Apple, Samsung, Google Store, Microsoft, Microsoft Store, Dell, HP, Lenovo, ASUS, Acer, LG, Sony, Bose, Sonos, Logitech, Razer, Corsair, Anker, UGREEN, Garmin, GoPro, Verizon, AT&T, T-Mobile, Keychron, Framework, System76, Central Computers,
DJI, DJI Store, Autel Robotics, GetFPV, RaceDayQuads, Drone Nerds,
Adafruit, SparkFun, SparkFun Electronics, Digi-Key, DigiKey, Mouser, Mouser Electronics, Arduino, Raspberry Pi, Pololu, Prusa Research, Bambu Lab, Creality, MatterHackers, Micro-Mark, Fluke, iFixit, Snapmaker, Elegoo,
Dick's Sporting Goods, Golf Galaxy, PGA TOUR Superstore, Golf Town, Rock Bottom Golf, Global Golf, 2nd Swing, 2nd Swing Golf, Carl's Golfland, Worldwide Golf Shops, Roger Dunn Golf Shops, Budget Golf, Golf Discount, GolfDiscount, TGW, Titleist, FootJoy, Callaway, Callaway Golf, TaylorMade, TaylorMade Golf, PING, Cobra Golf, Mizuno, Mizuno Golf, Srixon, Bushnell, Bushnell Golf, Vice Golf, Costa Del Mar,
Academy, Academy Sports + Outdoors, Bass Pro Shops, Cabela's, Scheels, Sportsman's Warehouse, Big 5 Sporting Goods, REI, REI Co-op, Backcountry, Moosejaw, evo, Huckberry, Patagonia, The North Face, Yeti,
Tackle Warehouse, TackleDirect, Tackle Direct, FishUSA, American Legacy Fishing, J&H Tackle, Melton Tackle, Orvis, West Marine, Shimano, Daiwa, PENN, PENN Fishing, Abu Garcia, St. Croix Rods, Simms, Simms Fishing, AFTCO, Turner's Outdoorsman,
Palmetto State Armory, PSA, Brownells, MidwayUSA, OpticsPlanet, Primary Arms, Sportsman's Outdoor Superstore, Sportsmans Outdoor SS, Buds Gun Shop, Bud's Gun Shop, Classic Firearms, GrabAGun, Grab A Gun, KYGUNCO, KY Gun Co, EuroOptic, Guns.com, Lucky Gunner, Natchez Shooters Supplies, Natchez, Natchez Outdoors, Aero Precision, Rainier Arms, True Shot Ammo, True Shot, SGAmmo, Target Sports USA, AmmoMan, Magpul, Vortex Optics, Holosun, Liberty Safe, Safariland, Sig Sauer, Smith & Wesson,
Blade HQ, BladeHQ, KnifeCenter, Knife Center, DLT Trading, Smoky Mountain Knife Works, White Mountain Knives, KnifeJoy, Spyderco, Benchmade, Kershaw, Kershaw Knives, CRKT, CIVIVI, WE Knife, Buck Knives, Gerber, Gerber Gear, Leatherman, SOG, SOG Knives, Victorinox, Swiss Army, Opinel, Work Sharp, Work Sharp Sharpeners, Olight, Fenix Lighting, Fenix Store, Streamlight, Nitecore, Nitecore Store, Battery Junction, Going Gear, JLHawaii808, Zippo, The James Brand, Bellroy, Ridge, The Ridge, Maxpedition, 5.11 Tactical, 5.11, Goulet Pens, The Goulet Pen Company, JetPens, Pen Chalet, Goldspot Pens, Fisher Space Pen, Everyday Carry,
Rogue Fitness, REP Fitness, Titan Fitness, Bowflex, NordicTrack, Peloton, Concept2, Life Fitness, Sorinex, Optimum Nutrition, GNC, The Vitamin Shoppe, Vitamin Shoppe, iHerb, Bodybuilding.com, MYPROTEIN, Transparent Labs, Dymatize, Ascent, Thorne,
Williams Sonoma, Sur La Table, Crate & Barrel, Crate and Barrel, WebstaurantStore, Made In, Made In Cookware, Lodge Cast Iron, Lodge, All-Clad, KitchenAid, Ninja, Ninja Kitchen, Breville, ThermoWorks, OXO, Weber, Traeger, Zwilling, Wayfair, IKEA, Bed Bath & Beyond, Le Creuset, Kroger, Whole Foods Market,
Tesla, Tesla Shop, TESBROS, Tesmanian, EVANNEX, Tesery, WeatherTech, 3D MAXpider, Michelin, Tire Rack, Discount Tire, America's Tire, AutoZone, Advance Auto Parts, O'Reilly Auto Parts, NAPA Auto Parts, RockAuto, Griot's Garage, Chemical Guys, Adam's Polishes, ChargePoint,
J.Crew, J.Crew Factory, Banana Republic, Banana Republic Factory, Gap, Gap Factory, Old Navy, Uniqlo, Levi's, Dockers, Bonobos, Todd Snyder, Brooks Brothers, Charles Tyrwhitt, Ralph Lauren, Polo Ralph Lauren, Everlane, Abercrombie & Fitch, Abercrombie, American Eagle, Lululemon, Vuori, Nike, adidas, New Balance, Converse, Vans, Allen Edmonds, Thursday Boot Company, Thursday Boots, Red Wing, Red Wing Shoes, Clarks, Cole Haan, Johnston & Murphy, Beckett Simonon, Taft, Suitsupply, Men's Wearhouse, Jos. A. Bank, Express, Lands' End, L.L.Bean, LL Bean, Eddie Bauer, Carhartt, Marine Layer, Faherty, Flint and Tinder, True Classic, Mott & Bow, Madewell, Proper Cloth, Spier & Mackay, Birkenstock, Columbia, Columbia Sportswear, Timberland, Tommy Hilfiger, Calvin Klein,
RZE, Seiko, Seiko USA, Citizen, Citizen Watch, Orient, Orient Watch USA, Bulova, Hamilton, Hamilton Watch, Tissot, Casio, G-Shock, Timex, Longines, Oris, Christopher Ward, Baltic Watches, Fossil, Long Island Watch, Jomashop, Chrono24, Zales, Kay Jewelers, Jared, Tourneau, Bucherer, Ben Bridge Jeweler, Reeds Jewelers, Exquisite Timepieces, Topper Jewelers, Teddy Baldassarre, Windup Watch Shop, Nodus, Crown & Caliber, Hodinkee`;

export const plainName = (name) => String(name || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/^\s*(?:https?:\/\/)?(?:www\.|shop\.|store\.)?/, '').replace(/^the\s+/, '').replace(/\.(?:com|net|org|co)\s*$/, '').replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
const KNOWN = new Set(NAMES.split(',').map(plainName).filter(Boolean));
// Anyone can sell on these, so the name on the listing says little about who ships it.
const MARKET = /\b(?:ebay|etsy|temu|aliexpress|alibaba|dhgate|wish\.com|banggood|tiktok shop|mercari|poshmark|grailed|stockx|goat|facebook marketplace|geekbuying|shein|offerup|craigslist|whatnot|joom|light in the box|lightinthebox)\b/i;

export const onMarket = (text) => MARKET.test(text || '');
// 'ok', 'market' or 'unknown'. "Walmart - Joe's Shop" is Joe, not Walmart.
export function trust(store, trusted = []) {
  const name = plainName(store);
  if (!name) return 'unknown';
  if (trusted.some((t) => plainName(t) === name)) return 'ok';
  if (onMarket(store)) return 'market';
  if (KNOWN.has(name)) return 'ok';
  const [head, ...rest] = String(store).split(/\s+-\s+/);
  // The one marketplace that counts, whoever the seller is, because it was asked for by name.
  if (plainName(head) === 'chrono24') return 'ok';
  return rest.length && KNOWN.has(plainName(head)) ? 'market' : 'unknown';
}
