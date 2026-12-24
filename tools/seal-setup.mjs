// Locks a setup for the app. The plain file and the code stay out of this repo.
// SETUP_CODE=... node tools/seal-setup.mjs plain-setup.json
import { readFileSync, writeFileSync } from 'node:fs';
import { lockSetup, openSetup } from '../setup.js';
const setup = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if ((process.env.SETUP_CODE || '').replace(/[^A-Za-z0-9]/g, '').length < 16) throw new Error('SETUP_CODE needs at least 16 letters and digits.');
const box = await lockSetup(setup, process.env.SETUP_CODE);
await openSetup(box, process.env.SETUP_CODE);
writeFileSync(new URL('../setup.json', import.meta.url), JSON.stringify(box) + '\n');
console.log(`Locked version ${box.v}`);
