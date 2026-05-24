import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import db from "../database/db.js";
import { errorEmbed, formatBudget, formatDate, csiEmbed } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("team-info")
  .setDescription("Visualizza informazioni su una squadra")
  .addStringOption((o) => o.setName("team").setDescription("Nome o abbreviazione squadra").setRequired(true));

export async function execute(interaction: ChatInputCommandInteraction) {
  const teamQuery = interaction.options.getString("team", true);
  const team = db.getTeamByNameOrAbbr(teamQuery);

  if (!team) {
    return interaction.reply({ embeds: [errorEmbed("Squadra Non Trovata", `Nessuna squadra trovata con "${teamQuery}"`)], ephemeral: true });
  }

  const players = db.getPlayersByTeam(team["id"] as string);
  const activeContracts = db.getActiveContractsByTeam(team["id"] as string);

  const points = (team["wins"] as number) * 3 + (team["draws"] as number);
  const gd = (team["goals_for"] as number) - (team["goals_against"] as number);

  const embed = csiEmbed(`⚽ ${team["name"]} (${team["abbreviation"]})`, "Informazioni sulla squadra nella lega CSI")
    .addFields(
      { name: "📊 Classifica", value: `**P:** ${points} | **V:** ${team["wins"]} | **P:** ${team["draws"]} | **S:** ${team["losses"]}`, inline: false },
      { name: "⚽ Gol", value: `${team["goals_for"]} fatti / ${team["goals_against"]} subiti | **GD:** ${gd > 0 ? "+" : ""}${gd}`, inline: false },
      { name: "💰 Budget", value: formatBudget(team["budget"] as number), inline: true },
      { name: "👥 Rosa", value: `${players.length} giocatori`, inline: true },
      { name: "📄 Contratti", value: `${activeContracts.length} attivi`, inline: true },
      { name: "👔 Manager", value: team["manager_id"] ? `<@${team["manager_id"]}>` : "Nessuno", inline: true },
      { name: "⭐ Capitano", value: team["captain_id"] ? `<@${team["captain_id"]}>` : "Nessuno", inline: true },
      { name: "📅 Fondata", value: formatDate(team["created_at"] as number), inline: true },
    );

  if (players.length > 0) {
    const rosterList = players.slice(0, 10).map((p) => `• <@${p["discord_id"]}> — ${p["role"]}`).join("\n");
    embed.addFields({ name: `👕 Rosa (${players.length})`, value: rosterList, inline: false });
  }

  return interaction.reply({ embeds: [embed] });
}
