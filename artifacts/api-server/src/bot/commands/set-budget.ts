import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { successEmbed, errorEmbed, formatBudget, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("set-budget")
  .setDescription("Modifica il budget di una squadra (solo admin)")
  .addStringOption((o) => o.setName("team").setDescription("Nome o abbreviazione squadra").setRequired(true))
  .addIntegerOption((o) => o.setName("amount").setDescription("Nuovo budget in euro").setRequired(true).setMinValue(0))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    return interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono modificare il budget.")], ephemeral: true });
  }

  const teamQuery = interaction.options.getString("team", true);
  const amount = interaction.options.getInteger("amount", true);

  const team = db.getTeamByNameOrAbbr(teamQuery);
  if (!team) {
    return interaction.reply({ embeds: [errorEmbed("Squadra Non Trovata", `Nessuna squadra trovata con "${teamQuery}"`)], ephemeral: true });
  }

  const oldBudget = team["budget"] as number;
  db.updateTeam(team["id"] as string, { budget: amount });

  return interaction.reply({
    embeds: [
      successEmbed("Budget Aggiornato", `Il budget di **${team["name"]}** è stato aggiornato.`)
        .addFields(
          { name: "💰 Vecchio Budget", value: formatBudget(oldBudget), inline: true },
          { name: "💎 Nuovo Budget", value: formatBudget(amount), inline: true },
          { name: "📊 Variazione", value: formatBudget(amount - oldBudget), inline: true },
        ),
    ],
  });
}
