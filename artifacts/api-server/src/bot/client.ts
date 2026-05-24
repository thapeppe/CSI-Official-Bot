import { Client, GatewayIntentBits, Collection } from "discord.js";
import { logger } from "../lib/logger.js";
import { deployCommands } from "./deploy-commands.js";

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

import * as readyEvent from "./events/ready.js";
import * as messageCreateEvent from "./events/messageCreate.js";
import * as interactionCreateEvent from "./events/interactionCreate.js";

const commandModules = [
  createTeam, teamInfo, signPlayer, releasePlayer, transfer,
  createMatch, setResult, leagueTable, automodSettings, sanction,
  playerStats, setBudget, matchEvent,
];

type CommandModule = {
  data: { name: string };
  execute: (interaction: unknown) => Promise<void>;
};

export async function startBot() {
  const token = process.env["DISCORD_TOKEN"];
  if (!token) {
    logger.warn("DISCORD_TOKEN non trovato — bot Discord non avviato");
    return;
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildModeration,
    ],
  });

  const commands = new Collection<string, CommandModule>();
  for (const mod of commandModules as CommandModule[]) {
    commands.set(mod.data.name, mod);
  }

  client.once(readyEvent.name, async (c: import("discord.js").Client) => {
    await readyEvent.execute(c);
    // Deploy commands using the real application ID from the logged-in client
    const appId = c.application?.id;
    if (appId) {
      await deployCommands(appId);
    }
  });

  client.on(messageCreateEvent.name, (...args) =>
    messageCreateEvent.execute(...args as [import("discord.js").Message])
  );

  client.on(interactionCreateEvent.name, (...args) =>
    interactionCreateEvent.execute(
      args[0] as import("discord.js").Interaction,
      commands as unknown as Map<string, { execute: (i: import("discord.js").Interaction) => Promise<void> }>
    )
  );

  await client.login(token);

  logger.info("CSI Bot avviato con successo");
}
