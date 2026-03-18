import { SlashCommandBuilder } from "discord.js";

export const statusCommand = new SlashCommandBuilder()
  .setName("status")
  .setDescription("Mostra o status atual do player e do node.");
