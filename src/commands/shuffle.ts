import { SlashCommandBuilder } from "discord.js";

export const shuffleCommand = new SlashCommandBuilder()
  .setName("shuffle")
  .setDescription("Embaralha as musicas que estao na fila.");
