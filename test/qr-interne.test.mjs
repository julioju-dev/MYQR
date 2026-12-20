// Test de la route interne GET /api/interne/qr.png sur le vrai serveur construit (server.mjs).
// Lancer : npm test (construit server.mjs puis lance ce fichier).
// Le serveur tourne dans un dossier temporaire : le .env du projet n'est pas lu.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jsQR from 'jsqr';
import pngjs from 'pngjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const serveur = path.resolve(ici, '..', 'server.mjs');
const CLE = 'cle-de-test-' + 'a'.repeat(52);
const COMPTE = '123456789012345678';

function lancer(env, port) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'myqr-test-'));
  const enfant = spawn(process.execPath, [serveur], {
    cwd: dossier,
    env: { PATH: process.env.PATH, NODE_ENV: 'production', PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const pret = new Promise((ok, ko) => {
    enfant.stdout.on('data', (d) => { if (String(d).includes('listening')) ok(); });
    enfant.on('exit', (c) => ko(new Error('serveur arrêté : ' + c)));
    setTimeout(() => ko(new Error('serveur pas prêt')), 10000).unref();
  });
  return { enfant, pret, dossier };
}

const PORT = 39000 + Math.floor(Math.random() * 500);
const PORT_SANS_CLE = PORT + 1;
let a, b;

before(async () => {
  a = lancer({ MYQR_CLE_INTERNE: CLE, MYQR_COMPTE_DISCORD: COMPTE }, PORT);
  b = lancer({}, PORT_SANS_CLE);
  await Promise.all([a.pret, b.pret]);
});
after(() => {
  for (const s of [a, b]) { s?.enfant.kill(); if (s) rmSync(s.dossier, { recursive: true, force: true }); }
});

function url(params, port = PORT) {
  return `http://127.0.0.1:${port}/api/interne/qr.png?` + new URLSearchParams(params);
}

test('bonne clé : PNG qui se relit, taille demandée, pas de cache', async () => {
  const texte = 'https://www.instagram.com/boucheriesimon/';
  const r = await fetch(url({ texte, taille: '300' }), { headers: { 'X-Cle-Interne': CLE } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const png = pngjs.PNG.sync.read(Buffer.from(await r.arrayBuffer()));
  assert.equal(png.width, 300);
  const lu = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.equal(lu?.data, texte);
});

test('bonne clé : couleurs, accents, tel:', async () => {
  for (const texte of ['tel:+33327000000', 'Boucherie Simon — côte de bœuf']) {
    const r = await fetch(url({ texte, couleur: '#8B1E2D', fond: '#FFFFFF', niveau: 'H' }), {
      headers: { 'X-Cle-Interne': CLE },
    });
    assert.equal(r.status, 200, texte);
    const png = pngjs.PNG.sync.read(Buffer.from(await r.arrayBuffer()));
    assert.equal(png.width, 600);
  }
});

test('mauvaise clé : 403 ; pas de clé : 403', async () => {
  let r = await fetch(url({ texte: 'x' }), { headers: { 'X-Cle-Interne': 'mauvaise' } });
  assert.equal(r.status, 403);
  r = await fetch(url({ texte: 'x' }));
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('cache-control'), 'no-store');
});

test('clé non configurée : 503', async () => {
  const r = await fetch(url({ texte: 'x' }, PORT_SANS_CLE), { headers: { 'X-Cle-Interne': 'x' } });
  assert.equal(r.status, 503);
});

test('paramètres invalides : 400 avec un message clair', async () => {
  const cas = [
    [{ texte: 'a'.repeat(501) }, /trop long/],
    [{ texte: 'x', couleur: 'rouge' }, /Couleur invalide/],
    [{ texte: 'x', fond: '#FFF' }, /fond invalide/],
    [{ texte: 'x', taille: '100' }, /Taille invalide/],
    [{ texte: 'x', taille: '2000' }, /Taille invalide/],
    [{ texte: 'x', niveau: 'Z' }, /Niveau invalide/],
    [{ texte: 'javascript:alert(1)' }, /refusée/],
    [{}, /manquant/],
  ];
  for (const [p, attendu] of cas) {
    const r = await fetch(url(p), { headers: { 'X-Cle-Interne': CLE } });
    assert.equal(r.status, 400, JSON.stringify(p).slice(0, 60));
    const j = await r.json();
    assert.match(j.error, attendu);
  }
});

test('500 caractères : accepté', async () => {
  const r = await fetch(url({ texte: 'https://exemple.fr/' + 'a'.repeat(481) }), { headers: { 'X-Cle-Interne': CLE } });
  assert.equal(r.status, 200);
});

test('couleur = fond : le QR ne se relit pas, erreur 422', async () => {
  const r = await fetch(url({ texte: 'x', couleur: '#FFFFFF', fond: '#FFFFFF' }), { headers: { 'X-Cle-Interne': CLE } });
  assert.equal(r.status, 422);
});

// v0.2.0 : garder le QR dans l'historique MyQr du propriétaire.
function historique() {
  const f = path.join(a.dossier, '.data', 'discord_history', `${COMPTE}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
}

test('sans « garder » : rien n\'est enregistré', async () => {
  const r = await fetch(url({ texte: 'https://exemple.fr/sans' }), { headers: { 'X-Cle-Interne': CLE } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-myqr-garde'), 'non');
  assert.equal(historique().some((i) => i.content?.url === 'https://exemple.fr/sans'), false);
});

test('garder=1 : une entrée par affiche, remplacée quand on refait le QR', async () => {
  const h = { headers: { 'X-Cle-Interne': CLE } };
  let r = await fetch(url({ texte: 'https://exemple.fr/un', garder: '1', ref: 'affiche-42', nom: 'Promo côte de bœuf' }), h);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-myqr-garde'), 'oui');
  r = await fetch(url({ texte: 'Bonjour', garder: '1', ref: 'affiche-42', nom: 'Promo côte de bœuf' }), h);
  assert.equal(r.headers.get('x-myqr-garde'), 'oui');
  const items = historique().filter((i) => i.id === 'tvb-affiche-42');
  assert.equal(items.length, 1);
  assert.equal(items[0].name, 'TV Boucherie · Promo côte de bœuf');
  assert.deepEqual(items[0].content, { type: 'text', text: 'Bonjour' });
  assert.match(items[0].previewDataUrl, /^data:image\/png;base64,/);
});

test('garder=1 avec une ref invalide ou sans compte : QR fait, pas gardé', async () => {
  let r = await fetch(url({ texte: 'x', garder: '1', ref: '../../etc' }), { headers: { 'X-Cle-Interne': CLE } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-myqr-garde'), 'non');
  r = await fetch(url({ texte: 'x', garder: '1', ref: 'ok' }, PORT_SANS_CLE), { headers: { 'X-Cle-Interne': 'x' } });
  assert.equal(r.status, 503);
});
