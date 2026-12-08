import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(path.join(distDir, 'vendor'), { recursive: true });

fs.copyFileSync(path.join(rootDir, 'index.html'), path.join(distDir, 'index.html'));
fs.cpSync(path.join(rootDir, 'css'), path.join(distDir, 'css'), { recursive: true });
fs.cpSync(path.join(rootDir, 'js'), path.join(distDir, 'js'), { recursive: true });

fs.copyFileSync(
  path.join(rootDir, 'node_modules/three/build/three.module.min.js'),
  path.join(distDir, 'vendor/three.module.js')
);
fs.copyFileSync(
  path.join(rootDir, 'node_modules/socket.io-client/dist/socket.io.esm.min.js'),
  path.join(distDir, 'vendor/socket.io.esm.min.js')
);

console.log('[Build] Built frontend static bundle into dist/');
