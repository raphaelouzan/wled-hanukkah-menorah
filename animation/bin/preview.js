#!/usr/bin/env node
// Serve the browser preview on this computer only (ES modules need http, not file://).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const port = Number(process.env.PORT) || 8000;

createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  if (path === '/') return response.writeHead(302, { Location: '/preview/' }).end();
  const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path));
  const allowed = [join(root, 'preview') + sep, join(root, 'src') + sep].some(dir => file.startsWith(dir));
  try {
    if (!allowed || !types[extname(file)]) throw new Error('not served');
    response.writeHead(200, { 'Content-Type': types[extname(file)] });
    response.end(await readFile(file));
  } catch {
    response.writeHead(404).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Preview at http://localhost:${port}/preview/`));
