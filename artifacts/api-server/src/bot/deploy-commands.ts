import { REST, Routes } from "discord.js";
import { logger } from "../lib/logger.js";

import * as createTeam from "./commands/create-team.js";
import * as teamInfo from "./commands/team-info.js";
import * as signPlayer from "./commands/sign-player.js";
import * as releasePlayer from "./commands/release-player.js";
import * as transfer from "./commands/transfer.js";
import * as createMatch from "./commands/create-match.js";
import * as setResult from "./commands/set-result.js";
import * as leagueTable from "./commands/league-table.js";
import * as automodSettings from "./commands/automod-settings.js";
import * as sanction from "./commands/sanction.js";
import * as playerStats from "./commands/player-stats.js";
import * as setBudget from "./commands/set-budget.js";
import * as matchEvent from "./commands/match-event.js";

const commands = [
  createTeam.data,
  teamInfo.data,
  signPlayer.data,
  releasePlayer.data,
  transfer.data,
  createMatch.data,
  setResult.data,
  leagueTable.data,
  automodSettings.data,
  sanction.data,
  playerStats.data,
  setBudget.data,
  matchEvent.data,
].map((cmd) => cmd.toJSON());

export async function deployCommands() {
  const token = process.env["DISCORD_TOKEN"];
  const clientId = process.env["DISCORD_CLIENT_ID"];
  const guildId = process.env["DISCORD_GUILD_ID"];

  if (!token || !clientId || !guildId) {
    logger.error("Variabili d'ambiente Discord mancanti (DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID)");
    return;
  }

  const rest = new REST().setToken(token);

  try {
    logger.info({ count: commands.length }, "Registrazione slash commands...");
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
    logger.info("Slash commands registrati con successo!");
  } catch (error) {
    logger.error({ error }, "Errore nella registrazione dei comandi");
  }
}
