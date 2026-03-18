import type { GuildSession } from "../types/music";

export function createGuildSession(): GuildSession {
  return {
    current: null,
    queue: [],
    history: [],
    textChannelId: null,
    voiceChannelId: null,
    loopMode: "off",
    volume: 100,
  };
}
