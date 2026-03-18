import { SlashCommandBuilder } from "discord.js";

export const favoriteCommand = new SlashCommandBuilder()
  .setName("favorite")
  .setDescription("Gerencia suas musicas favoritas.")
  .addSubcommand((subcommand) =>
    subcommand
      .setName("add")
      .setDescription("Salva a musica atual nos seus favoritos."),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("list")
      .setDescription("Mostra seus favoritos salvos."),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("play")
      .setDescription("Toca um favorito salvo pela posicao.")
      .addIntegerOption((option) =>
        option
          .setName("position")
          .setDescription("Posicao do favorito")
          .setRequired(true)
          .setMinValue(1),
      ),
  )
  .addSubcommand((subcommand) =>
    subcommand
      .setName("remove")
      .setDescription("Remove um favorito salvo pela posicao.")
      .addIntegerOption((option) =>
        option
          .setName("position")
          .setDescription("Posicao do favorito")
          .setRequired(true)
          .setMinValue(1),
      ),
  );
