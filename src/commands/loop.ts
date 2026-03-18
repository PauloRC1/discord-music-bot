import { SlashCommandBuilder } from "discord.js";

export const loopCommand = new SlashCommandBuilder()
  .setName("loop")
  .setDescription("Controla o loop da musica atual ou da fila.")
  .addStringOption((option) =>
    option
      .setName("mode")
      .setDescription("Modo do loop")
      .setRequired(true)
      .addChoices(
        { name: "Off", value: "off" },
        { name: "Track", value: "track" },
        { name: "Queue", value: "queue" },
      ),
  );
