import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, successEmbed, errorEmbed, csiEmbed } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("create-match")
  .setDescription("Crea una nuova partita tra due squadre")
  .addStringOption((o) => o.setName("home").setDescription("Squadra di casa").setRequired(true))
  .addStringOption((o) => o.setName("away").setDescription("Squadra ospite").setRequired(true))
  .addUserOption((o) => o.setName("referee").setDescription("Arbitro della partita"))
  .addIntegerOption((o) => o.setName("matchday").setDescription("Giornata di campionato").setMinValue(1))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  const homeQuery = interaction.options.getString("home", true);
  const awayQuery = interaction.options.getString("away", true);
  const referee = interaction.options.getUser("referee");
  const matchday = interaction.options.getInteger("matchday") ?? 1;

  const homeTeam = db.getTeamByNameOrAbbr(homeQuery);
  const awayTeam = db.getTeamByNameOrAbbr(awayQuery);

  if (!homeTeam) return interaction.reply({ embeds: [errorEmbed("Errore", `Squadra casa "${homeQuery}" non trovata.`)], ephemeral: true });
  if (!awayTeam) return interaction.reply({ embeds: [errorEmbed("Errore", `Squadra ospite "${awayQuery}" non trovata.`)], ephemeral: true });
  if (homeTeam["id"] === awayTeam["id"]) return interaction.reply({ embeds: [errorEmbed("Errore", "Le due squadre devono essere diverse.")], ephemeral: true });

  const matchId = generateId();
  db.createMatch(matchId, homeTeam["id"] as string, awayTeam["id"] as string, referee?.id ?? null, matchday);

  const embed = csiEmbed(
    `⚽ Partita Programmata — Giornata ${matchday}`,
    "La partita è stata creata e attende di essere giocata.",
  ).addFields(
    { name: "🏠 Casa", value: homeTeam["name"] as string, inline: true },
    { name: "🆚", value: "VS", inline: true },
    { name: "✈️ Ospite", value: awayTeam["name"] as string, inline: true },
    { name: "🟡 Arbitro", value: referee ? `<@${referee.id}>` : "Non assegnato", inline: true },
    { name: "🆔 Match ID", value: matchId.slice(0, 8), inline: true },
    { name: "📋 Giornata", value: `${matchday}`, inline: true },
  );

  return interaction.reply({ embeds: [embed] });
}
