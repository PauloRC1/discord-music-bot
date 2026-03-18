import { SlashCommandBuilder } from "discord.js";

export const stopCommand = new SlashCommandBuilder()
  .setName("stop")
  .setDescription("Para a musica e tira o bot do canal de voz.");
