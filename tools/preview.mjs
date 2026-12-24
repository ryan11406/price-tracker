// Packs the app into one file with its sample prices, for a quick look without setting anything up.
// node tools/preview.mjs out.html
import { readFileSync, writeFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const code = ['touch.js', 'store.js', 'setup.js', 'airports.js', 'chart.js', 'ui.js', 'screens.js', 'settings.js', 'demo.js', 'app.js'].map((f) => read(f)
  .replace(/^import .*;$/gm, '').replace(/^export /gm, '').replace("'serviceWorker' in navigator && ", 'false && ').replace(/^let app; .*$|^const useApp = .*$/gm, '').replace(/^useApp\(app\);$/gm, '')).join('\n');
writeFileSync(process.argv[2], read('index.html').replace(/^<meta http-equiv.*\n|^<link .*\n/gm, '').replace('</head>', () => `<style>\n${read('style.css')}</style>\n</head>`)
  .replace('<script type="module" src="app.js"></script>', () => `<script type="module">\n${code}</script>`));
