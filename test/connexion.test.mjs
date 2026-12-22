// Connexion Google / GitHub / Discord sur le vrai serveur construit, avec de faux fournisseurs :
// test/faux-fournisseurs.mjs remplace fetch dans le serveur. Aucune requête ne sort de la machine.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ici = path.dirname(fileURLToPath(import.meta.url));
const serveur = path.resolve(ici, '..', 'server.mjs');
const faux = pathToFileURL(path.join(ici, 'faux-fournisseurs.mjs')).href;
const SITE = 'https://myqr.exemple.fr';
const DISCORD = '123456789012345678';
const REGLAGES = {
  GOOGLE_CLIENT_ID: 'id-google', GOOGLE_CLIENT_SECRET: 'secret-google',
  GITHUB_CLIENT_ID: 'id-github', GITHUB_CLIENT_SECRET: 'secret-github',
  DISCORD_CLIENT_ID: 'id-discord', DISCORD_CLIENT_SECRET: 'secret-discord',
};
const RETOURS = {
  google: '/auth/callback/google',
  github: '/auth/callback/github',
  discord: '/auth/callback',
};

function lancer(env, port) {
  const dossier = mkdtempSync(path.join(tmpdir(), 'myqr-test-'));
  const s = { dossier, journal: '', base: `http://127.0.0.1:${port}` };
  // Historique Discord existant avant cette version.
  mkdirSync(path.join(dossier, '.data', 'discord_history'), { recursive: true });
  writeFileSync(
    path.join(dossier, '.data', 'discord_history', `${DISCORD}.json`),
    JSON.stringify([{ id: 'ancien', name: 'Ancien QR', updatedAt: '2026-12-17T00:00:00.000Z' }])
  );
  s.enfant = spawn(process.execPath, ['--import', faux, serveur], {
    cwd: dossier,
    env: { PATH: process.env.PATH, NODE_ENV: 'production', APP_URL: SITE, PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  s.enfant.stderr.on('data', (d) => { s.journal += d; });
  s.pret = new Promise((ok, ko) => {
    s.enfant.stdout.on('data', (d) => { s.journal += d; if (String(d).includes('listening')) ok(); });
    s.enfant.on('exit', (c) => ko(new Error('serveur arrêté : ' + c + s.journal)));
    setTimeout(() => ko(new Error('serveur pas prêt')), 10000).unref();
  });
  return s;
}

const PORT = 39600 + Math.floor(Math.random() * 300);
let a, vide;
before(async () => {
  a = lancer(REGLAGES, PORT);
  // Google à moitié réglé : compte comme non réglé.
  vide = lancer({ GOOGLE_CLIENT_ID: 'x' }, PORT + 1);
  await Promise.all([a.pret, vide.pret]);
});
after(() => {
  for (const s of [a, vide]) { s?.enfant.kill(); if (s) rmSync(s.dossier, { recursive: true, force: true }); }
});

const cookieDe = (r, nom) => r.headers.getSetCookie().find((c) => c.startsWith(nom + '=')) ?? '';
const valeur = (c) => c.split(';')[0];

async function depart(f) {
  const r = await fetch(`${a.base}/api/auth/url/${f}`);
  assert.equal(r.status, 200);
  const url = new URL((await r.json()).url);
  return { url, state: url.searchParams.get('state'), brut: cookieDe(r, 'oauth_state_nonce'), cookie: valeur(cookieDe(r, 'oauth_state_nonce')) };
}
function retour(f, params, cookie) {
  return fetch(`${a.base}${RETOURS[f]}?${new URLSearchParams(params)}`, { headers: cookie ? { Cookie: cookie } : {} });
}
/** Connexion complète. Le « code » dit au faux fournisseur quel compte répondre. */
async function connecter(f, compte, dejaConnecte = '') {
  const d = await depart(f);
  const defi = d.url.searchParams.get('code_challenge') ?? '';
  const r = await retour(f, { code: `${compte}|${defi}`, state: d.state }, [d.cookie, dejaConnecte].filter(Boolean).join('; '));
  return { r, session: valeur(cookieDe(r, 'oauth_session')) };
}
const statut = async (session) => (await fetch(`${a.base}/api/auth/status`, { headers: { Cookie: session } })).json();
const historique = async (session) => (await fetch(`${a.base}/api/history`, { headers: { Cookie: session } })).json();
const garder = (session, id, origine = SITE) => fetch(`${a.base}/api/history`, {
  method: 'POST', headers: { Cookie: session, Origin: origine, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, name: id }),
});

test('départ : adresse de retour de la configuration, portées sans e-mail, PKCE, cookie protégé', async () => {
  const portees = { google: 'openid profile', github: null, discord: 'identify' };
  for (const f of Object.keys(RETOURS)) {
    const d = await depart(f);
    assert.equal(d.url.searchParams.get('redirect_uri'), SITE + RETOURS[f]);
    assert.equal(d.url.searchParams.get('client_id'), `id-${f}`);
    assert.equal(d.url.searchParams.get('scope'), portees[f]);
    assert.equal(d.url.searchParams.get('code_challenge_method'), f === 'discord' ? null : 'S256');
    assert.match(d.state, /^[0-9a-f]{64}$/);
    for (const attendu of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=600']) assert.ok(d.brut.includes(attendu), attendu);
  }
});

test('ancienne adresse /api/auth/url : toujours Discord', async () => {
  const { url } = await (await fetch(`${a.base}/api/auth/url`)).json();
  assert.equal(new URL(url).hostname, 'discord.com');
});

test('connexion avec chaque fournisseur', async () => {
  for (const [f, id, nom] of [['google', '108000000000000000001', 'Léa Google'], ['github', '4242', 'lea-gh'], ['discord', DISCORD, 'lea_discord']]) {
    const { r, session } = await connecter(f, id);
    assert.equal(r.status, 200, f);
    assert.match(await r.text(), /OAUTH_AUTH_SUCCESS/);
    assert.equal(r.headers.get('cache-control'), 'no-store');
    for (const attendu of ['HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(cookieDe(r, 'oauth_session').includes(attendu), attendu);
    const s = await statut(session);
    assert.equal(s.connected, true);
    assert.deepEqual([s.user.provider, s.user.id, s.user.username], [f, id, nom]);
    assert.equal(JSON.stringify(s).includes('jeton'), false);
  }
});

test('historique Discord existant retrouvé, au même endroit', async () => {
  const { session } = await connecter('discord', DISCORD);
  assert.deepEqual((await historique(session)).items.map((i) => i.id), ['ancien']);
  assert.equal((await garder(session, 'nouveau')).status, 200);
  const f = path.join(a.dossier, '.data', 'discord_history', `${DISCORD}.json`);
  assert.deepEqual(JSON.parse(readFileSync(f, 'utf8')).map((i) => i.id), ['nouveau', 'ancien']);
});

test('même numéro chez deux fournisseurs : deux historiques', async () => {
  const google = await connecter('google', '777777');
  const github = await connecter('github', '777777');
  await garder(google.session, 'qr-google');
  assert.deepEqual((await historique(github.session)).items, []);
  await garder(github.session, 'qr-github');
  assert.deepEqual((await historique(google.session)).items.map((i) => i.id), ['qr-google']);
  assert.ok(existsSync(path.join(a.dossier, '.data', 'google_history', '777777.json')));
  assert.ok(existsSync(path.join(a.dossier, '.data', 'github_history', '777777.json')));
});

test('état absent, faux, sans cookie, d’un autre navigateur ou déjà utilisé : refus', async () => {
  const d = await depart('github');
  const autre = await depart('github');
  const code = `4242|${d.url.searchParams.get('code_challenge')}`;
  const refuse = async (r) => {
    assert.equal(r.status, 400);
    assert.equal(cookieDe(r, 'oauth_session'), '');
    assert.match(await r.text(), /expiré ou ne vient pas de ce navigateur/);
  };
  await refuse(await retour('github', { code }, d.cookie));
  await refuse(await retour('github', { code, state: 'f'.repeat(64) }, d.cookie));
  await refuse(await retour('github', { code, state: autre.state }, d.cookie));
  const e = await depart('github');
  await refuse(await retour('github', { code, state: e.state }));

  const bon = await depart('github');
  const params = { code: `4242|${bon.url.searchParams.get('code_challenge')}`, state: bon.state };
  assert.equal((await retour('github', params, bon.cookie)).status, 200);
  await refuse(await retour('github', params, bon.cookie));
});

test('état d’un autre fournisseur : refus', async () => {
  for (const [f, g] of [['google', 'github'], ['discord', 'google'], ['github', 'discord']]) {
    const d = await depart(f);
    const r = await retour(g, { code: '777777|', state: d.state }, d.cookie);
    assert.equal(r.status, 400, `${f} -> ${g}`);
    assert.equal(cookieDe(r, 'oauth_session'), '');
  }
});

test('PKCE : le secret envoyé correspond au défi du départ', async () => {
  const d = await depart('google');
  const autreDefi = crypto.createHash('sha256').update('autre').digest('base64url');
  const r = await retour('google', { code: `777777|${autreDefi}`, state: d.state }, d.cookie);
  assert.equal(r.status, 502);
});

test('refus de la personne : message clair, texte de l’adresse jamais repris', async () => {
  const d = await depart('google');
  const r = await retour('google', { error: '<img src=x onerror=alert(1)>', state: d.state }, d.cookie);
  const html = await r.text();
  assert.equal(r.status, 400);
  assert.match(html, /Connexion avec Google annulée ou refusée/);
  assert.equal(html.includes('onerror'), false);
});

test('identifiant inattendu, jeton refusé, fournisseur en panne : pas de session, rien d’écrit', async () => {
  for (const [f, compte] of [
    ['google', '../../etc/passwd'], ['google', 'sans-id'], ['github', 'texte:4242'], ['github', '-5'],
    ['discord', '12'], ['github', 'jeton-refuse'], ['google', 'profil-500'], ['discord', 'panne'],
  ]) {
    const { r, session } = await connecter(f, compte);
    assert.equal(r.status, 502, `${f} ${compte}`);
    assert.equal(session, '');
    assert.match(await r.text(), /ne répond pas correctement/);
  }
  const fichiers = readdirSync(path.join(a.dossier, '.data'), { recursive: true }).map(String);
  assert.ok(fichiers.filter((n) => n.endsWith('.json')).every((n) => /^(google|github|discord)_history\/\d+\.json$/.test(n)), fichiers.join());
});

test('nouvelle connexion : l’ancienne session est fermée', async () => {
  const un = await connecter('google', '777777');
  const deux = await connecter('github', '4242', un.session);
  assert.notEqual(un.session, deux.session);
  assert.equal((await statut(un.session)).connected, false);
  assert.equal((await statut(deux.session)).user.provider, 'github');
});

test('écriture et déconnexion : origine étrangère refusée', async () => {
  const { session } = await connecter('google', '777777');
  assert.equal((await garder(session, 'x', 'https://pirate.example')).status, 403);
  const sortir = (Origin) => fetch(`${a.base}/api/auth/logout`, { method: 'POST', headers: { Cookie: session, Origin } });
  assert.equal((await sortir('https://pirate.example')).status, 403);
  assert.equal((await statut(session)).connected, true);
  assert.equal((await sortir(SITE)).status, 200);
  assert.equal((await statut(session)).connected, false);
});

test('fournisseur sans réglages : absent, routes en 404', async () => {
  const s = await (await fetch(`${vide.base}/api/auth/status`)).json();
  assert.deepEqual(s.providers, []);
  for (const f of Object.keys(RETOURS)) {
    assert.equal((await fetch(`${vide.base}/api/auth/url/${f}`)).status, 404, f);
    assert.equal((await fetch(`${vide.base}${RETOURS[f]}?code=x&state=y`)).status, 404, f);
  }
  assert.deepEqual((await (await fetch(`${a.base}/api/auth/status`)).json()).providers, ['google', 'github', 'discord']);
  for (const p of ['/api/auth/url/constructor', '/api/auth/url/facebook', '/auth/callback/facebook', '/auth/callback/discord']) {
    assert.equal((await fetch(a.base + p)).status, 404, p);
  }
});

test('journal : ni jeton, ni secret, ni code', () => {
  assert.match(a.journal, /Connexion github ratée : jeton refusé/);
  for (const interdit of ['jeton-secret', 'secret-google', 'secret-github', 'secret-discord', 'etc/passwd', '|']) {
    assert.equal(a.journal.includes(interdit), false, interdit);
  }
});
