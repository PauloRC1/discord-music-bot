import type {
  ChatInputCommandInteraction,
  Client,
  GuildMember,
  Interaction,
  InteractionReplyOptions,
  MessageCreateOptions,
  TextBasedChannel,
} from "discord.js";
import { LoadType, type Player, type TrackEndEvent } from "shoukaku";
import {
  createErrorEmbed,
  createHelpEmbed,
  createInfoEmbed,
  createPlayerControls,
  createQueueEmbed,
  createSuccessEmbed,
  createTrackEmbed,
} from "../core/embeds";
import { logger } from "../core/logger";
import { getLavalink } from "../music/lavalink/client";
import {
  clearQueue,
  clearSession,
  dequeueTrack,
  enqueueTrack,
  getCurrentTrack,
  getLoopMode,
  getSession,
  getVolume,
  peekQueue,
  pushHistoryTrack,
  removeTrack,
  setCurrentTrack,
  setLoopMode,
  setSessionChannels,
  setVolume,
  shuffleQueue,
} from "../music/queue/queueManager";
import {
  extractTracksFromResult,
  resolvePlayableQuery,
} from "../music/services/playService";
import type { LoopMode, QueueTrack } from "../music/types/music";

const playerListeners = new Set<string>();

async function replyToInteraction(
  interaction: ChatInputCommandInteraction,
  options: string | InteractionReplyOptions,
) {
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(options);
  }

  return interaction.reply(options);
}

async function sendTextMessage(
  client: Client,
  channelId: string | null,
  options: MessageCreateOptions,
) {
  if (!channelId) {
    return;
  }

  const cached = client.channels.cache.get(channelId);
  const channel =
    cached ?? ((await client.channels.fetch(channelId).catch(() => null)) as
      | TextBasedChannel
      | null);

  if (!channel?.isTextBased() || !("send" in channel)) {
    return;
  }

  await channel.send(options).catch(() => null);
}

function getGuildPlayer(interaction: ChatInputCommandInteraction) {
  if (!interaction.guild) {
    return null;
  }

  return getLavalink().players.get(interaction.guild.id) ?? null;
}

function getGuildMember(interaction: ChatInputCommandInteraction) {
  if (!interaction.member || !("voice" in interaction.member)) {
    return null;
  }

  return interaction.member as GuildMember;
}

async function ensureGuildInteraction(interaction: ChatInputCommandInteraction) {
  if (interaction.guild) {
    return true;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createErrorEmbed(
        "Comando indisponivel",
        "Esse comando so pode ser usado dentro de um servidor.",
      ),
    ],
    ephemeral: true,
  });

  return false;
}

async function ensureMemberVoiceChannel(
  interaction: ChatInputCommandInteraction,
) {
  const member = getGuildMember(interaction);
  const channel = member?.voice.channel ?? null;

  if (channel) {
    return channel;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createErrorEmbed(
        "Canal de voz necessario",
        "Voce precisa estar em um canal de voz.",
      ),
    ],
    ephemeral: true,
  });

  return null;
}

async function ensureSameVoiceChannel(
  interaction: ChatInputCommandInteraction,
  player: Player | null,
) {
  if (!interaction.guild) {
    return false;
  }

  if (!player) {
    return true;
  }

  const memberChannel = getGuildMember(interaction)?.voice.channel?.id ?? null;
  const sessionChannel = getSession(interaction.guild.id).voiceChannelId;

  if (!sessionChannel || !memberChannel || sessionChannel === memberChannel) {
    return true;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createErrorEmbed(
        "Canal incorreto",
        "Voce precisa estar no mesmo canal de voz do bot para usar esse comando.",
      ),
    ],
    ephemeral: true,
  });

  return false;
}

function createQueueTrack(
  interaction: ChatInputCommandInteraction,
  track: QueueTrack["track"],
): QueueTrack {
  return {
    requestedBy: interaction.user.username,
    track,
  };
}

async function connectPlayer(
  interaction: ChatInputCommandInteraction,
  channelId: string,
) {
  if (!interaction.guild) {
    return null;
  }

  const lavalink = getLavalink();
  const player =
    lavalink.players.get(interaction.guild.id) ??
    (await lavalink.joinVoiceChannel({
      guildId: interaction.guild.id,
      channelId,
      shardId: interaction.guild.shardId,
      deaf: true,
    }));

  setSessionChannels(interaction.guild.id, channelId, interaction.channelId);
  await player.setGlobalVolume(getVolume(interaction.guild.id));

  return player;
}

async function startTrack(
  client: Client,
  guildId: string,
  player: Player,
  queueTrack: QueueTrack,
  announceInTextChannel: boolean,
) {
  // The current track is stored separately from the queue so embeds and loop mode
  // can work without depending on Lavalink's raw player state.
  setCurrentTrack(guildId, queueTrack);
  pushHistoryTrack(guildId, queueTrack);

  await player.playTrack({
    track: {
      encoded: queueTrack.track.encoded,
    },
  });

  if (announceInTextChannel) {
    await sendTextMessage(client, getSession(guildId).textChannelId, {
      embeds: [
        createTrackEmbed("Now Playing", queueTrack, {
          loopMode: getLoopMode(guildId),
          volume: getVolume(guildId),
        }),
      ],
      components: [createPlayerControls(player.paused)],
    });
  }
}

async function playNextTrack(
  client: Client,
  guildId: string,
  player: Player,
  options?: { skipCurrent?: boolean },
) {
  const session = getSession(guildId);
  const current = session.current;

  // Loop logic is applied before consuming the next queue item so skip can bypass
  // the current track while natural endings still honor the configured mode.
  if (!options?.skipCurrent && current) {
    if (session.loopMode === "track") {
      await startTrack(client, guildId, player, current, true);
      return true;
    }

    if (session.loopMode === "queue") {
      enqueueTrack(guildId, current);
    }
  }

  const nextTrack = dequeueTrack(guildId);

  if (!nextTrack) {
    setCurrentTrack(guildId, null);
    return false;
  }

  await startTrack(client, guildId, player, nextTrack, true);
  return true;
}

function attachPlayerListeners(client: Client, guildId: string, player: Player) {
  if (playerListeners.has(guildId)) {
    return;
  }

  // Listeners are attached once per guild player to avoid duplicated queue
  // advancement when the bot reconnects or joins the same guild again.
  playerListeners.add(guildId);

  player.on("end", async (event: TrackEndEvent) => {
    if (
      event.reason === "replaced" ||
      event.reason === "stopped" ||
      event.reason === "cleanup"
    ) {
      return;
    }

    try {
      await playNextTrack(client, guildId, player);
    } catch (error) {
      logger.error("Erro ao tocar proxima musica da fila.", error);
    }
  });

  player.on("closed", () => {
    clearSession(guildId);
    playerListeners.delete(guildId);
  });
}

async function handleJoin(interaction: ChatInputCommandInteraction, client: Client) {
  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const channel = await ensureMemberVoiceChannel(interaction);

  if (!channel || !interaction.guild) {
    return;
  }

  const player = await connectPlayer(interaction, channel.id);

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Falha ao conectar",
          "Nao consegui conectar o player no canal de voz.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  attachPlayerListeners(client, interaction.guild.id, player);

  await replyToInteraction(interaction, {
    embeds: [
      createSuccessEmbed("Conectado", `Entrei no canal **${channel.name}**.`),
    ],
  });
}

async function handleLeave(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada conectado",
          "Eu nao estou conectado em nenhum canal de voz.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  clearSession(interaction.guild.id);
  await getLavalink().leaveVoiceChannel(interaction.guild.id);

  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Desconectado", "Sai do canal de voz.")],
  });
}

async function handlePlay(interaction: ChatInputCommandInteraction, client: Client) {
  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const channel = await ensureMemberVoiceChannel(interaction);

  if (!channel || !interaction.guild) {
    return;
  }

  const existingPlayer = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, existingPlayer))) {
    return;
  }

  const query = interaction.options.getString("query", true);
  await interaction.deferReply();

  const lavalink = getLavalink();
  const node = lavalink.getIdealNode();

  if (!node) {
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Lavalink indisponivel",
          "Nenhum node Lavalink disponivel no momento.",
        ),
      ],
    });
    return;
  }

  let playableQuery: Awaited<ReturnType<typeof resolvePlayableQuery>>;

  try {
    playableQuery = await resolvePlayableQuery(query);
  } catch (error) {
    logger.error("Falha ao resolver link do Spotify.", error);
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Spotify indisponivel",
          "Nao consegui ler esse link do Spotify. Verifique as credenciais ou use uma busca comum.",
        ),
      ],
    });
    return;
  }

  const result = await node.rest.resolve(playableQuery.lavalinkQuery);

  if (!result || result.loadType === LoadType.EMPTY) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nenhum resultado",
          `Nao encontrei nenhuma faixa para: **${playableQuery.displayQuery}**.`,
        ),
      ],
    });
    return;
  }

  if (result.loadType === LoadType.ERROR) {
    logger.error(`Falha ao resolver a busca: ${result.data.message}`);
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Falha na busca",
          "A busca falhou no node. Tenta de novo em alguns segundos.",
        ),
      ],
    });
    return;
  }

  const tracks = extractTracksFromResult(result);

  if (tracks.length === 0) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada tocavel",
          "Nao encontrei nenhuma faixa tocavel.",
        ),
      ],
    });
    return;
  }

  const player = await connectPlayer(interaction, channel.id);

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Falha ao conectar",
          "Nao consegui conectar o player no canal de voz.",
        ),
      ],
    });
    return;
  }

  attachPlayerListeners(client, interaction.guild.id, player);

  const queueTracks = tracks.map((track) => createQueueTrack(interaction, track));
  const currentTrack = getCurrentTrack(interaction.guild.id);
  const shouldStartImmediately = !currentTrack && !player.track;

  if (shouldStartImmediately) {
    const [firstTrack, ...restTracks] = queueTracks;

    for (const pendingTrack of restTracks) {
      enqueueTrack(interaction.guild.id, pendingTrack);
    }

    await startTrack(client, interaction.guild.id, player, firstTrack, false);

    await replyToInteraction(interaction, {
      embeds: [
        createTrackEmbed("Now Playing", firstTrack, {
          footer:
            restTracks.length > 0
              ? `Playlist carregada com ${queueTracks.length} faixas.`
              : undefined,
          loopMode: getLoopMode(interaction.guild.id),
          volume: getVolume(interaction.guild.id),
        }),
      ],
      components: [createPlayerControls(player.paused)],
    });
    return;
  }

  for (const queueTrack of queueTracks) {
    enqueueTrack(interaction.guild.id, queueTrack);
  }

  const lastTrack = queueTracks[queueTracks.length - 1];

  await replyToInteraction(interaction, {
    embeds: [
      createTrackEmbed("Added to Queue", lastTrack, {
        footer:
          queueTracks.length > 1
            ? `${queueTracks.length} faixas adicionadas na fila.`
            : `Posicao na fila: ${peekQueue(interaction.guild.id).length}`,
        loopMode: getLoopMode(interaction.guild.id),
        volume: getVolume(interaction.guild.id),
      }),
    ],
    components: [createPlayerControls(player.paused)],
  });
}

async function handlePause(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player || !player.track) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada tocando",
          "Nao ha nenhuma musica tocando agora.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (player.paused) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Ja pausada", "A musica ja esta pausada.")],
      ephemeral: true,
    });
    return;
  }

  await player.setPaused(true);
  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Pausada", "Musica pausada.")],
  });
}

async function handleResume(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player || !player.track) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada tocando",
          "Nao ha nenhuma musica tocando agora.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (!player.paused) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Ja tocando", "A musica ja esta tocando.")],
      ephemeral: true,
    });
    return;
  }

  await player.setPaused(false);
  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Retomada", "Musica retomada.")],
  });
}

async function handleSkip(interaction: ChatInputCommandInteraction, client: Client) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player || !player.track) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada tocando",
          "Nao ha nenhuma musica tocando agora.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  await player.stopTrack();
  await playNextTrack(client, interaction.guild.id, player, { skipCurrent: true });

  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Pulada", "Musica pulada.")],
  });
}

async function handleStop(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada conectado",
          "Eu nao estou conectado em nenhum canal de voz.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  clearSession(interaction.guild.id);
  await player.stopTrack();
  await getLavalink().leaveVoiceChannel(interaction.guild.id);

  await replyToInteraction(interaction, {
    embeds: [
      createSuccessEmbed(
        "Playback encerrado",
        "Playback encerrado e bot desconectado.",
      ),
    ],
  });
}

async function handleQueue(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const current = getCurrentTrack(interaction.guild.id);
  const queue = peekQueue(interaction.guild.id);

  if (!current && queue.length === 0) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Fila vazia", "A fila esta vazia.")],
      ephemeral: true,
    });
    return;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createQueueEmbed(
        current,
        queue,
        getLoopMode(interaction.guild.id),
        getVolume(interaction.guild.id),
      ),
    ],
  });
}

async function handleNowPlaying(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const current = getCurrentTrack(interaction.guild.id);

  if (!current) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Nada tocando",
          "Nao ha nenhuma musica tocando agora.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createTrackEmbed("Now Playing", current, {
        positionMs: player?.position ?? 0,
        loopMode: getLoopMode(interaction.guild.id),
        volume: getVolume(interaction.guild.id),
      }),
    ],
    components: [createPlayerControls(player?.paused ?? false)],
  });
}

async function handleClear(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const removedCount = clearQueue(interaction.guild.id);

  await replyToInteraction(interaction, {
    embeds: [
      createSuccessEmbed(
        "Fila limpa",
        removedCount > 0
          ? `${removedCount} faixa(s) removida(s) da fila.`
          : "A fila ja estava vazia.",
      ),
    ],
  });
}

async function handleShuffle(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const queue = peekQueue(interaction.guild.id);

  if (queue.length < 2) {
    await replyToInteraction(interaction, {
      embeds: [
        createInfoEmbed(
          "Poucas musicas",
          "Preciso de pelo menos 2 faixas na fila para embaralhar.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  shuffleQueue(interaction.guild.id);

  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Fila embaralhada", "A ordem da fila foi atualizada.")],
  });
}

async function handleRemove(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const position = interaction.options.getInteger("position", true);
  const removedTrack = removeTrack(interaction.guild.id, position - 1);

  if (!removedTrack) {
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Posicao invalida",
          "Escolha um numero valido dentro da fila.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  await replyToInteraction(interaction, {
    embeds: [
      createSuccessEmbed(
        "Removida da fila",
        `Removi **${removedTrack.track.info.title}** da fila.`,
      ),
    ],
  });
}

async function handleLoop(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const mode = interaction.options.getString("mode", true) as LoopMode;
  setLoopMode(interaction.guild.id, mode);

  const messages: Record<LoopMode, string> = {
    off: "Loop desligado.",
    track: "Loop da musica atual ativado.",
    queue: "Loop da fila inteira ativado.",
  };

  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Loop atualizado", messages[mode])],
  });
}

async function handleVolume(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  const volume = interaction.options.getInteger("percent", true);
  setVolume(interaction.guild.id, volume);

  if (player) {
    await player.setGlobalVolume(volume);
  }

  await replyToInteraction(interaction, {
    embeds: [
      createSuccessEmbed("Volume atualizado", `Volume ajustado para **${volume}%**.`),
    ],
  });
}

async function handleChatInputCommand(
  interaction: ChatInputCommandInteraction,
  client: Client,
) {
  const { commandName } = interaction;

  logger.info(`Comando recebido: /${commandName}`);

  if (commandName === "ping") {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Ping", "Pong!")],
    });
    return;
  }

  if (commandName === "help") {
    await replyToInteraction(interaction, {
      embeds: [createHelpEmbed()],
      ephemeral: true,
    });
    return;
  }

  if (commandName === "join") {
    await handleJoin(interaction, client);
    return;
  }

  if (commandName === "leave") {
    await handleLeave(interaction);
    return;
  }

  if (commandName === "play") {
    await handlePlay(interaction, client);
    return;
  }

  if (commandName === "pause") {
    await handlePause(interaction);
    return;
  }

  if (commandName === "resume") {
    await handleResume(interaction);
    return;
  }

  if (commandName === "skip") {
    await handleSkip(interaction, client);
    return;
  }

  if (commandName === "stop") {
    await handleStop(interaction);
    return;
  }

  if (commandName === "queue") {
    await handleQueue(interaction);
    return;
  }

  if (commandName === "nowplaying") {
    await handleNowPlaying(interaction);
    return;
  }

  if (commandName === "clear") {
    await handleClear(interaction);
    return;
  }

  if (commandName === "shuffle") {
    await handleShuffle(interaction);
    return;
  }

  if (commandName === "remove") {
    await handleRemove(interaction);
    return;
  }

  if (commandName === "loop") {
    await handleLoop(interaction);
    return;
  }

  if (commandName === "volume") {
    await handleVolume(interaction);
    return;
  }

}

export function registerInteractionCreateEvent(client: Client) {
  client.on("interactionCreate", async (interaction: Interaction) => {
    try {
      if (!interaction.isChatInputCommand()) {
        return;
      }

      await handleChatInputCommand(interaction, client);
    } catch (error) {
      logger.error("Erro ao processar interactionCreate.", error);

      if (!interaction.isChatInputCommand()) {
        return;
      }

      try {
        await replyToInteraction(interaction, {
          embeds: [
            createErrorEmbed(
              "Erro inesperado",
              "Ocorreu um erro ao executar este comando.",
            ),
          ],
          ephemeral: true,
        });
      } catch (replyError) {
        logger.error("Falha ao responder erro da interaction.", replyError);
      }
    }
  });
}
