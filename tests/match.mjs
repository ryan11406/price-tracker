import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyPost, savedFrom, oncePer } from '../helper/src/posts.js';
import { shortName, dealWorth, compare, tokens, packOf, rivalWords, judge, note, believable, areasFor } from '../helper/src/match.js';
import { START } from '../helper/src/shelf.js';
import { trust } from '../helper/src/trust.js';
import { brandOf, goodBrand } from '../helper/src/brands.js';
import { titlePrice } from '../helper/src/sources.js';

test('the exact item, other versions, accessories and used ones are told apart', () => {
  const cases = [
    ['Titleist Pro V1 Golf Balls, 1 dozen', 'Titleist 2025 Pro V1 Golf Balls - White', 'same'],
    ['Titleist Pro V1 Golf Balls, 1 dozen', 'Titleist ProV1 Golf Balls 12 Pack', 'same'],
    ['Titleist Pro V1 Golf Balls, 1 dozen', 'Titleist Pro V1x Golf Balls', 'similar'],
    ['Titleist Pro V1 Golf Balls, 1 dozen', 'Titleist Pro V1 Golf Balls 3 Dozen', 'similar'],
    ['Titleist Pro V1 Golf Balls, 1 dozen', 'Titleist Pro V1 Golf Balls (Used, Mint) 12 Pack', null],
    ['Sony WH-1000XM5 Headphones', 'Sony WH1000XM5 Wireless Noise Canceling Headphones', 'same'],
    ['Sony WH-1000XM5 Headphones', 'Sony WH-1000XM4 Headphones', 'similar'],
    ['Sony WH-1000XM5 Headphones', 'Hard Case for Sony WH-1000XM5 Headphones', null],
    ['Sony WH-1000XM5 Headphones', 'Replacement Earpads compatible with Sony WH-1000XM5', null],
    ['Optimum Nutrition Gold Standard Whey 5 lb', 'Optimum Nutrition Gold Standard 100% Whey Protein, 5 Pounds', 'same'],
    ['Optimum Nutrition Gold Standard Whey 5 lb', 'Optimum Nutrition Gold Standard 100% Whey 2 lb', 'similar'],
    ['Optimum Nutrition Gold Standard Whey 5 lb', 'Optimum Nutrition Gold Standard Whey 15lb', 'similar'],
    ['Apple AirPods Pro 3', 'Apple AirPods 3', 'similar'],
    ['Apple AirPods 4', 'Apple AirPods Pro 4', 'similar'],
    ['Bowflex SelectTech 552 Adjustable Dumbbells', 'BowFlex SelectTech 552 Dumbbell (Pair)', 'same'],
    ['Bowflex SelectTech 552 Adjustable Dumbbells', 'Core Home Fitness Adjustable Dumbbells', 'similar'],
    ['Bowflex SelectTech 552 Adjustable Dumbbells', 'Garden Hose 50 ft', null],
  ];
  for (const [name, title, want] of cases) assert.equal(compare(name, title), want, `${name} / ${title}`);
  assert.equal(compare('Titleist Pro V1 used', 'Titleist Pro V1 Used', {}), 'same');
});

test('packs, units and rival searches read sensibly', () => {
  assert.equal(packOf('3 dozen'), 36);
  assert.equal(packOf('Dozen'), 12);
  assert.equal(packOf('Pack of 6'), 6);
  assert.deepEqual(tokens('5-lb Whey, 24 inch'), ['5lb', 'whey', '24in']);
  assert.equal(rivalWords('Titleist Pro V1 Golf Balls, 1 dozen'), 'golf balls');
  assert.equal(rivalWords('Bowflex SelectTech 552 Adjustable Dumbbells'), 'selecttech adjustable dumbbells');
});

const days = (list) => list.map((p, i) => [`2026-12-${String(i + 1).padStart(2, '0')}`, p]);
test('a price is only called good against prices really seen', () => {
  assert.equal(judge(days([50, 50]), 20, null, '2026-12-20').good, false, 'too little history');
  assert.equal(judge(days([50, 50]), 20, 25, '2026-12-20').why, 'target', 'a target works at once');
  assert.deepEqual([judge(days([50, 52, 50, 48]), 40, null, '2026-12-20')].map((v) => [v.good, v.why, v.off])[0], [true, 'low', 20]);
  assert.equal(judge(days([50, 40, 50, 50, 50]), 43, null, '2026-12-20').why, 'under');
  assert.equal(judge(days([50, 50, 50, 50]), 50, null, '2026-12-20').text, 'About the usual price');
  assert.equal(judge(days([50, 50, 50, 50]), 60, null, '2026-12-20').text, '20% over usual');
  // Today's own reading must not count as history, or nothing would ever be a new low.
  assert.equal(judge([...days([50, 50, 50, 50]), ['2026-12-20', 40]], 40, null, '2026-12-20').good, true);
});

test('one price is kept per day, the lowest', () => {
  assert.deepEqual(note(note([], '2026-12-02', 9), '2026-12-02', 11), [['2026-12-02', 9]]);
  assert.deepEqual(note([['2026-12-02', 9]], '2026-12-01', 5).map(([d]) => d), ['2026-12-01', '2026-12-02']);
});

test('suspiciously cheap listings are dropped, but never the store you linked', () => {
  const o = [10, 50, 52, 55].map((price) => ({ price }));
  assert.equal(believable(o).length, 3);
  assert.equal(believable([{ price: 10, own: true }, ...o.slice(1)]).length, 4);
});

test('deals land in the right interests, on whole words only', () => {
  const area = (t) => areasFor(t, START.interests).join();
  assert.equal(area('Callaway Supersoft Golf Balls for $20'), 'golf');
  assert.equal(area('CAP Barbell 150-lb. Dumbbell Set'), 'gym');
  assert.equal(area('Dumbbells from $15 + free shipping'), 'gym');
  assert.equal(area('Anker 10K USB-C power bank'), 'tech');
  assert.equal(area('Coffeehouse wall art'), '');
});

test('store trust: known names in any spelling, marketplace sellers out, your own additions in', () => {
  for (const ok of ['DICK\'S Sporting Goods', 'dickssportinggoods.com', 'The Home Depot', 'homedepot.com', 'Lowe\'s', 'Amazon.com', 'B&H Photo-Video-Audio', 'BladeHQ', 'Best Buy', 'J.Crew', 'Sportsmans Outdoor SS', 'Long Island Watch', 'Jomashop', 'JomaShop.com', 'Chrono24', 'Chrono24.com - Watch Dealer']) assert.equal(trust(ok), 'ok', ok);
  for (const no of ['Walmart - SuperDealz LLC', 'Amazon.com - xyz123', 'eBay', 'eBay - golfguy', 'Etsy', 'Temu', 'AliExpress.com']) assert.equal(trust(no), 'market', no);
  for (const no of ['BestBuyOutletSale', 'homedepot-clearance.shop', 'Titleist Outlet 90 Off', 'Chrono24 Outlet Deals', '', null]) assert.equal(trust(no), 'unknown', String(no));
  assert.equal(trust('Joe\'s Knives', ['joes knives']), 'ok');
});

test('prices are read from headline-style titles', () => {
  const cases = [['Yozma launches electric dirt bike with exclusive $395 savings at $1,804', 1804, null], ['UGREEN 45W travel adapter returns to $28 (Reg. $40)', 28, 40], ['Anker S5000 power station to exclusive $2,660 ($940 off), more from $530', 2660, null], ['Save $40 on a drill', null, null], ['Most affordable M5 MacBook Air at $999 Black Friday price', 999, null], ['SAR9 Compact 4.1" 9mm Pistol - $279.99', 279.99, null], ['Oslo, Norway. $451 (Basic Economy) / $561', 451, null], ['Callaway Golf Balls for $20', 20, null], ['Firm lands $7.6 million deal', null, null]];
  for (const [t, price, was] of cases) assert.deepEqual(titlePrice(t), { price, was }, t);
});

test('leave-out words keep the wrong things away', () => {
  const style = [{ id: 'style', words: ['oxford shirt', 'mens'], skip: ['women\'s', 'kids'] }];
  assert.deepEqual(areasFor('Men\'s Oxford Shirts from $25', style), ['style']);
  assert.deepEqual(areasFor('Women\'s Oxford Shirt $25', style), []);
});

test('brands: the real maker is found, and borrowed names are not', () => {
  const listing = [
    ['DEWALT 20V MAX Cordless Drill', 'DeWalt'], ['Men\'s Levi\'s 511 Slim Jeans', 'Levi\'s'], ['Spyderco Para 3 Folding Knife', 'Spyderco'], ['Cobra Darkspeed Driver', 'Cobra'], ['Golf Balls by Titleist', 'Titleist'], ['Olight Baton 4 Flashlight', 'Olight'],
    ['20V Battery Compatible with DeWalt', null], ['DeWalt 20V Battery Replacement 6.0Ah 2 Pack', null], ['PAGANI DESIGN Automatic Watch Seiko NH35 Movement', null], ['Tesla Model 3 Floor Mats All Weather', null], ['iPhone 17 Case Magnetic Clear', null],
    ['Tesla Model 3 Mats by JKSMART', null], ['FNNEMGE Tactical Flashlight 100000 Lumens', null], ['COOFANDY Mens Oxford Shirt', null], ['Drone with Camera for Adults 4K', null], ['Ridged floor tray', null], ['', null],
  ];
  for (const [t, want] of listing) assert.equal(brandOf(t, { listing: true }), want, t);
  const posts = [['Giant 50% discount hits Sony’s ULT Field 1 portable speaker', 'Sony'], ['Steal Alert: Huckberry Up to 40% off', 'Huckberry'], ['Men\'s Nike Shoes for $50', 'Nike'], ['Textured black magnetic Apple Watch band hits $14.50', null], ['LED flashlight 4-pack for $12', null]];
  for (const [t, want] of posts) assert.equal(brandOf(t), want, t);
  assert.equal(goodBrand('Wuben X4 Flashlight', { liked: ['wuben'] }, true).ok, true);
  assert.equal(goodBrand('Ryobi 18V Drill', { avoided: ['RYOBI'] }, true).avoided, true);
  assert.equal(goodBrand('No name drill', { strict: false }, true).ok, true);
});

test('deal quality: a drop we saw beats an editor’s pick, which beats a store’s own claim', () => {
  const seen = dealWorth({ title: 'a', price: 80, was: 100, proof: 'seen' });
  const picked = dealWorth({ title: 'a', price: 60, was: 100, proof: 'store', pick: true });
  const claimed = dealWorth({ title: 'a', price: 10, was: 100, proof: 'store' });
  const upTo = dealWorth({ title: 'Up to 60% off knives', price: null });
  const flat = dealWorth({ title: '60% off knives', price: null });
  const none = dealWorth({ title: 'Knife for $20', price: 20 });
  assert.ok(seen > picked && picked > claimed && claimed > flat && flat > upTo && upTo > none, [seen, picked, claimed, flat, upTo, none].join());
  assert.equal(none, 0);
});

test('posts become products, adverts are set apart, and sales pitches are dropped', () => {
  const tidy = (from, title, text = '', more = {}) => tidyPost({ from, title, text, ...titlePrice(title), ...more });
  assert.deepEqual(tidy('dn-new', 'DeWalt Elite Series 100-Piece 1/4" Impact Driver Bit Set for $35 + free shipping', 'That\'s a $15 low.'), { title: 'DeWalt Elite Series 100-Piece 1/4" Impact Driver Bit Set', terms: null, sale: false, was: 50, proof: 'post', low: true });
  assert.deepEqual(tidy('dt-mens', 'Men\'s Golf Pants for 2 for $10 + $18 shipping'), { title: 'Men\'s Golf Pants', terms: '2 for $10, $18 shipping', sale: false });
  for (const ad of ['J.Crew End of Season Men\'s Sale: Up to 69% off + free shipping', '2-Piece Men\'s Suits at Macy\'s for From $100', 'lululemon Event for Everything Under $50', 'Chase Secure Banking for Enjoy a $175 account bonus']) assert.equal(tidy('dn-new', ad).sale, true, ad);
  assert.equal(tidy('toys', 'Best Buy offers 24-hour chance at Anker’s 3K SoloCam S340 2-pack at $350 (Reg. $500)').title, 'Anker 3K SoloCam S340 2-pack');
  assert.equal(tidy('toys', 'Giant 50% discount hits Sony’s ULT Field 1 portable speaker at $65 (Reg. $130)').title, 'Sony ULT Field 1 portable speaker');
  assert.equal(tidy('toys', 'Baseus’ all-in-one 45W power bank charges your iPhone, Apple Watch, and more at $26'), null, 'no real discount given');
  assert.equal(tidy('toys', 'Anker SOLIX Christmas Sale drops new 5kWh S5000 power station to $2,660, more from $530'), null);
});

test('savings are read only when they’re about the product', () => {
  for (const [said, want] of [['a $30 low', { was: 130, low: true }], ['down from $289', { was: 289, low: false }], ['for a $35 savings', { was: 135, low: false }], ['down from its regular price of $299', { was: 299, low: false }], ['up to 25% off', null], ['extra 10% off', null], ['down from $9000', null], ['', null]]) assert.deepEqual(savedFrom(said, 100), want, said);
});

test('repeats collapse to one, and hiding it hides its copies', () => {
  const d = (id, title, price, at, more = {}) => ({ id, title, price, at, sale: false, ...more });
  const list = [d('a', 'Olight Baton', 50, 2), d('b', 'Olight Baton', 45, 1), d('c', 'Men\'s Sale: Up to 70% off', null, 1, { sale: true, seller: 'X' }), d('d', 'Men\'s Sale: Up to 90% off', null, 3, { sale: true, seller: 'X' })];
  assert.deepEqual(oncePer(list).map((x) => x.id), ['b', 'd']);
  assert.deepEqual(oncePer(list, new Set(['a'])).map((x) => x.id), ['d']);
});

test('what comes in the box isn’t an add-on, and generations are kept apart', () => {
  for (const [t, want] of [['Apple AirPods Pro 3 Wireless Earbuds with MagSafe Charging Case', 'same'], ['Apple AirPods Pro (3rd Generation)', 'same'], ['Silicone Case for Apple AirPods Pro 3 with Lanyard', null], ['AirPods Pro 3 Case Cover with Keychain', null], ['Apple AirPods Pro 2 with 3 ear tip sizes', 'similar'], ['Apple AirPods Pro 2nd Generation', 'similar']]) assert.equal(compare('AirPods Pro 3', t), want, t);
  assert.equal(compare('air pods pro 3', 'Apple AirPods Pro 3'), 'same');
  assert.equal(brandOf('Apple AirPods Pro 3 with MagSafe Charging Case', { listing: true }), 'Apple AirPods');
  assert.equal(shortName('Apple AirPods Pro 3 Wireless Earbuds with ANC, White'), 'Apple AirPods Pro 3 Wireless Earbuds');
});

test('gun makers’ names on cheap knives don’t count, and their guns still do', async () => {
  const { goodBrand } = await import('../helper/src/brands.js');
  for (const t of ['Smith & Wesson Border Guard SWBG2TS 10in High Carbon S.S. Assisted Opening Knife', 'Smith & Wesson SW609 - Stonewashed Folding Pocket Knife', 'Smith & Wesson Extreme Ops SWA24S 7.1in Folding Knife', 'Winchester Multi-Tool']) assert.equal(goodBrand(t, {}, true).ok, false, t);
  for (const t of ['Smith & Wesson M&P 9 Shield Plus Pistol', 'Walther PDP Compact 9mm Pistol', 'Benchmade Bugout Folding Knife']) assert.equal(goodBrand(t, {}, true).ok, true, t);
  assert.equal(goodBrand('Smith & Wesson Folding Knife', { liked: ['Smith & Wesson'] }, true).ok, true);
});

test('a leave-out word ending in * also catches longer versions of it', () => {
  const pc = [{ id: 'pc', words: ['motherboard', 'graphics card'], skip: ['b760*', 'rx'] }];
  for (const title of ['MSI B760 Motherboard', 'MSI B760M Motherboard', 'ASUS Prime B760-PLUS Motherboard', 'Sapphire Pulse RX 7900 XT Graphics Card']) assert.deepEqual(areasFor(title, pc), [], title);
  for (const title of ['MSI B850 Motherboard', 'ASUS RTX 5070 Graphics Card']) assert.deepEqual(areasFor(title, pc), ['pc'], title);
});
