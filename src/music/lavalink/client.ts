import type { Client } from "discord.js";
import { Connectors, type NodeOption, Shoukaku } from "shoukaku";
import { config } from "../../core/config";

let shoukakuInstance: Shoukaku | null = null;

export function createLavalink(client: Client) {
  const nodes: NodeOption[] = [
    {
      name: "local",
      url: `${config.lavalink.host}:${config.lavalink.port}`,
      auth: config.lavalink.password,
      secure: config.lavalink.secure,
    },
  ];

  const connector = new Connectors.DiscordJS(client);

  shoukakuInstance = new Shoukaku(connector, nodes, {
    moveOnDisconnect: false,
    resume: false,
    reconnectTries: 3,
    reconnectInterval: 5_000,
    restTimeout: 10_000,
  });

  shoukakuInstance.on("ready", (name) => {
    console.log(`[LAVALINK] Node conectado: ${name}`);
  });

  shoukakuInstance.on("error", (name, error) => {
    console.error(`[LAVALINK] Erro no node ${name}:`, error);
  });

  shoukakuInstance.on("close", (name, code, reason) => {
    console.log(`[LAVALINK] Node ${name} fechou. Code=${code} Reason=${reason}`);
  });

  shoukakuInstance.on("disconnect", (name, count) => {
    console.log(`[LAVALINK] Node ${name} desconectado. Tentativa ${count}`);
  });

  return shoukakuInstance;
}

export function getLavalink() {
  if (!shoukakuInstance) {
    throw new Error("Lavalink ainda nao foi inicializado.");
  }

  return shoukakuInstance;
}
