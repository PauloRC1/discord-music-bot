import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from "discord.js";
import type { QueueTrack, LoopMode } from "../music/types/music";

const COLORS = {
  danger: 0xe05a47,
  info: 0x3b82f6,
  neutral: 0x1f2937,
  success: 0x22c55e,
};

function formatDuration(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) {
    return "Ao vivo ou desconhecida";
  }

  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatLoopMode(loopMode: LoopMode) {
  switch (loopMode) {
    case "track":
      return "Musica atual";
    case "queue":
      return "Fila inteira";
    default:
      return "Desligado";
  }
}

function createProgressBar(positionMs: number, durationMs: number) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return "Ao vivo";
  }

  const clampedPosition = Math.max(0, Math.min(positionMs, durationMs));
  const slots = 12;
  const normalized = clampedPosition / durationMs;
  const markerIndex = Math.min(slots - 1, Math.floor(normalized * slots));

  return Array.from({ length: slots }, (_, index) =>
    index === markerIndex ? "o" : "-",
  ).join("");
}

function baseEmbed(title: string, color: number, description?: string) {
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setTimestamp();

  if (description) {
    embed.setDescription(description);
  }

  return embed;
}

export function createPlayerControls(paused = false) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("player:pause")
      .setLabel(paused ? "Resume" : "Pause")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("player:skip")
      .setLabel("Skip")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("player:stop")
      .setLabel("Stop")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("player:favorite")
      .setLabel("Favorite")
      .setStyle(ButtonStyle.Success),
  );
}

export function createErrorEmbed(title: string, description: string) {
  return baseEmbed(title, COLORS.danger, description);
}

export function createSuccessEmbed(title: string, description: string) {
  return baseEmbed(title, COLORS.success, description);
}

export function createInfoEmbed(title: string, description: string) {
  return baseEmbed(title, COLORS.info, description);
}

export function createTrackEmbed(
  title: string,
  queueTrack: QueueTrack,
  options?: {
    footer?: string;
    positionMs?: number;
    loopMode?: LoopMode;
    volume?: number;
  },
) {
  const { track, requestedBy } = queueTrack;
  const embed = baseEmbed(title, COLORS.info)
    .addFields(
      {
        name: "Faixa",
        value: `[${track.info.title}](${track.info.uri ?? "https://youtube.com"})`,
      },
      {
        name: "Autor",
        value: track.info.author || "Desconhecido",
        inline: true,
      },
      {
        name: "Duracao",
        value: formatDuration(track.info.length),
        inline: true,
      },
      {
        name: "Fonte",
        value: track.info.sourceName || "Desconhecida",
        inline: true,
      },
      {
        name: "Pedido por",
        value: requestedBy,
        inline: true,
      },
    );

  if (typeof options?.positionMs === "number") {
    embed.addFields({
      name: "Progresso",
      value: `${formatDuration(options.positionMs)} ${createProgressBar(options.positionMs, track.info.length)} ${formatDuration(track.info.length)}`,
    });
  }

  if (options?.loopMode || typeof options?.volume === "number") {
    embed.addFields({
      name: "Player",
      value: `Loop: ${formatLoopMode(options?.loopMode ?? "off")} | Volume: ${options?.volume ?? 100}%`,
    });
  }

  if (track.info.artworkUrl) {
    embed.setThumbnail(track.info.artworkUrl);
  }

  if (options?.footer) {
    embed.setFooter({ text: options.footer });
  }

  return embed;
}

export function createQueueEmbed(
  current: QueueTrack | null,
  queue: QueueTrack[],
  loopMode: LoopMode,
  volume: number,
) {
  const embed = baseEmbed("Fila de Reproducao", COLORS.neutral);

  embed.addFields({
    name: "Agora",
    value: current ? current.track.info.title : "Nada tocando no momento",
  });

  embed.addFields({
    name: "Proximas",
    value:
      queue.length > 0
        ? queue
            .slice(0, 10)
            .map((item, index) => `${index + 1}. ${item.track.info.title}`)
            .join("\n")
        : "A fila esta vazia.",
  });

  embed.setFooter({
    text: `Total na fila: ${queue.length} | Loop: ${formatLoopMode(loopMode)} | Volume: ${volume}%`,
  });

  return embed;
}

export function createHelpEmbed() {
  return baseEmbed("Help", COLORS.info, "Comandos disponiveis do bot de musica.")
    .addFields(
      {
        name: "Playback",
        value: [
          "`/play query:<busca>` toca ou adiciona na fila",
          "`/pause`, `/resume`, `/skip`, `/stop`",
          "`/seek seconds:<n>` avanca ou volta a musica",
          "`/join` e `/leave` controlam a conexao",
        ].join("\n"),
      },
      {
        name: "Fila e player",
        value: [
          "`/queue` ou `/q` mostra a fila",
          "`/nowplaying` ou `/np` mostra a musica atual",
          "`/clear`, `/shuffle`, `/remove position:<n>`",
          "`/loop mode:<off|track|queue>`",
          "`/volume percent:<0-200>` e `/status`",
        ].join("\n"),
      },
      {
        name: "Extras",
        value: [
          "`/history` mostra o historico do servidor",
          "`/favorite add|list|play|remove` gerencia favoritos",
          "`/playlist list|show|load|random` usa playlists locais",
          "Os embeds de now playing tambem tem botoes rapidos",
        ].join("\n"),
      },
    )
    .setFooter({ text: "Dica: use /play com nome da musica ou URL." });
}

export function createStatusEmbed(options: {
  connected: boolean;
  paused: boolean;
  queueSize: number;
  volume: number;
  loopMode: LoopMode;
  current: QueueTrack | null;
  nodeName: string;
  ping: number;
  voiceChannelName: string | null;
}) {
  return baseEmbed("Status", COLORS.neutral)
    .addFields(
      {
        name: "Node",
        value: options.nodeName,
        inline: true,
      },
      {
        name: "Ping",
        value: options.ping >= 0 ? `${options.ping}ms` : "Indisponivel",
        inline: true,
      },
      {
        name: "Canal",
        value: options.voiceChannelName ?? "Nao conectado",
        inline: true,
      },
      {
        name: "Player",
        value: options.connected
          ? options.paused
            ? "Conectado e pausado"
            : "Conectado e tocando"
          : "Desconectado",
      },
      {
        name: "Fila",
        value: `${options.queueSize} faixa(s)`,
        inline: true,
      },
      {
        name: "Loop / Volume",
        value: `${formatLoopMode(options.loopMode)} / ${options.volume}%`,
        inline: true,
      },
      {
        name: "Agora",
        value: options.current?.track.info.title ?? "Nada tocando",
      },
    );
}

export function createHistoryEmbed(history: QueueTrack[]) {
  return baseEmbed("Historico", COLORS.neutral)
    .addFields({
      name: "Ultimas faixas",
      value:
        history.length > 0
          ? history
              .slice(0, 10)
              .map(
                (item, index) =>
                  `${index + 1}. ${item.track.info.title} - ${item.track.info.author}`,
              )
              .join("\n")
          : "Nenhuma musica foi tocada ainda.",
    });
}

export function createFavoritesEmbed(
  title: string,
  favorites: Array<{ label: string; query: string }>,
) {
  return baseEmbed(title, COLORS.neutral)
    .addFields({
      name: "Favoritos",
      value:
        favorites.length > 0
          ? favorites
              .slice(0, 15)
              .map((item, index) => `${index + 1}. ${item.label}`)
              .join("\n")
          : "Voce ainda nao tem favoritos salvos.",
    })
    .setFooter({ text: "Use /favorite play position:<n> para tocar um favorito." });
}

export function createPlaylistsEmbed(
  title: string,
  items: string[],
  footer?: string,
) {
  const embed = baseEmbed(title, COLORS.neutral).addFields({
    name: "Itens",
    value: items.length > 0 ? items.join("\n") : "Nada para mostrar.",
  });

  if (footer) {
    embed.setFooter({ text: footer });
  }

  return embed;
}
