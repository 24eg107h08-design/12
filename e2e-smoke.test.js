import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('Frontend index.html and vendor dependencies are present and well-formed', () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('id="game-canvas"'));
  assert.ok(html.includes('data-nav="garage"'));
  assert.ok(html.includes('data-nav="settings"'));
  assert.ok(html.includes('/vendor/three.module.js'));

  const threePath = path.join(rootDir, 'node_modules/three/build/three.module.min.js');
  const ioPath = path.join(rootDir, 'node_modules/socket.io-client/dist/socket.io.esm.min.js');
  assert.equal(fs.existsSync(threePath), true);
  assert.equal(fs.existsSync(ioPath), true);
});
