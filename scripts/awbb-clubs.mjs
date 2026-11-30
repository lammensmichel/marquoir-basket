// Récupère la liste des clubs AWBB et leurs logos (réduits à 128 px) dans clubs/.
// Usage : npm run clubs            → liste des clubs (site AWBB) + logos
//         npm run clubs -- --logos → re-télécharge seulement les logos à partir de clubs/clubs.json
// Le site awbb.be charge ses données via un proxy WordPress qui demande le nonce de la page.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import crypto from 'node:crypto';

const PAGE = 'https://www.awbb.be/les-clubs-awbb/';
const PROXY = 'https://www.awbb.be/wp-json/bpleagues/v1/proxy';
const UA = 'Mozilla/5.0 (compatible; MarquoirBasket/1.0)';
// Même règle que le site AWBB (getImgUrl) : les chemins « uploads/... » sont servis par gestion.awbb.be
const IMG_BASE = 'https://gestion.awbb.be/lms_league_ws/public/img/';
const imgUrl = p => /^https?:/i.test(p) ? p : IMG_BASE + String(p).replace(/^\/+/, '');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dir = path.join(root, 'clubs');
const logos = path.join(dir, 'logos');
fs.mkdirSync(logos, { recursive: true });

const logosOnly = process.argv.includes('--logos');
let list;
if (logosOnly) {
  list = JSON.parse(fs.readFileSync(path.join(dir, 'clubs.json'), 'utf8')).clubs
    .map(c => ({ id: c.id, reference: c.ref, name: c.name, short_name: c.short, city: c.city, logo_img_url: c.src }));
} else {
const page = await fetch(PAGE, { headers: { 'User-Agent': UA, 'Accept-Language': 'fr-BE,fr' } });
const pageHtml = await page.text();
const nonce = (pageHtml.match(/"rest_nonce"\s*:\s*"([a-f0-9]+)"/i) || [])[1];
if (!nonce) throw new Error('rest_nonce introuvable sur la page AWBB');
const cookie = (page.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');

const res = await fetch(`${PROXY}?_path=club`, { headers: { 'User-Agent': UA, 'X-WP-Nonce': nonce, Cookie: cookie, Accept: 'application/json' } });
if (!res.ok) throw new Error(`Liste des clubs : HTTP ${res.status}`);
const raw = await res.json();
list = raw.elements || raw.data || raw;
if (!Array.isArray(list) || !list.length) throw new Error('Liste des clubs vide ou format inattendu');
}

// Logos déjà présents : on ne ré-encode que si l'image AWBB a changé (empreinte h)
const previous = new Map();
try { for (const c of JSON.parse(fs.readFileSync(path.join(dir, 'clubs.json'), 'utf8')).clubs) previous.set(c.id, c); } catch {}
const clubs = [];
let ok = 0;
for (const c of list) {
  const id = c.id ?? c.awbbId;
  const club = { id, ref: c.reference ? String(c.reference) : '', name: (c.name || '').trim(), short: (c.short_name || '').trim(), city: (c.city || '').trim(), src: c.logo_img_url || '', logo: null };
  const url = c.logo_img_url;
  if (url && !/default_club/i.test(url)) {
    try {
      const r = await fetch(imgUrl(url), { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error(r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      const file = `${id}.png`;
      club.h = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);
      const old = previous.get(id);
      if (old && old.h === club.h && old.logo && fs.existsSync(path.join(dir, old.logo))) { club.logo = old.logo; ok++; await new Promise(r => setTimeout(r, 120)); if (club.name) clubs.push(club); continue; }
      await sharp(buf).resize(128, 128, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toFile(path.join(logos, file));
      club.logo = `logos/${file}`; ok++;
    } catch (e) { console.warn(`  logo manquant pour ${club.name} : ${e.message}`); }
    await new Promise(r => setTimeout(r, 120));
  }
  if (club.name) clubs.push(club);
}
clubs.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
// La date ne change que si la liste a vraiment changé (sinon pas de nouvelle version publiée)
const file = path.join(dir, 'clubs.json');
let updated = new Date().toISOString().slice(0, 10);
try { const old = JSON.parse(fs.readFileSync(file, 'utf8')); if (JSON.stringify(old.clubs) === JSON.stringify(clubs)) updated = old.updated; } catch {}
fs.writeFileSync(file, JSON.stringify({ updated, source: 'awbb.be', clubs }, null, 1));
console.log(`${clubs.length} clubs, ${ok} logos enregistrés dans clubs/`);
