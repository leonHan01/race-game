import assert from 'node:assert/strict';
import test from 'node:test';
import { MudRuts } from '../src/render/mud-ruts.ts';

// Read the CPU texture at the same world coordinates used by the shader.
function depth(ruts: MudRuts, x: number, z: number) {
  const { data, width } = ruts.texture.image;
  const u = Math.floor((x - ruts.window.x) * width / ruts.window.z);
  const v = Math.floor((z - ruts.window.y) * width / ruts.window.z);
  return (data[v * width + u] - 32) / 480;
}

test('each wheel sweeps a continuous rut with a raised rim, proportional to burial', () => {
  const ruts = new MudRuts();
  ruts.center(48, -30);
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const x = 45 + i;
    ruts.press(i, x, -28, .34, .02 + i * .07);
    ruts.press(i, x, -32, .34, .02 + i * .07);
  }
  for (let z = -28; z >= -32; z -= .125) {
    for (let i = 1; i < 6; i++) assert.ok(depth(ruts, 45 + i, z) > depth(ruts, 44 + i, z));
    assert.equal(depth(ruts, 49.5, z), 0);
  }
  assert.ok(depth(ruts, 50.31, -30) < 0);
  ruts.commit();
  const version = ruts.texture.version;
  ruts.commit();
  assert.equal(ruts.texture.version, version);
});

test('a sinking wheel deepens its pocket and a shallower reverse pass cannot erase it', () => {
  const ruts = new MudRuts();
  ruts.center(48, -30);
  ruts.press(0, 48, -30, .3, .04);
  const shallow = depth(ruts, 48, -30);
  ruts.press(0, 48, -30, .3, .35);
  const deep = depth(ruts, 48, -30);
  assert.ok(deep > shallow && shallow > 0);
  ruts.press(2, 48, -32, .3, .04);
  ruts.press(2, 48, -27, .3, .04);
  assert.equal(depth(ruts, 48, -30), deep);
  assert.ok(depth(ruts, 48, -28) > 0);
});

test('no trail bridges lifted wheels, recovery, teleports, or dry ground', () => {
  const ruts = new MudRuts();
  ruts.center(48, -30);
  ruts.press(0, 48, -18, .3, .1);
  ruts.press(0, 48, -20, .3, 0);
  ruts.press(0, 48, -22, .3, .1);
  assert.equal(depth(ruts, 48, -20), 0);
  ruts.reset(true);
  ruts.press(0, 48, -26, .3, .1);
  assert.equal(depth(ruts, 48, -24), 0);
  ruts.press(0, 48, -38, .3, .1);
  assert.equal(depth(ruts, 48, -32), 0);
  ruts.center(0, 0);
  ruts.press(0, 0, 0, .3, .25);
  assert.equal(depth(ruts, 0, 0), 0);
});

test('page seams, returning and floating-origin shifts preserve impressions until restart', () => {
  const ruts = new MudRuts();
  ruts.center(47, -31);
  ruts.press(5, 47, -31, .36, .28);
  ruts.center(49, -33);
  ruts.press(5, 49, -33, .36, .28);
  const d = depth(ruts, 48, -32);
  assert.ok(d > .2);
  ruts.center(-8200, 30, 8192, 0);
  assert.equal(depth(ruts, -8, 30), 0);
  ruts.center(48, -32);
  assert.equal(depth(ruts, 48, -32), d);
  ruts.reset();
  ruts.center(0, 0);
  ruts.center(48, -32);
  assert.equal(depth(ruts, 48, -32), 0);
});

test('long trips evict old pages, never repeating them on untouched ground', () => {
  const ruts = new MudRuts();
  ruts.center(48, -30);
  ruts.press(1, 48, -30, .32, .1);
  for (let i = 1; i <= 300; i++) {
    const x = 1, z = 8 * i + 12;
    ruts.center(x, z);
    assert.equal(depth(ruts, x, z), 0);
    ruts.press(1, x, z, .32, .24);
    assert.ok(depth(ruts, x, z) > 0);
  }
  ruts.center(48, -30);
  assert.equal(depth(ruts, 48, -30), 0);
});
