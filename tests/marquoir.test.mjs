// Tests du marquoir : on charge la vraie page dans un navigateur simulé (jsdom) et on joue un match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { JSDOM } from 'jsdom';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function boot(html = fs.readFileSync(path.join(root, 'marquoir.html'), 'utf8')) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/marquoir.html', pretendToBeVisual: true });
  const w = dom.window;
  return { w, ev: code => w.eval(code), close: () => w.close() };
}

test('formats des chronos', () => {
  const { ev, close } = boot();
  assert.equal(ev("fmtGame(600000)"), '10:00');
  assert.equal(ev("fmtGame(60000)"), '1:00');
  assert.equal(ev("fmtGame(59999)"), '59.9');
  assert.equal(ev("fmtGame(0)"), '0.0');
  assert.equal(ev("fmtShot(24000)"), '24');
  assert.equal(ev("fmtShot(4300)"), '4.3');
  assert.equal(ev("fmtShot(0)"), '0');
  assert.equal(ev("parseTime('7:32')"), 452000);
  assert.equal(ev("parseTime('45,3')"), 45300);
  assert.equal(ev("parseTime('abc')"), null);
  close();
});

test('score, annulation et arrêt du chrono dans les 2 dernières minutes', () => {
  const { ev, close } = boot();
  ev("newMatch(); newMatch();");
  ev("addScore('home',3); addScore('home',2); addScore('away',1)");
  assert.equal(ev("S.home.score"), 5);
  assert.equal(ev("S.away.score"), 1);
  ev("undo()");
  assert.equal(ev("S.away.score"), 0);
  ev("addScore('away',-1)");
  assert.equal(ev("S.away.score"), 0, 'jamais de score négatif');
  ev("S.period=4; game.set(90000); toggleGame(); addScore('home',2)");
  assert.equal(ev("game.running"), false, 'panier dans les 2 dernières minutes → chrono arrêté');
  close();
});

test('fautes des joueurs et d\'équipe, exclusion, prolongation', () => {
  const { ev, close } = boot();
  ev("newMatch(); newMatch(); S.home.players=parseRoster('4 Dupont\\n#7 Martin\\n7 Doublon\\n12', []); buildTeams();");
  assert.equal(ev("S.home.players.length"), 3, 'numéros en double ignorés');
  for (let i = 0; i < 5; i++) ev("playerFoul('home',1,1)");
  assert.equal(ev("S.home.players[1].f"), 5);
  assert.equal(ev("teamFouls('home')"), 5);
  assert.match(ev("flashMsg.text"), /EXCLU/);
  ev("playerFoul('home',1,-1)");
  assert.equal(ev("teamFouls('home')"), 4);
  ev("nextPeriod()");
  assert.equal(ev("teamFouls('home')"), 0, 'fautes d\'équipe remises à zéro à chaque période');
  ev("S.period=4; teamFoulAdj('away',1); teamFoulAdj('away',1); nextPeriod()");
  assert.equal(ev("isOT()"), true);
  assert.equal(ev("teamFouls('away')"), 2, 'en prolongation, les fautes de la 4e période continuent');
  assert.equal(ev("game.ms"), 5 * 60000);
  close();
});

test('temps morts FIBA', () => {
  const { ev, close } = boot();
  ev("newMatch(); newMatch();");
  assert.equal(ev("toRemaining('home')"), 2);
  ev("callTimeout('home'); endTimeout(); callTimeout('home'); endTimeout(); callTimeout('home'); endTimeout();");
  assert.equal(ev("toRemaining('home')"), 0, 'pas plus de 2 en 1re mi-temps');
  ev("S.period=3; game.set(600000)");
  assert.equal(ev("toRemaining('home')"), 3);
  ev("S.period=4; game.set(100000)");
  assert.equal(ev("toRemaining('home')"), 2, 'max 2 dans les 2 dernières minutes');
  close();
});

test('chrono des tirs éteint quand le temps de jeu est plus court', () => {
  const { ev, close } = boot();
  ev("newMatch(); newMatch(); game.set(20000); shot.set(24000)");
  assert.equal(ev("shotBlank()"), true);
  ev("game.set(300000)");
  assert.equal(ev("shotBlank()"), false);
  close();
});

test('match restauré après fermeture du navigateur', () => {
  const a = boot();
  a.ev("newMatch(); newMatch(); addScore('home',3); S.period=2; game.set(123000); save();");
  const saved = a.w.localStorage.getItem('marquoir-basket-v1');
  a.close();
  const b = boot();
  b.w.localStorage.setItem('marquoir-basket-v1', saved);
  b.ev("load()");
  assert.equal(b.ev("S.home.score"), 3);
  assert.equal(b.ev("S.period"), 2);
  assert.equal(b.ev("game.running"), false);
  b.close();
});

test('construction : version, clubs et logos intégrés, recherche hors ligne', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mqb-'));
  const clubs = path.join(tmp, 'clubs');
  fs.mkdirSync(path.join(clubs, 'logos'), { recursive: true });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  fs.writeFileSync(path.join(clubs, 'logos', '1.png'), png);
  fs.writeFileSync(path.join(clubs, 'clubs.json'), JSON.stringify({ updated: '2026-11-30', clubs: [
    { id: 1, ref: '1223', name: 'Royal Basket Club Liège', short: 'RBC Liège', city: 'Liège', logo: 'logos/1.png' },
    { id: 2, ref: '0042', name: 'Basket Namur', short: '', city: 'Namur', logo: null },
  ] }));
  const out = path.join(tmp, 'site');
  execFileSync('node', [path.join(root, 'scripts/build.mjs')], { env: { ...process.env, OUT_DIR: out, CLUBS_DIR: clubs, BUILD_NUMBER: '42' } });
  const html = fs.readFileSync(path.join(out, 'marquoir.html'), 'utf8');
  assert.ok(!html.includes('__APP_'), 'version remplacée');
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'version.json'), 'utf8')).build, 42);
  assert.match(fs.readFileSync(path.join(out, 'sw.js'), 'utf8'), /const VERSION = '1\.42'/);
  const { ev, close } = boot(html);
  assert.equal(ev("APP_VERSION"), '1.42');
  assert.equal(ev("embeddedClubs().length"), 2);
  assert.equal(ev("searchClubs(embeddedClubs(),'liege').length"), 1, 'recherche sans accents');
  assert.equal(ev("searchClubs(embeddedClubs(),'1223')[0].short"), 'RBC Liège', 'recherche par matricule');
  assert.match(ev("embeddedClubs()[0].logo"), /^data:image\/png;base64,/, 'logo intégré, pas besoin d\'internet');
  close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
