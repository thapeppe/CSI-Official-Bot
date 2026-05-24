import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import db from "../database/db.js";
import { errorEmbed, csiEmbed, formatDate } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("player-stats")
  .setDescription("Visualizza le statistiche di un giocatore")
  .addUserOption((o) => o.setName("player").setDescription("Il giocatore (lascia vuoto per te stesso)"));

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = interaction.options.getUser("player") ?? interaction.user;
  const player = db.getPlayerByDiscordId(user.id);

  if (!player) {
    return interaction.reply({ embeds: [errorEmbed("Non Trovato", `<@${user.id}> non è registrato nella lega CSI.`)], ephemeral: true });
  }

  const team = player["team_id"] ? db.getTeam(player["team_id"] as string) : null;
  const activeSanctions = db.getActiveSanctionsByPlayer(player["id"] as string);

  const embed = csiEmbed(`👤 ${user.username}`, "Statistiche nella lega CSI")
    .setThumbnail(user.displayAvatarURL())
    .addFields(
      { name: "⚽ Squadra", value: team ? (team["name"] as string) : "Svincolato", inline: true },
      { name: "💼 Ruolo", value: player["role"] as string, inline: true },
      { name: "⭐ Rating", value: `${player["rating"]}/100`, inline: true },
      { name: "⚽ Gol", value: `${player["goals"]}`, inline: true },
      { name: "🎯 Assist", value: `${player["assists"]}`, inline: true },
      { name: "🟡 Gialli", value: `${player["yellow_cards"]}`, inline: true },
      { name: "🔴 Rossi", value: `${player["red_cards"]}`, inline: true },
      { name: "📅 Nella Lega dal", value: formatDate(player["joined_at"] as number), inline: true },
    );

  if (activeSanctions.length > 0) {
    const s = activeSanctions[0];
    embed.addFields({ name: "⛔ Sanzione Attiva", value: `${s["type"]} — ${s["reason"]}`, inline: false });
  }

  return interaction.reply({ embeds: [embed] });
}
