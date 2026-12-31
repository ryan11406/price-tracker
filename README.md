# Haggle

A personal price tracker: a Home Screen web app (this folder, on GitHub Pages) and a small private helper (`helper/`, a Cloudflare Worker) that checks prices every three hours while the app is closed.

- **Deals:** single products in your interests, biggest discount first, with a filter for interest, discount and price. Deal posts are turned into plain product names, repeats are merged, sales pitches are dropped, and store-wide sales are kept separate in the filter. It learns from what you open, track and hide.
- **Items:** say what you want, like "AirPods Pro 3 under $200", or paste a link. Clear names are tracked at once, vague ones show choices. It follows that exact item across stores, lists similar options, and says plainly whether to buy now or wait.
- **Flights:** cheapest places to go from your airport, flights you follow, and posted fare deals.

Only trusted stores count by default: well-known retailers and brands' own stores (`helper/src/trust.js`), plus any you add. Marketplace sellers never set a price. Jomashop counts, and its prices are marked "No manufacturer warranty", because it sells outside the brands' own dealers. Chrono24 is the one marketplace that counts, marked "Marketplace seller, may be pre-owned". Listings marked used are left out unless you ask for used, on an item or an interest.

Recommendations (deals, similar options, picks) also need a well-regarded brand (`helper/src/brands.js`), judged by reputation and not by where it's made. Items you track yourself are never blocked by brand.

An interest can list types, like Flashlights and Multitools. A deal has to be one of them to count, and the filter can narrow to one.

A price turns green only when it's at your target or really low against prices this app (or, for flights, Google) has seen. A store's own "was" price never counts.

Searches are paced to the plan's renewal date. Items, followed flights and trips come first, then interests share the rest by how much they're liked and how often their searches find something. Steady prices are checked less, and moving ones daily. Deal feeds and brand stores cost no searches, so they are read more often. Opening the app never uses a search.

Amazon mostly stays out of Google Shopping in the US, so items and interests take turns between the two. That covers both without extra searches. Only what Amazon sells itself counts, never its marketplace sellers.

- Setup: [SETUP.md](SETUP.md)
- `setup.json` is a locked copy of the owner's interests and airports. Only their setup code opens it. `tools/seal-setup.mjs` makes it.
- Tests: `npm test`
- After changing any app file, raise the number in `sw.js`, or phones keep the old copy.
- Each interest has a color (`HUES` in `ui.js`, `.hue-` in `style.css`). `display.woff` is Instrument Sans Bold, under the license in `display-OFL.txt`.
- No keys or personal details belong in this repo. Keys live only in Cloudflare's encrypted secrets, and what you track lives only in your helper.

App files: `app.js` start-up and helper calls, `screens.js` Deals, Items and Flights, `settings.js`, `ui.js` shared pieces, `chart.js`, `demo.js` sample data.
Helper files: `shelf.js` storage, schedule and alerts, `posts.js` turns deal posts into products, `match.js` what counts as the same item and a good price, `trust.js` which stores count, `brands.js` which brands are worth recommending, `sources.js` where prices come from, `push.js` notifications.

Prices: Google Shopping, Amazon, Google Flights and Google Travel through [SerpApi](https://serpapi.com), stores' own product pages, some brands' own published product lists (`BRAND_STORES` in `sources.js`), and the public feeds of [DealNews](https://www.dealnews.com/rss/) and its categories, [9to5Toys](https://9to5toys.com) and [The Flight Deal](https://www.theflightdeal.com). gun.deals and [Dappered](https://dappered.com) are read only if an interest asks for them. Stores that turn away automated readers are left alone.
