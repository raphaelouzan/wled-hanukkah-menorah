#!/usr/bin/env node
// Write a presets.json for WLED's Config → Security & Updates → Restore presets.
//   menorah-presets <effects.json> [existing presets.json] > presets.json
// effects.json is the controller's effect list: curl http://<controller>/json/eff
import { readFileSync } from 'node:fs';
import { buildPresets, mergePresets } from '../src/presets.js';

const [effectsFile, existingFile] = process.argv.slice(2);
if (!effectsFile) {
  console.error('usage: menorah-presets <effects.json> [existing-presets.json] > presets.json');
  process.exit(2);
}
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const generated = buildPresets(read(effectsFile));
const presets = existingFile ? mergePresets(read(existingFile), generated) : { 0: {}, ...generated };
process.stdout.write(JSON.stringify(presets) + '\n');
