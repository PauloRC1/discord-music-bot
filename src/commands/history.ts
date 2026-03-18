import { SlashCommandBuilder } from "discord.js";

export const historyCommand = new SlashCommandBuilder()
  .setName("history")
  .setDescription("Mostra as ultimas musicas tocadas neste servidor.");
