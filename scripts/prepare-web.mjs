import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'www');

// Only bundle static web assets required at runtime.
// Native/backend/build files (functions/, .github/, android/, scripts/, node_modules/) are excluded.
const COPY_FILES = [
  'index.html',
  '404.html',
  'manifest.json',
  'shim.js',
  'helper_hut_icon.jpg',
  'zzhus_icon.jpg'
];

const COPY_DIRS = [
  'assets',
  'css',
  'data',
  'fonts',
  'img',
  'js'
];

// Clean output directory
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let fileCount = 0;

function countFiles(dir) {
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countFiles(fullPath);
    else count += 1;
  }
  return count;
}

for (const file of COPY_FILES) {
  const src = path.join(rootDir, file);
  const dest = path.join(outDir, file);
  if (!fs.existsSync(src)) {
    console.warn(`[prepare-web] WARN: missing file ${file}, skipping`);
    continue;
  }
  fs.copyFileSync(src, dest);
  fileCount += 1;
}

for (const dir of COPY_DIRS) {
  const src = path.join(rootDir, dir);
  const dest = path.join(outDir, dir);
  if (!fs.existsSync(src)) {
    console.warn(`[prepare-web] WARN: missing directory ${dir}, skipping`);
    continue;
  }
  fs.cpSync(src, dest, { recursive: true });
  fileCount += countFiles(dest);
}

// Replace service-worker.js inside the APK bundle only (source repo file stays untouched).
// Capacitor already serves all local assets from inside the APK; a cache-first SW would
// risk serving stale JS/CSS after an APK upgrade.
const cleanupSw = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.registration.unregister())
      .then(() => self.clients.claim())
  );
});
`;
fs.writeFileSync(path.join(outDir, 'service-worker.js'), cleanupSw, 'utf8');
fileCount += 1;

console.log(`[prepare-web] Prepared ${fileCount} files in www/`);
