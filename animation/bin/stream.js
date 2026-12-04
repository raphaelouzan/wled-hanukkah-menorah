#!/usr/bin/env node
// Stream the full show to a WLED controller, or render it offline without --play.
import { parseArgs } from 'node:util';
import { createShow } from '../src/frame.js';
import { stream, wledClient } from '../src/wled.js';

const { values } = parseArgs({ options: {
  host: { type: 'string', default: process.env.WLED_HOST },
  night: { type: 'string', default: '1' },
  loops: { type: 'string', default: '1' },
  minutes: { type: 'string' },
  play: { type: 'boolean' },
  help: { type: 'boolean' },
} });

if (values.help) {
  console.log(`usage: menorah-stream [--night 1-8] [--loops n | --minutes m] [--host address] [--play]
  Select a Classic or Living Night hold in WLED first. Without --play the show renders offline.
  The host can also come from WLED_HOST.`);
  process.exit(0);
}

const fail = message => { console.error(message); process.exit(2); };
const night = Number(values.night);
const loops = Number(values.loops);
const seconds = values.minutes === undefined ? undefined : 60 * Number(values.minutes);
if (!Number.isInteger(night) || night < 1 || night > 8) fail('--night must be 1-8');
if (!Number.isInteger(loops) || loops < 1) fail('--loops must be a positive whole number');
if (seconds !== undefined && !(seconds >= 10 && seconds <= 8 * 3600)) fail('--minutes must be between 1/6 and 480');

const show = createShow();
if (!values.play) {
  const duration = seconds ?? show.duration();
  for (let time = 0; time < duration; time += 0.1) show.frame(night, time);
  console.log(`Rendered ${duration.toFixed(1)} s of Night ${night} offline. Add --play to stream it.`);
} else {
  if (!values.host) fail('Give the controller address with --host or WLED_HOST');
  const controller = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => controller.abort());
  try {
    const sent = await stream({ api: wledClient(values.host), show, night, loops: seconds ? 1 : loops,
      seconds, signal: controller.signal });
    console.log(`WLED acknowledged ${sent} frames.`);
  } catch (error) {
    fail(error.message);
  }
}
