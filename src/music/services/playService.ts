import { LoadType, type LavalinkResponse, type Track } from "shoukaku";
import {
  isSpotifyTrackUrl,
  resolveSpotifyTrack,
} from "./spotifyService";

export interface ResolvedPlayableQuery {
  displayQuery: string;
  lavalinkQuery: string;
}

function formatQuery(query: string) {
  if (/^https?:\/\//i.test(query)) {
    return query;
  }

  return `ytsearch:${query}`;
}

export async function resolvePlayableQuery(
  query: string,
): Promise<ResolvedPlayableQuery> {
  if (!isSpotifyTrackUrl(query)) {
    return {
      displayQuery: query,
      lavalinkQuery: formatQuery(query),
    };
  }

  const spotifyTrack = await resolveSpotifyTrack(query);
  const searchQuery = `${spotifyTrack.title} ${spotifyTrack.artist}`;

  return {
    displayQuery: `${spotifyTrack.title} - ${spotifyTrack.artist}`,
    lavalinkQuery: `ytsearch:${searchQuery}`,
  };
}

export function extractTracksFromResult(result: LavalinkResponse): Track[] {
  if (result.loadType === LoadType.TRACK) {
    return [result.data];
  }

  if (result.loadType === LoadType.PLAYLIST) {
    return result.data.tracks;
  }

  if (result.loadType === LoadType.SEARCH) {
    return result.data.length > 0 ? [result.data[0]] : [];
  }

  return [];
}
