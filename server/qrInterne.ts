// Route interne GET /api/interne/qr.png : fabrique un QR code simple (PNG) pour
// les autres applis du serveur (tv_boucherie), par le réseau Docker « web ».
// Protégée par la clé MYQR_CLE_INTERNE (en-tête X-Cle-Interne).
// v0.2.0 : avec « garder=1 », le QR est aussi gardé dans l'historique du compte Discord
// MYQR_COMPTE_DISCORD (une entrée par « ref », remplacée quand on refait le QR). Sans ça, rien n'est enregistré.
import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import pngjs from 'pngjs';
import { upsertUserHistoryItem } from './historyStore.ts';

export const TEXTE_MAX = 500;
const TAILLE_MIN = 256;
const TAILLE_MAX = 1024;
const TAILLE_DEFAUT = 600;
const COULEUR = /^#[0-9a-fA-F]{6}$/;
const NIVEAUX = ['L', 'M', 'Q', 'H'] as const;
type Niveau = (typeof NIVEAUX)[number];
// Schémas qu'un téléphone ouvrirait de façon dangereuse ou inattendue.
const SCHEMAS_REFUSES = /^\s*(javascript|data|vbscript|file|blob|intent):/i;
// Caractères de contrôle, sauf tabulation et retour à la ligne.
// eslint-disable-next-line no-control-regex
const CONTROLE = /[\u0000-\u0008\u000B-\u001F\u007F]/;

export interface ParametresQr {
  texte: string;
  taille: number;
  couleur: string;
  fond: string;
  niveau: Niveau;
}

function premier(v: unknown): string | undefined {
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
  return undefined;
}

/** Valide les paramètres. Renvoie un message d'erreur clair, ou les paramètres. */
export function lireParametres(
  query: Record<string, unknown>
): { erreur: string } | { parametres: ParametresQr } {
  const texte = premier(query['texte']);
  if (texte === undefined || texte.length === 0) {
    return { erreur: 'Paramètre « texte » manquant.' };
  }
  if ([...texte].length > TEXTE_MAX) {
    return { erreur: `Texte trop long (${TEXTE_MAX} caractères au plus).` };
  }
  if (CONTROLE.test(texte)) {
    return { erreur: 'Le texte contient des caractères invisibles non permis.' };
  }
  if (SCHEMAS_REFUSES.test(texte)) {
    return {
      erreur:
        'Adresse refusée : seules https://, http://, tel:, mailto: ou un texte simple sont permis.',
    };
  }

  let taille = TAILLE_DEFAUT;
  const tailleBrute = premier(query['taille']);
  if (tailleBrute !== undefined) {
    if (!/^\d{1,4}$/.test(tailleBrute)) {
      return { erreur: 'Taille invalide (nombre entier de 256 à 1024).' };
    }
    taille = Number(tailleBrute);
    if (taille < TAILLE_MIN || taille > TAILLE_MAX) {
      return { erreur: 'Taille invalide (nombre entier de 256 à 1024).' };
    }
  }

  const couleur = premier(query['couleur']) ?? '#000000';
  if (!COULEUR.test(couleur)) {
    return { erreur: 'Couleur invalide (format #RRGGBB).' };
  }
  const fond = premier(query['fond']) ?? '#FFFFFF';
  if (!COULEUR.test(fond)) {
    return { erreur: 'Couleur de fond invalide (format #RRGGBB).' };
  }

  const niveauBrut = (premier(query['niveau']) ?? 'M').toUpperCase();
  if (!(NIVEAUX as readonly string[]).includes(niveauBrut)) {
    return { erreur: 'Niveau invalide (L, M, Q ou H).' };
  }

  return {
    parametres: { texte, taille, couleur, fond, niveau: niveauBrut as Niveau },
  };
}

/** Fabrique le PNG puis le relit avec jsQR. Renvoie null si l'image ne se relit pas. */
export async function fabriquerQr(p: ParametresQr): Promise<Buffer | null> {
  const png = await QRCode.toBuffer(p.texte, {
    type: 'png',
    width: p.taille,
    margin: 4,
    errorCorrectionLevel: p.niveau,
    color: { dark: `${p.couleur}ff`, light: `${p.fond}ff` },
  });
  const image = pngjs.PNG.sync.read(png);
  const lu = jsQR(
    new Uint8ClampedArray(image.data.buffer, image.data.byteOffset, image.data.length),
    image.width,
    image.height,
    { inversionAttempts: 'attemptBoth' }
  );
  if (!lu) return null;
  const attendu = Buffer.from(p.texte, 'utf8');
  const octets = Buffer.from(lu.binaryData);
  if (lu.data !== p.texte && !octets.equals(attendu)) return null;
  return png;
}

function empreinte(v: string): Buffer {
  return crypto.createHash('sha256').update(v, 'utf8').digest();
}

/** Compare la clé reçue à la clé attendue, en temps constant. */
export function cleValide(recue: string | undefined, attendue: string): boolean {
  if (typeof recue !== 'string' || recue.length === 0) return false;
  return crypto.timingSafeEqual(empreinte(recue), empreinte(attendue));
}

const REF = /^[A-Za-z0-9_-]{1,60}$/;
const NOM_MAX = 80;

/** Garde le QR dans l'historique MyQr du propriétaire. Renvoie true si c'est fait. */
export function garderDansHistorique(
  query: Record<string, unknown>,
  p: ParametresQr,
  png: Buffer
): boolean {
  if (premier(query['garder']) !== '1') return false;
  const compte = process.env['MYQR_COMPTE_DISCORD'] ?? '';
  if (!/^\d{15,25}$/.test(compte)) return false;
  const ref = premier(query['ref']) ?? '';
  if (!REF.test(ref)) return false;
  let nom = (premier(query['nom']) ?? '').trim();
  if (CONTROLE.test(nom)) nom = '';
  nom = [...nom].slice(0, NOM_MAX).join('');
  const estAdresse = /^https?:\/\//i.test(p.texte);
  try {
    upsertUserHistoryItem({ provider: 'discord', id: compte }, {
      id: `tvb-${ref}`,
      name: `TV Boucherie · ${nom || 'affiche'}`,
      content: estAdresse ? { type: 'url', url: p.texte } : { type: 'text', text: p.texte },
      style: { fgColor: p.couleur, bgColor: p.fond, errorCorrection: p.niveau },
      logos: [],
      bgImage: { enabled: false, dataUrl: null },
      outerFrame: { style: 'none' },
      updatedAt: new Date().toISOString(),
      previewDataUrl: `data:image/png;base64,${png.toString('base64')}`,
    });
    return true;
  } catch (err) {
    console.error('QR interne, historique :', err instanceof Error ? err.message : err);
    return false;
  }
}

export async function routeQrInterne(req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'no-store');
  const attendue = process.env['MYQR_CLE_INTERNE'];
  if (!attendue) {
    res.status(503).json({ error: 'Création de QR interne non configurée.' });
    return;
  }
  if (!cleValide(req.get('x-cle-interne'), attendue)) {
    res.status(403).json({ error: 'Clé interne refusée.' });
    return;
  }
  const lu = lireParametres(req.query as Record<string, unknown>);
  if ('erreur' in lu) {
    res.status(400).json({ error: lu.erreur });
    return;
  }
  try {
    const png = await fabriquerQr(lu.parametres);
    if (!png) {
      res.status(422).json({
        error: 'Le QR code fabriqué ne se relit pas (couleurs trop proches ?).',
      });
      return;
    }
    const garde = garderDansHistorique(req.query as Record<string, unknown>, lu.parametres, png);
    res.set('X-Myqr-Garde', garde ? 'oui' : 'non');
    res.type('image/png').send(png);
  } catch (err) {
    console.error('QR interne :', err instanceof Error ? err.message : err);
    res.status(400).json({ error: 'Texte impossible à mettre dans un QR code.' });
  }
}
