import { SlashCommandBuilder } from "discord.js";

export const pauseCommand = new SlashCommandBuilder()
  .setName("pause")
  .setDescription("Pausa a musica atual.");
