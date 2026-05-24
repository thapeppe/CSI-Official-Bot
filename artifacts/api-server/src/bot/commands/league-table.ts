import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import db from "../database/db.js";
import { csiEmbed } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("league-table")
  .setDescription("Visualizza la classifica della lega CSI");

export async function execute(interaction: ChatInputCommandInteraction) {
  const teams = db.getAllTeams();

  if (teams.length === 0) {
    return interaction.reply({ embeds: [csiEmbed("Classifica CSI", "Nessuna squadra registrata ancora.")], ephemeral: true });
  }

  const medals = ["🥇", "🥈", "🥉"];
  const rows = teams.map((t, i) => {
    const points = (t["wins"] as number) * 3 + (t["draws"] as number);
    const gd = (t["goals_for"] as number) - (t["goals_against"] as number);
    const pos = medals[i] || `${i + 1}.`;
    const gdStr = gd > 0 ? `+${gd}` : `${gd}`;
    return `${pos} **${t["name"]}** — ${points}pt | V:${t["wins"]} P:${t["draws"]} S:${t["losses"]} | GF:${t["goals_for"]} GS:${t["goals_against"]} GD:${gdStr}`;
  }).join("\n");

  const embed = csiEmbed("🏆 Classifica CSI: Calcio Supremo Italiano", rows)
    .addFields(
      { name: "📊 Legenda", value: "V=Vittorie | P=Pareggi | S=Sconfitte | GF=Gol Fatti | GS=Gol Subiti | GD=Differenza Reti", inline: false },
      { name: "🔢 Squadre", value: `${teams.length} squadre in lega`, inline: true },
    );

  return interaction.reply({ embeds: [embed] });
}
