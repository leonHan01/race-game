// Rebuild the map guide with node --import tsx scripts/velocity-maps.mjs
import { writeFileSync } from 'node:fs';
import { CITIES, CITY_STAGES, HIKARI_PASS } from '../src/content/city-maps.ts';
import { STAGES } from '../src/content/stages.ts';
import { roadCurve } from '../src/content/road-curve.ts';

const routes = [...STAGES.filter(s => s.velocity), ...CITY_STAGES];
const cards = routes.map((stage, i) => {
  const city = stage.city && CITIES[stage.city];
  const route = city ? undefined : roadCurve(stage.points, true);
  const west = city ? stage.city === 'hikari' ? Math.min(...HIKARI_PASS.map(p => p.x)) : city.west : Math.min(...route.points.map(p => p.x));
  const east = city ? city.east : Math.max(...route.points.map(p => p.x));
  const north = city ? city.north : Math.min(...route.points.map(p => p.z));
  const south = city ? city.south : Math.max(...route.points.map(p => p.z));
  const scale = Math.min(200 / (east - west), 152 / (south - north));
  const xy = ({ x, z }) => [Math.round(126 + (x - (west + east) / 2) * scale), Math.round(168 + (z - (north + south) / 2) * scale)];
  const point = (p, r, color) => {
    const [x, y] = xy(p);
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#16212b" stroke-width="1.5"/>`;
  };
  const path = (data, color, width) => `<path d="${data}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  let drawing = '';
  if (city) {
    for (const bridge of [false, true]) {
      const lines = city.streets.filter(s => s.bridge === bridge).map(({x, z, eastWest, length}) => {
        const dx = eastWest ? length / 2 : 0, dz = eastWest ? 0 : length / 2;
        return 'M' + xy({ x: x - dx, z: z - dz }) + 'L' + xy({ x: x + dx, z: z + dz });
      }).join('');
      if (lines) drawing += path(lines, bridge ? '#fabf6c' : '#91bfcc', 2);
    }
    if (stage.city === 'hikari') drawing += path('M' + HIKARI_PASS.filter((_, i) => i % 2 === 0).map(xy).join('L'), '#fabf6c', 2);
    for (const p of city.starts) drawing += point(p, 3.7, '#ffce78');
  } else {
    const line = 'M' + route.points.filter((_, i) => i % 7 === 0).map(xy).join('L') + 'Z';
    drawing += path(line, '#364856', 10) + path(line, ['#f5b3c4','#90d9a2','#ebb269','#53c7a2','#7ed7ec','#f2835d','#b5ddff','#ff946b'][i], 4);
    drawing += point(route.points[0], 6, '#ffce78');
    for (const jump of stage.jumps ?? []) drawing += point(route.points[route.distances.findIndex(d => d >= jump.distance)], 4.5, '#ffffff');
  }
  const desc = city ? city.starts.length + ' 个出发点' : (route.length / 1000).toFixed(3) + ' km';
  return `<g transform="translate(${30 + (i % 5) * 267} ${99 + Math.floor(i / 5) * 317})">
    <rect width="251" height="300" rx="14" fill="#192833"/>
    <text x="19" y="34" font-size="20" font-weight="bold">${stage.name}</text>
    <text x="19" y="58" fill="#a6bdc9" font-size="13" letter-spacing="1">${stage.number} / ${stage.english}</text>
    ${drawing}
    <text x="19" y="281" font-size="15" fill="#b4cbd7">${stage.surface}</text>
    <text x="232" y="281" font-size="15" text-anchor="end" fill="#ffce78">${desc}</text>
  </g>`;
});
writeFileSync(new URL('../docs/previews/velocity-maps.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" width="1380" height="745" viewBox="0 0 1380 745" font-family="Arial, PingFang SC, sans-serif" fill="#f4f5ec">
  <title>Velocity 地图总览</title>
  <rect width="1380" height="745" fill="#101923"/>
  <text x="30" y="61" font-size="32" font-weight="bold">VELOCITY　地图总览</text>
  <text x="1348" y="59" text-anchor="end" font-size="17" fill="#c3d0d9">北向上　 /　 各图独立缩放　 /　 金色圆点为出发点，白色圆点为跳坡</text>
  ${cards.join('\n')}
</svg>\n`);
