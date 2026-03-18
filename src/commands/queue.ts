import { SlashCommandBuilder } from "discord.js";

export const queueCommand = new SlashCommandBuilder()
  .setName("queue")
  .setDescription("Mostra a fila de reproducao.");
