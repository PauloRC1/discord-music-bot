import { SlashCommandBuilder } from "discord.js";

export const leaveCommand = new SlashCommandBuilder()
  .setName("leave")
  .setDescription("Faz o bot sair do canal de voz.");
