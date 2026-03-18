import { SlashCommandBuilder } from "discord.js";

export const playCommand = new SlashCommandBuilder()
  .setName("play")
  .setDescription("Toca uma musica ou adiciona na fila.")
  .addStringOption((option) =>
    option
      .setName("query")
      .setDescription("Nome da musica ou URL")
      .setRequired(true),
  );
