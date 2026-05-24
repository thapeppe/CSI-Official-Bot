import { Events, Client } from "discord.js";
import { logger } from "../../lib/logger.js";

export const name = Events.ClientReady;
export const once = true;

export async function execute(client: Client) {
  logger.info({ tag: client.user?.tag }, "✅ CSI Bot online e pronto!");
}
