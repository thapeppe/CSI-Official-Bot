import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { errorEmbed, csiEmbed } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("set-result")
  .setDescription("Registra il risultato di una partita")
  .addStringOption((o) => o.setName("match-id").setDescription("ID della partita (primi 8 caratteri)").setRequired(true))
  .addIntegerOption((o) => o.setName("home-score").setDescription("Gol squadra casa").setRequired(true).setMinValue(0))
  .addIntegerOption((o) => o.setName("away-score").setDescription("Gol squadra ospite").setRequired(true).setMinValue(0))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  const matchIdPartial = interaction.options.getString("match-id", true);
  const homeScore = interaction.options.getInteger("home-score", true);
  const awayScore = interaction.options.getInteger("away-score", true);

  const match = db.getMatch(matchIdPartial);
  if (!match) return interaction.reply({ embeds: [errorEmbed("Partita Non Trovata", `Nessuna partita con ID "${matchIdPartial}"`)], ephemeral: true });
  if (match["status"] === "completed") return interaction.reply({ embeds: [errorEmbed("Errore", "Questa partita ha già un risultato registrato.")], ephemeral: true });

  const homeTeam = db.getTeam(match["home_team_id"] as string);
  const awayTeam = db.getTeam(match["away_team_id"] as string);
  if (!homeTeam || !awayTeam) return interaction.reply({ embeds: [errorEmbed("Errore", "Squadre non trovate.")], ephemeral: true });

  db.updateMatch(match["id"] as string, { home_score: homeScore, away_score: awayScore, status: "completed", played_at: Math.floor(Date.now() / 1000) });

  let homeWins = 0, homeDraws = 0, homeLosses = 0;
  let awayWins = 0, awayDraws = 0, awayLosses = 0;
  let homePoints = 0, awayPoints = 0;

  if (homeScore > awayScore) {
    homeWins = 1; homePoints = 3; awayLosses = 1;
  } else if (homeScore === awayScore) {
    homeDraws = 1; homePoints = 1; awayDraws = 1; awayPoints = 1;
  } else {
    awayWins = 1; awayPoints = 3; homeLosses = 1;
  }

  db.updateTeam(homeTeam["id"] as string, {
    wins: (homeTeam["wins"] as number) + homeWins,
    draws: (homeTeam["draws"] as number) + homeDraws,
    losses: (homeTeam["losses"] as number) + homeLosses,
    goals_for: (homeTeam["goals_for"] as number) + homeScore,
    goals_against: (homeTeam["goals_against"] as number) + awayScore,
    points: (homeTeam["points"] as number) + homePoints,
  });

  db.updateTeam(awayTeam["id"] as string, {
    wins: (awayTeam["wins"] as number) + awayWins,
    draws: (awayTeam["draws"] as number) + awayDraws,
    losses: (awayTeam["losses"] as number) + awayLosses,
    goals_for: (awayTeam["goals_for"] as number) + awayScore,
    goals_against: (awayTeam["goals_against"] as number) + homeScore,
    points: (awayTeam["points"] as number) + awayPoints,
  });

  const resultText = homeScore > awayScore
    ? `🏆 Vince **${homeTeam["name"]}**`
    : homeScore === awayScore ? "🤝 **Pareggio**"
    : `🏆 Vince **${awayTeam["name"]}**`;

  const embed = csiEmbed("📊 Risultato Registrato", resultText)
    .addFields(
      { name: homeTeam["name"] as string, value: `${homeScore}`, inline: true },
      { name: "—", value: "–", inline: true },
      { name: awayTeam["name"] as string, value: `${awayScore}`, inline: true },
      { name: "🏠 Punti Casa", value: `+${homePoints}`, inline: true },
      { name: "✈️ Punti Ospite", value: `+${awayPoints}`, inline: true },
    );

  return interaction.reply({ embeds: [embed] });
}
