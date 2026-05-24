import { SlashCommandBuilder, ChatInputCommandInteraction, ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, formatBudget, warningEmbed, successEmbed, errorEmbed, daysFromNow } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("transfer")
  .setDescription("Avvia un trasferimento di un giocatore tra squadre")
  .addUserOption((o) => o.setName("player").setDescription("Il giocatore da trasferire").setRequired(true))
  .addStringOption((o) => o.setName("to-team").setDescription("Squadra di destinazione").setRequired(true))
  .addIntegerOption((o) => o.setName("fee").setDescription("Costo del trasferimento in euro").setMinValue(0))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  const user = interaction.options.getUser("player", true);
  const toTeamQuery = interaction.options.getString("to-team", true);
  const fee = interaction.options.getInteger("fee") ?? 0;

  const player = db.getPlayerByDiscordId(user.id);
  if (!player) {
    await interaction.reply({ embeds: [errorEmbed("Giocatore Non Trovato", `<@${user.id}> non è registrato nel sistema.`)], ephemeral: true });
    return;
  }

  const toTeam = db.getTeamByNameOrAbbr(toTeamQuery);
  if (!toTeam) {
    await interaction.reply({ embeds: [errorEmbed("Squadra Non Trovata", `Nessuna squadra trovata con "${toTeamQuery}"`)], ephemeral: true });
    return;
  }

  if (player["team_id"] === toTeam["id"]) {
    await interaction.reply({ embeds: [errorEmbed("Errore", "Il giocatore è già in questa squadra.")], ephemeral: true });
    return;
  }

  const fromTeam = player["team_id"] ? db.getTeam(player["team_id"] as string) : null;

  if ((toTeam["budget"] as number) < fee) {
    await interaction.reply({ embeds: [errorEmbed("Budget Insufficiente", `**${toTeam["name"]}** non ha abbastanza budget (${formatBudget(toTeam["budget"] as number)}) per questa operazione.`)], ephemeral: true });
    return;
  }

  const transferId = generateId();
  const transferPreview = warningEmbed(
    "Conferma Trasferimento",
    `Stai per trasferire <@${user.id}> a **${toTeam["name"]}**.\n\nPrezzo: **${formatBudget(fee)}**\n\nConfermi?`
  ).addFields(
    { name: "Da", value: fromTeam ? (fromTeam["name"] as string) : "Svincolato", inline: true },
    { name: "A", value: toTeam["name"] as string, inline: true },
    { name: "Costo", value: formatBudget(fee), inline: true },
  );

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("confirm_transfer").setLabel("✅ Conferma").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("cancel_transfer").setLabel("❌ Annulla").setStyle(ButtonStyle.Danger),
  );

  const reply = await interaction.reply({ embeds: [transferPreview], components: [row], fetchReply: true });
  const collector = reply.createMessageComponentCollector({ componentType: ComponentType.Button, time: 30000 });

  collector.on("collect", async (btn) => {
    if (btn.user.id !== interaction.user.id) {
      await btn.reply({ content: "Solo chi ha avviato il trasferimento può confermarlo.", ephemeral: true });
      return;
    }

    if (btn.customId === "confirm_transfer") {
      db.createTransfer(transferId, player["id"] as string, player["team_id"] as string | null, toTeam["id"] as string, fee, interaction.user.id, btn.user.id);
      db.updatePlayer(player["id"] as string, { team_id: toTeam["id"] as string });
      db.terminatePlayerContracts(player["id"] as string);
      db.createContract(generateId(), player["id"] as string, toTeam["id"] as string, 0, daysFromNow(180));

      if (fee > 0) {
        db.updateTeam(toTeam["id"] as string, { budget: (toTeam["budget"] as number) - fee });
        if (fromTeam) {
          db.updateTeam(fromTeam["id"] as string, { budget: (fromTeam["budget"] as number) + fee });
        }
      }

      await btn.update({ embeds: [successEmbed("Trasferimento Completato", `<@${user.id}> è ora un giocatore di **${toTeam["name"]}**! 🎉`)], components: [] });
    } else {
      await btn.update({ embeds: [errorEmbed("Trasferimento Annullato", "Il trasferimento è stato annullato.")], components: [] });
    }
    collector.stop();
  });

  collector.on("end", (_, reason) => {
    if (reason === "time") {
      interaction.editReply({ embeds: [errorEmbed("Scaduto", "Il trasferimento è scaduto.")], components: [] }).catch(() => {});
    }
  });
}
