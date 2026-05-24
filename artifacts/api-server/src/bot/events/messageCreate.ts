import { Events, Message } from "discord.js";
import { handleAutomod } from "../utils/automod.js";

export const name = Events.MessageCreate;
export const once = false;

export async function execute(message: Message) {
  if (message.author.bot) return;
  if (!message.guild) return;
  await handleAutomod(message);
}
