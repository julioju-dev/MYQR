// Connexion par Google, GitHub ou Discord (OAuth2, flux « code »), sans dépendance.
// Un fournisseur sans ses deux réglages dans .env n'existe pas : pas de bouton, routes en 404.
// Aucune adresse e-mail n'est demandée. Le jeton d'accès sert une fois (lire le profil), puis est oublié.
import crypto from 'node:crypto';

export const NOMS_FOURNISSEURS = ['google', 'github', 'discord'] as const;
export type Fournisseur = (typeof NOMS_FOURNISSEURS)[number];

/** Compte MyQr : (fournisseur, identifiant stable chez lui). Jamais le pseudo ni l'e-mail. */
export interface CompteId {
  provider: Fournisseur;
  id: string;
}

export interface UserProfile extends CompteId {
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
}

interface Definition {
  nom: string;
  autorisation: string;
  jeton: string;
  profil: string;
  portee: string;
  plus: Record<string, string>;
  pkce: boolean;
  /** Adresse de retour déclarée chez le fournisseur. Celle de Discord est historique : ne pas la changer. */
  retour: string;
  lire: (brut: Record<string, unknown>) => {
    id: unknown;
    username: unknown;
    globalName: unknown;
    avatarUrl: unknown;
  };
}

const FORME_ID: Record<Fournisseur, RegExp> = {
  discord: /^\d{15,25}$/,
  google: /^\d{5,30}$/,
  github: /^[1-9]\d{0,15}$/,
};

export const FOURNISSEURS: Record<Fournisseur, Definition> = {
  google: {
    nom: 'Google',
    autorisation: 'https://accounts.google.com/o/oauth2/v2/auth',
    jeton: 'https://oauth2.googleapis.com/token',
    profil: 'https://openidconnect.googleapis.com/v1/userinfo',
    portee: 'openid profile',
    plus: { prompt: 'select_account' },
    pkce: true,
    retour: '/auth/callback/google',
    lire: (u) => ({ id: u['sub'], username: u['name'], globalName: u['name'], avatarUrl: u['picture'] }),
  },
  github: {
    nom: 'GitHub',
    autorisation: 'https://github.com/login/oauth/authorize',
    jeton: 'https://github.com/login/oauth/access_token',
    profil: 'https://api.github.com/user',
    portee: '', // profil public seulement
    plus: {},
    pkce: true,
    retour: '/auth/callback/github',
    lire: (u) => ({
      id: Number.isSafeInteger(u['id']) ? String(u['id']) : null,
      username: u['login'],
      globalName: u['name'],
      avatarUrl: u['avatar_url'],
    }),
  },
  discord: {
    nom: 'Discord',
    autorisation: 'https://discord.com/api/oauth2/authorize',
    jeton: 'https://discord.com/api/oauth2/token',
    profil: 'https://discord.com/api/users/@me',
    portee: 'identify',
    plus: { prompt: 'consent' },
    pkce: false,
    retour: '/auth/callback',
    lire: (u) => ({
      id: u['id'],
      username: u['username'],
      globalName: u['global_name'],
      avatarUrl: u['avatar']
        ? `https://cdn.discordapp.com/avatars/${u['id']}/${u['avatar']}.png?size=128`
        : null,
    }),
  },
};

const DELAI_MS = 10_000;

export function estFournisseur(v: unknown): v is Fournisseur {
  return (NOMS_FOURNISSEURS as readonly unknown[]).includes(v);
}

export function idValide(compte: CompteId): boolean {
  return estFournisseur(compte.provider) && FORME_ID[compte.provider].test(compte.id);
}

function reglages(f: Fournisseur): { id: string; secret: string } | null {
  const id = process.env[`${f.toUpperCase()}_CLIENT_ID`]?.trim();
  const secret = process.env[`${f.toUpperCase()}_CLIENT_SECRET`]?.trim();
  return id && secret ? { id, secret } : null;
}

export function fournisseursActifs(): Fournisseur[] {
  return NOMS_FOURNISSEURS.filter((f) => reglages(f) !== null);
}

/** Adresse à ouvrir chez le fournisseur, ou null s'il n'est pas réglé. */
export function adresseAutorisation(
  f: Fournisseur,
  redirectUri: string,
  state: string,
  verifier: string
): string | null {
  const r = reglages(f);
  if (!r) return null;
  const d = FOURNISSEURS[f];
  const params = new URLSearchParams({
    client_id: r.id,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
    ...d.plus,
  });
  if (d.portee) params.set('scope', d.portee);
  if (d.pkce) {
    params.set('code_challenge', crypto.createHash('sha256').update(verifier).digest('base64url'));
    params.set('code_challenge_method', 'S256');
  }
  return `${d.autorisation}?${params.toString()}`;
}

function texteCourt(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, 80) : null;
}

function imageHttps(v: unknown): string | null {
  return typeof v === 'string' && v.length <= 500 && v.startsWith('https://') ? v : null;
}

/** Échange le code contre un profil. Les erreurs ne contiennent ni code, ni jeton, ni secret. */
export async function lireProfil(
  f: Fournisseur,
  code: string,
  redirectUri: string,
  verifier: string
): Promise<UserProfile> {
  const r = reglages(f);
  if (!r) throw new Error('fournisseur non réglé');
  const d = FOURNISSEURS[f];
  const corps = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: r.id,
    client_secret: r.secret,
    code,
    redirect_uri: redirectUri,
  });
  if (d.pkce) corps.set('code_verifier', verifier);

  const repJeton = await fetch(d.jeton, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'MyQr',
    },
    body: corps,
    signal: AbortSignal.timeout(DELAI_MS),
  });
  // GitHub répond 200 même quand il refuse le code : c'est la présence du jeton qui compte.
  const jeton = repJeton.ok
    ? ((await repJeton.json()) as { access_token?: unknown }).access_token
    : undefined;
  if (typeof jeton !== 'string' || !jeton) {
    throw new Error(`jeton refusé (HTTP ${repJeton.status})`);
  }

  const repProfil = await fetch(d.profil, {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${jeton}`,
      'User-Agent': 'MyQr',
    },
    signal: AbortSignal.timeout(DELAI_MS),
  });
  if (!repProfil.ok) throw new Error(`profil refusé (HTTP ${repProfil.status})`);

  const lu = d.lire((await repProfil.json()) as Record<string, unknown>);
  if (typeof lu.id !== 'string' || !idValide({ provider: f, id: lu.id })) {
    throw new Error('profil sans identifiant valable');
  }
  return {
    provider: f,
    id: lu.id,
    username: texteCourt(lu.username) ?? `Compte ${d.nom}`,
    globalName: texteCourt(lu.globalName),
    avatarUrl: imageHttps(lu.avatarUrl),
  };
}
