import { SlashCommandBuilder } from "discord.js";

export const playlistCommand = new SlashCommandBuilder()
  .setName("playlist")
  .setDescription("Carrega ou consulta playlists locais do bot.")
  .addSubcommand((subcommand) =>
    subcommand
      .setName("list")
      .setDescription("Lista as playlists locais disponiveis."),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("show")
      .setDescription("Mostra as faixas de uma playlist local.")
      .addStringOption((option) =>
        option
          .setName("name")
          .setDescription("Nome da playlist")
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("load")
      .setDescription("Carrega uma playlist local na fila.")
      .addStringOption((option) =>
        option
          .setName("name")
          .setDescription("Nome da playlist")
          .setRequired(true),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("random")
      .setDescription("Carrega uma playlist local em ordem aleatoria.")
      .addStringOption((option) =>
        option
          .setName("name")
          .setDescription("Nome da playlist")
          .setRequired(true),
      ),
  );
