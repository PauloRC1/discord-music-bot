import { REST, Routes } from "discord.js";
import { commands } from "./commands";
import { config } from "./core/config";
import { logger } from "./core/logger";

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(config.discordToken);

  const body = commands.map((command) => command.toJSON());

  await rest.put(
    Routes.applicationGuildCommands(config.clientId, config.guildId),
    { body },
  );

  logger.info("Slash commands registrados com sucesso.");
}

registerCommands().catch((error) => {
  logger.error("Erro ao registrar slash commands.", error);
  process.exit(1);
});
