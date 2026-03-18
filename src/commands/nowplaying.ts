import { SlashCommandBuilder } from "discord.js";

export const nowPlayingCommand = new SlashCommandBuilder()
  .setName("nowplaying")
  .setDescription("Mostra a musica que esta tocando agora.");
