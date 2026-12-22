import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Connect, PreviewServer, ViteDevServer } from 'vite';
import { showroomModels, showroomPaths } from '../src/ui/showroom-catalog';

const models = new Map<string, { name: string; vehicleIds: string[] }>();
showroomPaths.forEach(({ brand, model }, index) => {
  const entry = models.get(model.id) ?? { name: `${brand.name} ${model.name}`, vehicleIds: [] };
  entry.vehicleIds.push(showroomModels[index].id);
  models.set(model.id, entry);
});

// Both Vite commands also listen on the LAN. Only the local game can edit the project.
export function satisfactionMiddleware(file: string): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (req.url?.split('?', 1)[0] !== '/__showroom/satisfied') return next();
    const host = req.headers.host;
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
      || !host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)
      || (req.method !== 'GET' && req.headers.origin !== `http://${host}`)) {
      res.writeHead(403).end();
      return;
    }
    try {
      const entries = JSON.parse(readFileSync(file, 'utf8'));
      if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw Error('Invalid satisfaction list');
      if (req.method !== 'GET') {
        const id = new URL(req.url, 'http://localhost').searchParams.get('id') ?? '';
        if (!models.has(id) || (req.method !== 'PUT' && req.method !== 'DELETE')) {
          res.writeHead(400).end();
          return;
        }
        if (req.method === 'PUT') entries[id] = models.get(id);
        else delete entries[id];
        // Apply one change at a time and never expose a half-written list.
        const temp = file + '.' + process.pid + '.tmp';
        writeFileSync(temp, JSON.stringify(entries, null, 2) + '\n');
        renameSync(temp, file);
      }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(Object.keys(entries)));
    } catch {
      res.writeHead(500).end();
    }
  };
}

export function installSatisfaction(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(satisfactionMiddleware(resolve(server.config.root, 'showroom-satisfied.json')));
}
