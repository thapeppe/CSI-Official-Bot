import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, formatBudget, successEmbed, errorEmbed, daysFromNow, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("sign-player")
  .setDescription("Ingaggia un giocatore in una squadra")
  .addUserOption((o) => o.setName("player").setDescription("Il giocatore da ingaggiare").setRequired(true))
  .addStringOption((o) => o.setName("team").setDescription("Nome o abbreviazione squadra").setRequired(true))
  .addIntegerOption((o) => o.setName("salary").setDescription("Stipendio settimanale in euro").setMinValue(0))
  .addIntegerOption((o) => o.setName("duration").setDescription("Durata contratto in giorni (default 180)").setMinValue(1))
  .addStringOption((o) => o.setName("role").setDescription("Ruolo in squadra").addChoices(
    { name: "Portiere", value: "goalkeeper" },
    { name: "Difensore", value: "defender" },
    { name: "Centrocampista", value: "midfielder" },
    { name: "Attaccante", value: "forward" },
    { name: "Capitano", value: "captain" },
  ))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    return interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono ingaggiare giocatori.")], ephemeral: true });
  }

  const user = interaction.options.getUser("player", true);
  const teamQuery = interaction.options.getString("team", true);
  const salary = interaction.options.getInteger("salary") ?? 0;
  const duration = interaction.options.getInteger("duration") ?? 180;
  const role = interaction.options.getString("role") ?? "player";

  const team = db.getTeamByNameOrAbbr(teamQuery);
  if (!team) {
    return interaction.reply({ embeds: [errorEmbed("Squadra Non Trovata", `Nessuna squadra trovata con "${teamQuery}"`)], ephemeral: true });
  }

  const player = db.getPlayerByDiscordId(user.id);
  if (player?.["team_id"]) {
    return interaction.reply({ embeds: [errorEmbed("Giocatore Occupato", `<@${user.id}> è già in una squadra. Prima svincolalo con /release-player.`)], ephemeral: true });
  }

  const playerId = player ? (player["id"] as string) : generateId();

  if (!player) {
    db.createPlayer(playerId, user.id, user.username, team["id"] as string, role);
  } else {
    db.updatePlayer(playerId, { team_id: team["id"] as string, role });
  }

  db.createContract(generateId(), playerId, team["id"] as string, salary, daysFromNow(duration));

  if (role === "captain") {
    db.updateTeam(team["id"] as string, { captain_id: user.id });
  }

  return interaction.reply({
    embeds: [
      successEmbed("Giocatore Ingaggiato", `<@${user.id}> è stato ingaggiato da **${team["name"]}**!`)
        .addFields(
          { name: "💼 Ruolo", value: role, inline: true },
          { name: "💰 Stipendio", value: formatBudget(salary) + "/sett.", inline: true },
          { name: "📅 Durata", value: `${duration} giorni`, inline: true },
        ),
    ],
  });
}
