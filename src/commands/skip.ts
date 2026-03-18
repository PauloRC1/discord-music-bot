import { SlashCommandBuilder } from "discord.js";

export const skipCommand = new SlashCommandBuilder()
  .setName("skip")
  .setDescription("Pula a musica atual.");
