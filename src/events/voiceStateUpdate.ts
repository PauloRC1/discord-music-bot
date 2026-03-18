import type { Client, VoiceBasedChannel } from "discord.js";
import { Events } from "discord.js";
import { logger } from "../core/logger";
import { getLavalink } from "../music/lavalink/client";
import { clearSession, getSession } from "../music/queue/queueManager";

const autoLeaveTimers = new Map<string, NodeJS.Timeout>();
const AUTO_LEAVE_DELAY_MS = 120_000;

function getNonBotMembersCount(channel: VoiceBasedChannel | null) {
  if (!channel) {
    return 0;
  }

  return channel.members.filter((member) => !member.user.bot).size;
}

export function registerVoiceStateUpdateEvent(client: Client) {
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    const guildId = oldState.guild.id;
    const session = getSession(guildId);

    if (!session.voiceChannelId) {
      return;
    }

    const targetChannel =
      oldState.channelId === session.voiceChannelId
        ? oldState.channel
        : newState.channelId === session.voiceChannelId
          ? newState.channel
          : null;

    if (!targetChannel) {
      return;
    }

    const humansLeft = getNonBotMembersCount(targetChannel);

    if (humansLeft > 0) {
      const activeTimer = autoLeaveTimers.get(guildId);

      if (activeTimer) {
        clearTimeout(activeTimer);
        autoLeaveTimers.delete(guildId);
      }

      return;
    }

    if (autoLeaveTimers.has(guildId)) {
      return;
    }

    // Give people a short grace period to reconnect before tearing down the
    // player and clearing the guild session.
    const timeout = setTimeout(async () => {
      try {
        const freshChannel =
          targetChannel.guild.channels.cache.get(session.voiceChannelId ?? "") ??
          null;

        if (!freshChannel || !("members" in freshChannel)) {
          autoLeaveTimers.delete(guildId);
          return;
        }

        const voiceChannel = freshChannel as VoiceBasedChannel;
        const remainingHumans = Array.from(voiceChannel.members.values()).filter(
          (member) => !member.user.bot,
        ).length;

        if (remainingHumans > 0) {
          autoLeaveTimers.delete(guildId);
          return;
        }

        await getLavalink().leaveVoiceChannel(guildId);
        clearSession(guildId);
        logger.info(`Auto leave executado no servidor ${guildId}.`);
      } catch (error) {
        logger.error("Erro ao executar auto leave.", error);
      } finally {
        autoLeaveTimers.delete(guildId);
      }
    }, AUTO_LEAVE_DELAY_MS);

    autoLeaveTimers.set(guildId, timeout);
  });
}
