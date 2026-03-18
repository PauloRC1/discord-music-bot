import type { Client } from "discord.js";
import { Events } from "discord.js";
import { logger } from "../core/logger";

export function registerReadyEvent(client: Client) {
  client.once(Events.ClientReady, (readyClient) => {
    logger.info(`Bot online como ${readyClient.user.tag}`);
  });
}