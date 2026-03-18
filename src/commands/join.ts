import { SlashCommandBuilder } from "discord.js";

export const joinCommand = new SlashCommandBuilder()
  .setName("join")
  .setDescription("Faz o bot entrar no seu canal de voz.");
