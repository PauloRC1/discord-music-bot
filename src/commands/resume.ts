import { SlashCommandBuilder } from "discord.js";

export const resumeCommand = new SlashCommandBuilder()
  .setName("resume")
  .setDescription("Continua a musica pausada.");
