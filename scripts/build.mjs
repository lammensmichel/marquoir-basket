// Construit le site publié dans _site/ : numéro de version, liste des clubs + logos intégrés au fichier.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = process.env.OUT_DIR || path.join(root, '_site');
const clubsDir = process.env.CLUBS_DIR || path.join(root, 'clubs');
const build = String(process.env.BUILD_NUMBER || '0');
const version = process.env.APP_VERSION || `1.${build}`;

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ['index.html', 'marquoir.html', 'manifest.webmanifest', 'sw.js', 'icons', 'images'])
  fs.cpSync(path.join(root, f), path.join(out, f), { recursive: true });

// Clubs AWBB : intégrés dans marquoir.html pour marcher sans internet
let clubsJson = '';
const clubsFile = path.join(clubsDir, 'clubs.json');
let nbClubs = 0, nbLogos = 0;
if (fs.existsSync(clubsFile)) {
  const data = JSON.parse(fs.readFileSync(clubsFile, 'utf8'));
  const clubs = (data.clubs || []).map(c => {
    const o = { name: c.name, short: c.short || '', city: c.city || '', ref: c.ref || '' };
    if (c.logo) {
      const p = path.join(clubsDir, c.logo);
      if (fs.existsSync(p)) {
        const ext = path.extname(p).slice(1).toLowerCase();
        const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : ext === 'svg' ? 'image/svg+xml' : 'image/png';
        o.logo = `data:${mime};base64,` + fs.readFileSync(p).toString('base64');
        nbLogos++;
      }
    }
    return o;
  });
  nbClubs = clubs.length;
  clubsJson = JSON.stringify({ updated: data.updated, clubs }).replace(/</g, '\\u003c');
}

const stamp = s => s.replaceAll('__APP_VERSION__', version).replaceAll('__APP_BUILD__', build);
const app = path.join(out, 'marquoir.html');
let html = stamp(fs.readFileSync(app, 'utf8'));
html = html.replace('<!--CLUBS_DATA-->', clubsJson ? `<script type="application/json" id="clubsData">${clubsJson}</script>` : '');
fs.writeFileSync(app, html);
for (const f of ['sw.js', 'index.html']) {
  const p = path.join(out, f);
  fs.writeFileSync(p, stamp(fs.readFileSync(p, 'utf8')));
}
fs.writeFileSync(path.join(out, 'version.json'),
  JSON.stringify({ version, build: Number(build), date: new Date().toISOString() }, null, 2));

for (const f of ['marquoir.html', 'sw.js', 'index.html'])
  if (fs.readFileSync(path.join(out, f), 'utf8').includes('__APP_')) throw new Error(`Version non remplacée dans ${f}`);

console.log(`Construit ${version} — ${nbClubs} clubs, ${nbLogos} logos — marquoir.html ${(html.length / 1024).toFixed(0)} Ko`);
