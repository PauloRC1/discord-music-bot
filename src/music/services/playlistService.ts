import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface LocalPlaylist {
  name: string;
  tracks: string[];
}

const playlistsDir = join(process.cwd(), "playlists");

function ensurePlaylistsDir() {
  if (!existsSync(playlistsDir)) {
    mkdirSync(playlistsDir, { recursive: true });
  }
}

function normalizePlaylistName(name: string) {
  return name.replace(/[^a-zA-Z0-9-_]/g, "").trim();
}

export function listPlaylists() {
  ensurePlaylistsDir();

  return readdirSync(playlistsDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => file.replace(/\.json$/i, ""));
}

export function loadPlaylist(name: string): LocalPlaylist | null {
  ensurePlaylistsDir();
  const normalized = normalizePlaylistName(name);

  if (!normalized) {
    return null;
  }

  const file = join(playlistsDir, `${normalized}.json`);

  if (!existsSync(file)) {
    return null;
  }

  const data = JSON.parse(readFileSync(file, "utf8")) as
    | { tracks?: unknown }
    | string[];

  if (Array.isArray(data)) {
    return {
      name: normalized,
      tracks: data.filter((item): item is string => typeof item === "string"),
    };
  }

  const tracks = Array.isArray(data.tracks)
    ? data.tracks.filter((item): item is string => typeof item === "string")
    : [];

  return {
    name: normalized,
    tracks,
  };
}
