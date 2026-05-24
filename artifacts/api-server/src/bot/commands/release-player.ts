import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { successEmbed, errorEmbed, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("release-player")
  .setDescription("Svincola un giocatore dalla sua squadra")
  .addUserOption((o) => o.setName("player").setDescription("Il giocatore da svincolare").setRequired(true))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    return interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono svincolare giocatori.")], ephemeral: true });
  }

  const user = interaction.options.getUser("player", true);
  const player = db.getPlayerByDiscordId(user.id);

  if (!player || !player["team_id"]) {
    return interaction.reply({ embeds: [errorEmbed("Errore", `<@${user.id}> non è in nessuna squadra.`)], ephemeral: true });
  }

  const team = db.getTeam(player["team_id"] as string);
  if (!team) {
    return interaction.reply({ embeds: [errorEmbed("Errore", "Squadra non trovata.")], ephemeral: true });
  }

  db.terminatePlayerContracts(player["id"] as string);
  db.updatePlayer(player["id"] as string, { team_id: null, role: "player" });

  if ((team["captain_id"] as string) === user.id) {
    db.updateTeam(team["id"] as string, { captain_id: null });
  }
  if ((team["manager_id"] as string) === user.id) {
    db.updateTeam(team["id"] as string, { manager_id: null });
  }

  return interaction.reply({
    embeds: [
      successEmbed("Giocatore Svincolato", `<@${user.id}> è stato svincolato da **${team["name"]}**.`)
        .addFields({ name: "📄 Contratto", value: "Terminato automaticamente", inline: true }),
    ],
  });
}
