import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

interface FavoriteEntry {
  label: string;
  query: string;
}

type FavoriteStore = Record<string, FavoriteEntry[]>;

const dataFile = join(process.cwd(), "data", "favorites.json");

function ensureStore() {
  const dir = dirname(dataFile);

  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  if (!existsSync(dataFile)) {
    writeFileSync(dataFile, JSON.stringify({}, null, 2), "utf8");
  }
}

function readStore(): FavoriteStore {
  ensureStore();

  try {
    return JSON.parse(readFileSync(dataFile, "utf8")) as FavoriteStore;
  } catch {
    return {};
  }
}

function writeStore(store: FavoriteStore) {
  ensureStore();
  writeFileSync(dataFile, JSON.stringify(store, null, 2), "utf8");
}

export function listFavorites(userId: string) {
  const store = readStore();
  return store[userId] ?? [];
}

export function addFavorite(userId: string, entry: FavoriteEntry) {
  const store = readStore();
  const favorites = store[userId] ?? [];
  favorites.push(entry);
  store[userId] = favorites.slice(0, 50);
  writeStore(store);
  return favorites.length;
}

export function removeFavorite(userId: string, position: number) {
  const store = readStore();
  const favorites = store[userId] ?? [];

  if (position < 0 || position >= favorites.length) {
    return null;
  }

  const [removed] = favorites.splice(position, 1);
  store[userId] = favorites;
  writeStore(store);
  return removed ?? null;
}
