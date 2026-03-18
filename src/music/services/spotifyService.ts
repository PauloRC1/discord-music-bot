import { config } from "../../core/config";

interface SpotifyAccessTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

interface SpotifyTrackResponse {
  name: string;
  artists: Array<{ name: string }>;
  external_urls?: {
    spotify?: string;
  };
}

interface SpotifyTrackMetadata {
  artist: string;
  title: string;
  url: string | null;
}

let cachedToken: { expiresAt: number; value: string } | null = null;

function getSpotifyTrackId(input: string) {
  try {
    const url = new URL(input);

    if (!url.hostname.includes("spotify.com")) {
      return null;
    }

    const parts = url.pathname.split("/").filter(Boolean);
    const trackIndex = parts.findIndex((part) => part === "track");

    if (trackIndex === -1 || !parts[trackIndex + 1]) {
      return null;
    }

    return parts[trackIndex + 1];
  } catch {
    return null;
  }
}

function hasSpotifyCredentials() {
  return Boolean(config.spotify.clientId && config.spotify.clientSecret);
}

async function getAccessToken() {
  if (!hasSpotifyCredentials()) {
    throw new Error(
      "Spotify nao configurado. Defina SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET.",
    );
  }

  if (cachedToken && cachedToken.expiresAt > Date.now() + 10_000) {
    return cachedToken.value;
  }

  const credentials = Buffer.from(
    `${config.spotify.clientId}:${config.spotify.clientSecret}`,
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) {
    throw new Error(`Falha ao autenticar no Spotify. Status ${response.status}.`);
  }

  const data = (await response.json()) as SpotifyAccessTokenResponse;

  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };

  return data.access_token;
}

export function isSpotifyTrackUrl(input: string) {
  return getSpotifyTrackId(input) !== null;
}

export async function resolveSpotifyTrack(
  input: string,
): Promise<SpotifyTrackMetadata> {
  const trackId = getSpotifyTrackId(input);

  if (!trackId) {
    throw new Error("Link do Spotify invalido ou nao suportado.");
  }

  const accessToken = await getAccessToken();

  const response = await fetch(`https://api.spotify.com/v1/tracks/${trackId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Falha ao consultar faixa no Spotify. Status ${response.status}.`);
  }

  const data = (await response.json()) as SpotifyTrackResponse;
  const artist = data.artists.map((item) => item.name).join(", ");

  return {
    artist,
    title: data.name,
    url: data.external_urls?.spotify ?? null,
  };
}
