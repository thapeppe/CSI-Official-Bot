import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, formatBudget, successEmbed, errorEmbed, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("create-team")
  .setDescription("Crea una nuova squadra nella lega CSI")
  .addStringOption((o) => o.setName("name").setDescription("Nome della squadra").setRequired(true))
  .addStringOption((o) => o.setName("abbreviation").setDescription("Abbreviazione (es. JUV)").setRequired(true).setMaxLength(5))
  .addIntegerOption((o) => o.setName("budget").setDescription("Budget iniziale in euro").setMinValue(0))
  .addUserOption((o) => o.setName("manager").setDescription("Manager/Presidente della squadra"))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    return interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono creare squadre.")], ephemeral: true });
  }

  const name = interaction.options.getString("name", true);
  const abbreviation = interaction.options.getString("abbreviation", true).toUpperCase();
  const budget = interaction.options.getInteger("budget") ?? 1000000;
  const manager = interaction.options.getUser("manager");

  const existing = db.getTeamByExactNameOrAbbr(name, abbreviation);
  if (existing) {
    return interaction.reply({ embeds: [errorEmbed("Squadra Esistente", "Una squadra con questo nome o abbreviazione esiste già.")], ephemeral: true });
  }

  const id = generateId();
  db.createTeam(id, name, abbreviation, budget, manager?.id ?? null);

  if (manager) {
    let player = db.getPlayerByDiscordId(manager.id);
    if (!player) {
      db.createPlayer(generateId(), manager.id, manager.username, id, "manager");
    } else {
      db.updatePlayer(player["id"] as string, { team_id: id, role: "manager" });
    }
    db.updateTeam(id, { manager_id: manager.id });
  }

  return interaction.reply({
    embeds: [
      successEmbed("Squadra Creata", `**${name}** (${abbreviation}) è stata aggiunta alla lega CSI!`)
        .addFields(
          { name: "🆔 ID", value: id.slice(0, 8), inline: true },
          { name: "💰 Budget", value: formatBudget(budget), inline: true },
          { name: "👔 Manager", value: manager ? `<@${manager.id}>` : "Non assegnato", inline: true },
        ),
    ],
  });
}
