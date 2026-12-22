// Chargé dans le serveur de test (node --import) : remplace fetch par de faux Google, GitHub et Discord.
// Code attendu : « compte|défi PKCE ». Toute autre adresse est une erreur : rien ne sort de la machine.
import crypto from 'node:crypto';

const json = (corps, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { 'Content-Type': 'application/json' } });

const JETONS = {
  'https://oauth2.googleapis.com/token': 'google',
  'https://github.com/login/oauth/access_token': 'github',
  'https://discord.com/api/oauth2/token': 'discord',
};
const PROFILS = {
  'https://openidconnect.googleapis.com/v1/userinfo': (id) => ({ sub: id === 'sans-id' ? undefined : id, name: 'Léa Google', picture: 'https://lh3.googleusercontent.com/a/x' }),
  'https://api.github.com/user': (id) => ({ id: id.startsWith('texte:') ? id.slice(6) : Number(id), login: 'lea-gh', name: null, avatar_url: 'javascript:alert(1)' }),
  'https://discord.com/api/users/@me': (id) => ({ id, username: 'lea_discord', global_name: 'Léa', avatar: 'abc' }),
};

globalThis.fetch = async (url, options = {}) => {
  if (!(options.signal instanceof AbortSignal)) throw new Error('requête sans délai maximum');
  const f = JETONS[url];
  if (f) {
    const c = new URLSearchParams(options.body);
    const [compte, defi] = c.get('code').split('|');
    const retour = `https://myqr.exemple.fr/auth/callback${f === 'discord' ? '' : `/${f}`}`;
    if (c.get('client_id') !== `id-${f}` || c.get('client_secret') !== `secret-${f}` || c.get('redirect_uri') !== retour) return json({ error: 'invalid_client' }, 401);
    if (compte === 'panne') throw new TypeError('fetch failed');
    if (compte === 'jeton-refuse') return json({ error: 'bad_verification_code' });
    if (f !== 'discord') {
      const calcule = crypto.createHash('sha256').update(c.get('code_verifier') ?? '').digest('base64url');
      if (calcule !== defi) return json({ error: 'invalid_grant' }, 400);
    }
    return json({ access_token: `jeton-secret:${compte}` });
  }
  const profil = PROFILS[url];
  if (!profil) throw new Error('adresse inattendue dans le test');
  const compte = options.headers.Authorization.replace('Bearer jeton-secret:', '');
  return compte === 'profil-500' ? json({}, 500) : json(profil(compte));
};
