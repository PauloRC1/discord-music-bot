import { SlashCommandBuilder } from "discord.js";

export const removeCommand = new SlashCommandBuilder()
  .setName("remove")
  .setDescription("Remove uma musica especifica da fila.")
  .addIntegerOption((option) =>
    option
      .setName("position")
      .setDescription("Posicao da musica na fila")
      .setRequired(true)
      .setMinValue(1),
  );
