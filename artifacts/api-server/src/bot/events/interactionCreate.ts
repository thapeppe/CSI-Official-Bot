import { Events, Interaction } from "discord.js";
import { logger } from "../../lib/logger.js";

export const name = Events.InteractionCreate;
export const once = false;

export async function execute(interaction: Interaction, commands: Map<string, { execute: (i: Interaction) => Promise<void> }>) {
  if (!interaction.isChatInputCommand()) return;

  const command = commands.get(interaction.commandName);
  if (!command) {
    logger.warn({ command: interaction.commandName }, "Comando non trovato");
    return;
  }

  try {
    await command.execute(interaction);
  } catch (error) {
    logger.error({ error, command: interaction.commandName }, "Errore eseguendo comando");
    const errorMsg = { content: "❌ Si è verificato un errore durante l'esecuzione del comando.", ephemeral: true };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errorMsg).catch(() => {});
    } else {
      await interaction.reply(errorMsg).catch(() => {});
    }
  }
}
