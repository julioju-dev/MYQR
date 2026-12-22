import fs from 'node:fs';
import path from 'node:path';
import { type CompteId, idValide } from './fournisseurs.ts';

// Un dossier par fournisseur : le même numéro chez deux fournisseurs ne désigne jamais le même historique.
// « discord_history » est le dossier d'origine : les historiques Discord existants restent où ils sont.
const DATA_ROOT = path.resolve('.data');
const MAX_SAVED_ITEMS = 60;

export interface StoredQRItem {
  id: string;
  name: string;
  content: unknown;
  style: unknown;
  logos: unknown;
  bgImage: unknown;
  outerFrame: unknown;
  updatedAt: string;
  previewDataUrl?: string;
}

function getSafeUserFilePath(compte: CompteId): string | null {
  // Fournisseur dans une liste fermée, identifiant en chiffres seulement : pas de traversée possible.
  if (!idValide(compte)) return null;
  const dir = path.join(DATA_ROOT, `${compte.provider}_history`);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${compte.id}.json`);
}

export function readUserHistory(compte: CompteId): StoredQRItem[] {
  const filePath = getSafeUserFilePath(compte);
  if (!filePath || !fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredQRItem[]) : [];
  } catch {
    return [];
  }
}

export function writeUserHistory(
  compte: CompteId,
  items: StoredQRItem[]
): StoredQRItem[] {
  const filePath = getSafeUserFilePath(compte);
  if (!filePath) return [];
  const trimmed = items.slice(0, MAX_SAVED_ITEMS);
  fs.writeFileSync(filePath, JSON.stringify(trimmed), 'utf8');
  return trimmed;
}

export function upsertUserHistoryItem(
  compte: CompteId,
  item: StoredQRItem
): StoredQRItem[] {
  const existing = readUserHistory(compte).filter(
    (entry) => entry.id !== item.id
  );
  return writeUserHistory(compte, [item, ...existing]);
}

export function mergeUserHistory(
  compte: CompteId,
  incomingItems: StoredQRItem[]
): StoredQRItem[] {
  const existing = readUserHistory(compte);
  const byId = new Map<string, StoredQRItem>();
  for (const item of existing) {
    if (item && typeof item.id === 'string') byId.set(item.id, item);
  }
  for (const item of incomingItems) {
    if (item && typeof item.id === 'string' && !byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  const merged = Array.from(byId.values()).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
  return writeUserHistory(compte, merged);
}

export function deleteUserHistoryItem(
  compte: CompteId,
  itemId: string
): StoredQRItem[] {
  const filtered = readUserHistory(compte).filter(
    (entry) => entry.id !== itemId
  );
  return writeUserHistory(compte, filtered);
}
