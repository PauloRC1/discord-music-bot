import { SlashCommandBuilder } from "discord.js";

export const volumeCommand = new SlashCommandBuilder()
  .setName("volume")
  .setDescription("Ajusta o volume do player.")
  .addIntegerOption((option) =>
    option
      .setName("percent")
      .setDescription("Volume entre 0 e 200")
      .setRequired(true)
      .setMinValue(0)
      .setMaxValue(200),
  );
