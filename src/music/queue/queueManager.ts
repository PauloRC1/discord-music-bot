import type { GuildSession, LoopMode, QueueTrack } from "../types/music";
import { createGuildSession } from "./guildSession";

const sessions = new Map<string, GuildSession>();

export function getSession(guildId: string): GuildSession {
  const existing = sessions.get(guildId);

  if (existing) {
    return existing;
  }

  const session = createGuildSession();
  sessions.set(guildId, session);
  return session;
}

export function setCurrentTrack(guildId: string, track: QueueTrack | null) {
  const session = getSession(guildId);
  session.current = track;
}

export function enqueueTrack(guildId: string, track: QueueTrack) {
  const session = getSession(guildId);
  session.queue.push(track);
  return session.queue.length;
}

export function dequeueTrack(guildId: string) {
  const session = getSession(guildId);
  return session.queue.shift() ?? null;
}

export function peekQueue(guildId: string) {
  return getSession(guildId).queue;
}

export function getCurrentTrack(guildId: string) {
  return getSession(guildId).current;
}

export function removeTrack(guildId: string, index: number) {
  const session = getSession(guildId);

  if (index < 0 || index >= session.queue.length) {
    return null;
  }

  const [removed] = session.queue.splice(index, 1);
  return removed ?? null;
}

export function clearQueue(guildId: string) {
  const session = getSession(guildId);
  const removedCount = session.queue.length;
  session.queue = [];
  return removedCount;
}

export function shuffleQueue(guildId: string) {
  const session = getSession(guildId);

  for (let index = session.queue.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(Math.random() * (index + 1));
    const current = session.queue[index];
    session.queue[index] = session.queue[targetIndex];
    session.queue[targetIndex] = current;
  }

  return session.queue;
}

export function setLoopMode(guildId: string, loopMode: LoopMode) {
  const session = getSession(guildId);
  session.loopMode = loopMode;
}

export function getLoopMode(guildId: string) {
  return getSession(guildId).loopMode;
}

export function setVolume(guildId: string, volume: number) {
  const session = getSession(guildId);
  session.volume = volume;
}

export function getVolume(guildId: string) {
  return getSession(guildId).volume;
}

export function pushHistoryTrack(guildId: string, track: QueueTrack) {
  const session = getSession(guildId);
  session.history.unshift(track);
  session.history = session.history.slice(0, 15);
}

export function getHistory(guildId: string) {
  return getSession(guildId).history;
}

export function setSessionChannels(
  guildId: string,
  voiceChannelId: string,
  textChannelId: string,
) {
  const session = getSession(guildId);
  session.voiceChannelId = voiceChannelId;
  session.textChannelId = textChannelId;
}

export function clearSession(guildId: string) {
  sessions.delete(guildId);
}
