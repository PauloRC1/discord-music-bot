import { createClient } from "./core/client";
import { config } from "./core/config";
import { logger } from "./core/logger";
import { registerExtraInteractionEvent } from "./events/extraInteractions";
import { registerInteractionCreateEvent } from "./events/interactionCreate";
import { registerReadyEvent } from "./events/ready";
import { registerVoiceStateUpdateEvent } from "./events/voiceStateUpdate";
import { createLavalink } from "./music/lavalink/client";

async function bootstrap() {
  const client = createClient();

  registerReadyEvent(client);
  registerInteractionCreateEvent(client);
  registerExtraInteractionEvent(client);
  registerVoiceStateUpdateEvent(client);
  createLavalink(client);

  client.on("error", (error) => {
    logger.error("Erro no client do Discord.", error);
  });

  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled Rejection detectado.", reason);
  });

  process.on("uncaughtException", (error) => {
    logger.error("Uncaught Exception detectada.", error);
  });

  await client.login(config.discordToken);
}

bootstrap().catch((error) => {
  logger.error("Falha ao iniciar o bot.", error);
  process.exit(1);
});
