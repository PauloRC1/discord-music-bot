import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
  Client,
  GuildBasedChannel,
  GuildMember,
  Interaction,
  InteractionReplyOptions,
} from "discord.js";
import { LoadType, type Player, type Track } from "shoukaku";
import {
  createErrorEmbed,
  createFavoritesEmbed,
  createHistoryEmbed,
  createInfoEmbed,
  createPlayerControls,
  createPlaylistsEmbed,
  createStatusEmbed,
  createSuccessEmbed,
  createTrackEmbed,
} from "../core/embeds";
import { logger } from "../core/logger";
import { getLavalink } from "../music/lavalink/client";
import {
  clearSession,
  dequeueTrack,
  enqueueTrack,
  getCurrentTrack,
  getHistory,
  getLoopMode,
  getSession,
  getVolume,
  peekQueue,
  setCurrentTrack,
  setSessionChannels,
  setVolume,
} from "../music/queue/queueManager";
import {
  addFavorite,
  listFavorites,
  removeFavorite,
} from "../music/services/favoritesService";
import { loadPlaylist, listPlaylists } from "../music/services/playlistService";
import {
  extractTracksFromResult,
  resolvePlayableQuery,
} from "../music/services/playService";

async function replyToInteraction(
  interaction: ChatInputCommandInteraction | ButtonInteraction,
  options: string | InteractionReplyOptions,
) {
  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(options);
  }

  return interaction.reply(options);
}

function getGuildPlayer(interaction: ChatInputCommandInteraction | ButtonInteraction) {
  if (!interaction.guild) {
    return null;
  }

  return getLavalink().players.get(interaction.guild.id) ?? null;
}

function getGuildMember(interaction: ChatInputCommandInteraction | ButtonInteraction) {
  if (!interaction.member || !("voice" in interaction.member)) {
    return null;
  }

  return interaction.member as GuildMember;
}

async function ensureGuildInteraction(
  interaction: ChatInputCommandInteraction | ButtonInteraction,
) {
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

async function ensureSameVoiceChannel(
  interaction: ChatInputCommandInteraction | ButtonInteraction,
  player: Player | null,
) {
  if (!interaction.guild || !player) {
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

function createQueueTrack(requestedBy: string, track: Track) {
  return {
    requestedBy,
    track,
  };
}

async function connectPlayer(
  interaction: ChatInputCommandInteraction | ButtonInteraction,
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
  interaction: ChatInputCommandInteraction | ButtonInteraction,
  player: Player,
  queueTrack: ReturnType<typeof createQueueTrack>,
) {
  if (!interaction.guild) {
    return;
  }

  setCurrentTrack(interaction.guild.id, queueTrack);
  await player.playTrack({
    track: {
      encoded: queueTrack.track.encoded,
    },
  });
}

async function playNextTrack(
  interaction: ChatInputCommandInteraction | ButtonInteraction,
  player: Player,
) {
  if (!interaction.guild) {
    return false;
  }

  const guildId = interaction.guild.id;
  const session = getSession(guildId);
  const current = session.current;

  if (current) {
    if (session.loopMode === "track") {
      await startTrack(interaction, player, current);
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

  await startTrack(interaction, player, nextTrack);
  return true;
}

async function enqueueResolvedTracks(
  interaction: ChatInputCommandInteraction,
  requestedBy: string,
  tracks: Track[],
  footer?: string,
) {
  if (!interaction.guild) {
    return;
  }

  const channel = getGuildMember(interaction)?.voice.channel ?? null;

  if (!channel) {
    await replyToInteraction(interaction, {
      embeds: [
        createErrorEmbed(
          "Canal de voz necessario",
          "Voce precisa estar em um canal de voz.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const player = await connectPlayer(interaction, channel.id);

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [createErrorEmbed("Falha", "Nao consegui conectar o player.")],
      ephemeral: true,
    });
    return;
  }

  const queueTracks = tracks.map((track) => createQueueTrack(requestedBy, track));
  const currentTrack = getCurrentTrack(interaction.guild.id);
  const shouldStartImmediately = !currentTrack && !player.track;

  // Reuse the same queue flow for favorites and local playlists so these entry
  // points behave exactly like /play from the user's perspective.
  if (shouldStartImmediately) {
    const [firstTrack, ...restTracks] = queueTracks;

    for (const pending of restTracks) {
      enqueueTrack(interaction.guild.id, pending);
    }

    await startTrack(interaction, player, firstTrack);
    await replyToInteraction(interaction, {
      embeds: [
        createTrackEmbed("Now Playing", firstTrack, {
          footer,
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
          footer ??
          (queueTracks.length > 1
            ? `${queueTracks.length} faixas adicionadas na fila.`
            : `Posicao na fila: ${peekQueue(interaction.guild.id).length}`),
        loopMode: getLoopMode(interaction.guild.id),
        volume: getVolume(interaction.guild.id),
      }),
    ],
    components: [createPlayerControls(player.paused)],
  });
}

function getFavoriteQuery() {
  return (interaction: ChatInputCommandInteraction | ButtonInteraction) => {
    if (!interaction.guild) {
      return null;
    }

    const current = getCurrentTrack(interaction.guild.id);

    if (!current) {
      return null;
    }

    const uri = current.track.info.uri;

    return {
      label: `${current.track.info.title} - ${current.track.info.author}`,
      query:
        uri && /^https?:\/\//i.test(uri)
          ? uri
          : `${current.track.info.title} ${current.track.info.author}`,
    };
  };
}

async function resolveTracks(query: string) {
  const node = getLavalink().getIdealNode();

  if (!node) {
    throw new Error("Nenhum node Lavalink disponivel.");
  }

  const playable = await resolvePlayableQuery(query);
  const result = await node.rest.resolve(playable.lavalinkQuery);

  if (!result || result.loadType === LoadType.EMPTY) {
    return [] as Track[];
  }

  if (result.loadType === LoadType.ERROR) {
    throw new Error(result.data.message);
  }

  return extractTracksFromResult(result);
}

function getVoiceChannelName(channel: GuildBasedChannel | null) {
  if (!channel || !("name" in channel)) {
    return null;
  }

  return channel.name;
}

async function handleStatus(interaction: ChatInputCommandInteraction, client: Client) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);
  const session = getSession(interaction.guild.id);
  const voiceChannel =
    session.voiceChannelId
      ? ((client.channels.cache.get(session.voiceChannelId) ??
          (await client.channels.fetch(session.voiceChannelId).catch(() => null))) as
          | GuildBasedChannel
          | null)
      : null;

  await replyToInteraction(interaction, {
    embeds: [
      createStatusEmbed({
        connected: Boolean(player),
        paused: player?.paused ?? false,
        queueSize: peekQueue(interaction.guild.id).length,
        volume: getVolume(interaction.guild.id),
        loopMode: getLoopMode(interaction.guild.id),
        current: getCurrentTrack(interaction.guild.id),
        nodeName: player?.node.name ?? "local",
        ping: player?.ping ?? -1,
        voiceChannelName: getVoiceChannelName(voiceChannel),
      }),
    ],
    ephemeral: true,
  });
}

async function handleSeek(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player || !player.track) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Nada tocando", "Nao ha nenhuma musica tocando agora.")],
      ephemeral: true,
    });
    return;
  }

  const seconds = interaction.options.getInteger("seconds", true);
  const duration = getCurrentTrack(interaction.guild.id)?.track.info.length ?? 0;
  const target = Math.max(0, Math.min(player.position + seconds * 1000, duration || player.position + seconds * 1000));

  await player.seekTo(target);
  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Posicao atualizada", `Nova posicao: **${Math.floor(target / 1000)}s**.`)],
  });
}

async function handleHistory(interaction: ChatInputCommandInteraction) {
  if (!(await ensureGuildInteraction(interaction)) || !interaction.guild) {
    return;
  }

  await replyToInteraction(interaction, {
    embeds: [createHistoryEmbed(getHistory(interaction.guild.id))],
    ephemeral: true,
  });
}

async function handleFavoriteAdd(interaction: ChatInputCommandInteraction | ButtonInteraction) {
  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const payload = getFavoriteQuery()(interaction);

  if (!payload) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Nada tocando", "Nao ha musica atual para favoritar.")],
      ephemeral: true,
    });
    return;
  }

  const position = addFavorite(interaction.user.id, payload);
  await replyToInteraction(interaction, {
    embeds: [createSuccessEmbed("Favorito salvo", `Salvei nos favoritos. Posicao ${position}.`)],
    ephemeral: true,
  });
}

async function handleFavorite(interaction: ChatInputCommandInteraction) {
  const subcommand = interaction.options.getSubcommand(true);
  const favorites = listFavorites(interaction.user.id);

  if (subcommand === "add") {
    await handleFavoriteAdd(interaction);
    return;
  }

  if (subcommand === "list") {
    await replyToInteraction(interaction, {
      embeds: [createFavoritesEmbed("Seus Favoritos", favorites)],
      ephemeral: true,
    });
    return;
  }

  const position = interaction.options.getInteger("position", true) - 1;

  if (subcommand === "remove") {
    const removed = removeFavorite(interaction.user.id, position);

    await replyToInteraction(interaction, {
      embeds: [
        removed
          ? createSuccessEmbed("Favorito removido", `Removi **${removed.label}**.`)
          : createErrorEmbed("Posicao invalida", "Esse favorito nao existe."),
      ],
      ephemeral: true,
    });
    return;
  }

  const favorite = favorites[position];

  if (!favorite) {
    await replyToInteraction(interaction, {
      embeds: [createErrorEmbed("Posicao invalida", "Esse favorito nao existe.")],
      ephemeral: true,
    });
    return;
  }

  try {
    await interaction.deferReply();
    const tracks = await resolveTracks(favorite.query);

    if (tracks.length === 0) {
      await replyToInteraction(interaction, {
        embeds: [createInfoEmbed("Nenhum resultado", "Nao consegui tocar esse favorito.")],
      });
      return;
    }

    await enqueueResolvedTracks(
      interaction,
      interaction.user.username,
      tracks,
      `Favorito: ${favorite.label}`,
    );
  } catch (error) {
    logger.error("Falha ao tocar favorito.", error);
    await replyToInteraction(interaction, {
      embeds: [createErrorEmbed("Falha", "Nao consegui carregar esse favorito.")],
    });
  }
}

async function handlePlaylist(interaction: ChatInputCommandInteraction) {
  const subcommand = interaction.options.getSubcommand(true);

  if (subcommand === "list") {
    await replyToInteraction(interaction, {
      embeds: [createPlaylistsEmbed("Playlists Locais", listPlaylists())],
      ephemeral: true,
    });
    return;
  }

  const name = interaction.options.getString("name", true);
  const playlist = loadPlaylist(name);

  if (!playlist) {
    await replyToInteraction(interaction, {
      embeds: [createErrorEmbed("Playlist nao encontrada", "Nao achei essa playlist local.")],
      ephemeral: true,
    });
    return;
  }

  if (subcommand === "show") {
    await replyToInteraction(interaction, {
      embeds: [
        createPlaylistsEmbed(
          `Playlist: ${playlist.name}`,
          playlist.tracks.map((track, index) => `${index + 1}. ${track}`),
          `Total: ${playlist.tracks.length} faixa(s)`,
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const entries =
    subcommand === "random"
      ? [...playlist.tracks].sort(() => Math.random() - 0.5)
      : playlist.tracks;

  try {
    await interaction.deferReply();
    const tracks: Track[] = [];

    // Local playlists store plain search strings/URLs. Each entry is resolved
    // through Lavalink at load time so the file format stays simple to edit.
    for (const entry of entries) {
      const resolved = await resolveTracks(entry);
      tracks.push(...resolved);
    }

    if (tracks.length === 0) {
      await replyToInteraction(interaction, {
        embeds: [createInfoEmbed("Playlist vazia", "Nao encontrei faixas tocaveis nessa playlist.")],
      });
      return;
    }

    await enqueueResolvedTracks(
      interaction,
      interaction.user.username,
      tracks,
      `Playlist local: ${playlist.name} (${tracks.length} faixa(s))`,
    );
  } catch (error) {
    logger.error("Falha ao carregar playlist local.", error);
    await replyToInteraction(interaction, {
      embeds: [createErrorEmbed("Falha", "Nao consegui carregar essa playlist.")],
    });
  }
}

async function handleButton(interaction: ButtonInteraction) {
  if (interaction.customId === "player:favorite") {
    await handleFavoriteAdd(interaction);
    return;
  }

  if (!(await ensureGuildInteraction(interaction))) {
    return;
  }

  const player = getGuildPlayer(interaction);

  if (!(await ensureSameVoiceChannel(interaction, player))) {
    return;
  }

  if (!player) {
    await replyToInteraction(interaction, {
      embeds: [createInfoEmbed("Nada conectado", "Nao ha player ativo no momento.")],
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "player:pause") {
    if (!player.track) {
      await replyToInteraction(interaction, {
        embeds: [createInfoEmbed("Nada tocando", "Nao ha musica tocando agora.")],
        ephemeral: true,
      });
      return;
    }

    await player.setPaused(!player.paused);
    await replyToInteraction(interaction, {
      embeds: [
        createSuccessEmbed(
          player.paused ? "Retomada" : "Pausada",
          player.paused ? "Musica retomada." : "Musica pausada.",
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "player:skip") {
    if (!player.track) {
      await replyToInteraction(interaction, {
        embeds: [createInfoEmbed("Nada tocando", "Nao ha musica tocando agora.")],
        ephemeral: true,
      });
      return;
    }

    await player.stopTrack();
    await playNextTrack(interaction, player);
    await replyToInteraction(interaction, {
      embeds: [createSuccessEmbed("Pulada", "Musica pulada.")],
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === "player:stop") {
    await getLavalink().leaveVoiceChannel(interaction.guild!.id);
    clearSession(interaction.guild!.id);
    await replyToInteraction(interaction, {
      embeds: [createSuccessEmbed("Playback encerrado", "Playback encerrado e bot desconectado.")],
      ephemeral: true,
    });
  }
}

export function registerExtraInteractionEvent(client: Client) {
  client.on("interactionCreate", async (interaction: Interaction) => {
    try {
      if (interaction.isButton()) {
        await handleButton(interaction);
        return;
      }

      if (!interaction.isChatInputCommand()) {
        return;
      }

      const { commandName } = interaction;

      if (commandName === "status") {
        await handleStatus(interaction, client);
        return;
      }

      if (commandName === "seek") {
        await handleSeek(interaction);
        return;
      }

      if (commandName === "history") {
        await handleHistory(interaction);
        return;
      }

      if (commandName === "favorite") {
        await handleFavorite(interaction);
        return;
      }

      if (commandName === "playlist") {
        await handlePlaylist(interaction);
        return;
      }

      if (commandName === "q" || commandName === "np") {
        if (!interaction.guild) {
          return;
        }

        if (commandName === "q") {
          const queue = peekQueue(interaction.guild.id);
          await replyToInteraction(interaction, {
            embeds: [
              createPlaylistsEmbed(
                "Fila atual",
                queue.length > 0
                  ? queue.map((item, index) => `${index + 1}. ${item.track.info.title}`)
                  : ["A fila esta vazia."],
                `Loop: ${getLoopMode(interaction.guild.id)} | Volume: ${getVolume(interaction.guild.id)}%`,
              ),
            ],
            ephemeral: true,
          });
          return;
        }

        const player = getGuildPlayer(interaction);
        const current = getCurrentTrack(interaction.guild.id);

        if (!current) {
          await replyToInteraction(interaction, {
            embeds: [createInfoEmbed("Nada tocando", "Nao ha musica tocando agora.")],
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
          ephemeral: true,
        });
        return;
      }
    } catch (error) {
      logger.error("Erro ao processar extraInteractions.", error);
    }
  });
}
