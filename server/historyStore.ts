import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('.data', 'discord_history');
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

function getSafeUserFilePath(discordUserId: string): string | null {
  if (!/^\d{15,25}$/.test(discordUserId)) {
    return null;
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const resolved = path.resolve(DATA_DIR, `${discordUserId}.json`);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

export function readUserHistory(discordUserId: string): StoredQRItem[] {
  const filePath = getSafeUserFilePath(discordUserId);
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
  discordUserId: string,
  items: StoredQRItem[]
): StoredQRItem[] {
  const filePath = getSafeUserFilePath(discordUserId);
  if (!filePath) return [];
  const trimmed = items.slice(0, MAX_SAVED_ITEMS);
  fs.writeFileSync(filePath, JSON.stringify(trimmed), 'utf8');
  return trimmed;
}

export function upsertUserHistoryItem(
  discordUserId: string,
  item: StoredQRItem
): StoredQRItem[] {
  const existing = readUserHistory(discordUserId).filter(
    (entry) => entry.id !== item.id
  );
  return writeUserHistory(discordUserId, [item, ...existing]);
}

export function mergeUserHistory(
  discordUserId: string,
  incomingItems: StoredQRItem[]
): StoredQRItem[] {
  const existing = readUserHistory(discordUserId);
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
  return writeUserHistory(discordUserId, merged);
}

export function deleteUserHistoryItem(
  discordUserId: string,
  itemId: string
): StoredQRItem[] {
  const filtered = readUserHistory(discordUserId).filter(
    (entry) => entry.id !== itemId
  );
  return writeUserHistory(discordUserId, filtered);
}
