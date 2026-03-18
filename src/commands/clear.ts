import { SlashCommandBuilder } from "discord.js";

export const clearCommand = new SlashCommandBuilder()
  .setName("clear")
  .setDescription("Limpa a fila atual sem desconectar o bot.");
