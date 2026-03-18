import { SlashCommandBuilder } from "discord.js";

export const seekCommand = new SlashCommandBuilder()
  .setName("seek")
  .setDescription("Avanca ou volta a musica atual.")
  .addIntegerOption((option) =>
    option
      .setName("seconds")
      .setDescription("Segundos para avancar ou voltar")
      .setRequired(true),
  );
