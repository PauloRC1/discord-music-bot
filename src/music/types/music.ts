import type { Track } from "shoukaku";

export type LoopMode = "off" | "track" | "queue";

export interface QueueTrack {
  requestedBy: string;
  track: Track;
}

export interface GuildSession {
  current: QueueTrack | null;
  queue: QueueTrack[];
  history: QueueTrack[];
  textChannelId: string | null;
  voiceChannelId: string | null;
  loopMode: LoopMode;
  volume: number;
}
