# Setup

About 15 minutes, in order. It's the same routine as Plate. Never paste a key into a chat or into this repo. Menu names can differ slightly.

## 1. Turn on the website
1. Open https://github.com/ryan11406/price-tracker/settings/pages
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`. Tap **Save**.
3. Wait a few minutes. On your iPhone open https://ryan11406.github.io/price-tracker/ in Safari.
4. Tap **Share**, then **Add to Home Screen**. Use the Home Screen app from now on. Alerts only work there.

## 2. Deploy the helper
1. Go to https://dash.cloudflare.com, then **Workers & Pages** > **Create application**.
2. Choose to import a GitHub repository. Give Cloudflare access to `price-tracker`.
3. Project name: `price-helper` (exactly). Open advanced settings and set the root directory (or path) to `helper`. Leave the deploy command as `npx wrangler deploy`.
4. Tap **Deploy**. Copy the address, like `https://price-helper.yourname.workers.dev`.

The three-hour schedule is set up by the deploy. It's one of the five schedules the free plan allows.

## 3. Lock it to you
1. In the Home Screen app, tap **Connect**, then **Make a code and copy it**.
2. Cloudflare > `price-helper` > **Settings** > **Variables and Secrets** > **Add**. Type: **Secret**. Name: `ACCESS_CODE`. Paste, then **Deploy**.
3. In the app, enter the helper address and tap **Save and test**.

Use a new code, not Plate's.

## 4. SerpApi (store and flight searches)
1. Make a free account at https://serpapi.com. The free plan is 250 searches a month. Don't choose a paid plan.
2. Copy your API key from the dashboard.
3. Add it in Cloudflare the same way, as a secret named `SERPAPI_KEY`.

Without it, product links and deal posts still work.

## 5. Make it yours
1. If you have a setup code, paste it in **Settings** > **Helper** > **Setup code** and tap **Save and test**. That sets your interests and airports, and keeps them up to date, so skip to step 4.
2. **Flights** tab: enter your home airport codes. Several nearby ones are fine, like JFK, LGA.
3. **Settings** > **Interests**: change the four starter ones.
4. **Settings** > **Alerts** > **Turn on alerts on this phone**. A test alert arrives within a few seconds.
5. Tap **+** and track something.

It needs four days of prices before it can say what's usual for an item. A target price works from the first check.
