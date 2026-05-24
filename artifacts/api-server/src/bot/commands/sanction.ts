import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, successEmbed, errorEmbed, warningEmbed, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("sanction")
  .setDescription("Gestisci sanzioni per i giocatori (cartellini, sospensioni)")
  .addSubcommand((sub) =>
    sub.setName("issue")
      .setDescription("Emetti una sanzione")
      .addUserOption((o) => o.setName("player").setDescription("Il giocatore sanzionato").setRequired(true))
      .addStringOption((o) =>
        o.setName("type").setDescription("Tipo di sanzione").setRequired(true)
          .addChoices(
            { name: "Cartellino Giallo", value: "yellow_card" },
            { name: "Cartellino Rosso", value: "red_card" },
            { name: "Sospensione", value: "suspension" },
            { name: "Ammonizione", value: "warning" },
            { name: "Multa", value: "fine" },
          )
      )
      .addStringOption((o) => o.setName("reason").setDescription("Motivazione della sanzione").setRequired(true))
      .addIntegerOption((o) => o.setName("duration").setDescription("Durata in giorni (per sospensioni)").setMinValue(1))
      .addStringOption((o) => o.setName("match-id").setDescription("ID partita associata (opzionale)"))
  )
  .addSubcommand((sub) =>
    sub.setName("list")
      .setDescription("Visualizza le sanzioni di un giocatore")
      .addUserOption((o) => o.setName("player").setDescription("Il giocatore").setRequired(true))
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    await interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono gestire le sanzioni.")], ephemeral: true });
    return;
  }

  const sub = interaction.options.getSubcommand();

  if (sub === "issue") {
    const user = interaction.options.getUser("player", true);
    const type = interaction.options.getString("type", true);
    const reason = interaction.options.getString("reason", true);
    const duration = interaction.options.getInteger("duration") ?? 0;
    const matchIdPartial = interaction.options.getString("match-id");

    const player = db.getPlayerByDiscordId(user.id);
    if (!player) {
      await interaction.reply({ embeds: [errorEmbed("Giocatore Non Trovato", `<@${user.id}> non è registrato nel sistema.`)], ephemeral: true });
      return;
    }

    let matchId: string | null = null;
    if (matchIdPartial) {
      const match = db.getMatch(matchIdPartial);
      matchId = match ? (match["id"] as string) : null;
    }

    db.createSanction(generateId(), player["id"] as string, matchId, type, reason, duration, interaction.user.id);

    if (type === "yellow_card") db.updatePlayer(player["id"] as string, { yellow_cards: (player["yellow_cards"] as number) + 1 });
    if (type === "red_card") db.updatePlayer(player["id"] as string, { red_cards: (player["red_cards"] as number) + 1 });

    const typeEmoji: Record<string, string> = {
      yellow_card: "🟡", red_card: "🔴", suspension: "⛔", warning: "⚠️", fine: "💸",
    };

    const embed = warningEmbed(
      `${typeEmoji[type] || "⚠️"} Sanzione Emessa`,
      `<@${user.id}> ha ricevuto una **${type.replace("_", " ").toUpperCase()}**`
    ).addFields(
      { name: "📝 Motivo", value: reason, inline: false },
      { name: "⏱️ Durata", value: duration > 0 ? `${duration} giorni` : "N/A", inline: true },
      { name: "👮 Emessa da", value: `<@${interaction.user.id}>`, inline: true },
    );

    await interaction.reply({ embeds: [embed] });
    return;
  }

  if (sub === "list") {
    const user = interaction.options.getUser("player", true);
    const player = db.getPlayerByDiscordId(user.id);
    if (!player) {
      await interaction.reply({ embeds: [errorEmbed("Giocatore Non Trovato", `<@${user.id}> non è nel sistema.`)], ephemeral: true });
      return;
    }

    const sanctions = db.getSanctionsByPlayer(player["id"] as string).slice(0, 10);
    if (sanctions.length === 0) {
      await interaction.reply({ embeds: [successEmbed("Nessuna Sanzione", `<@${user.id}> non ha sanzioni registrate.`)] });
      return;
    }

    const sanctionList = sanctions.map((s) => {
      const date = new Date((s["created_at"] as number) * 1000).toLocaleDateString("it-IT");
      return `• **${s["type"]}** — ${s["reason"]} (${date})`;
    }).join("\n");

    const embed = warningEmbed(`Sanzioni di <@${user.id}>`, sanctionList)
      .addFields(
        { name: "🟡 Gialli", value: `${player["yellow_cards"]}`, inline: true },
        { name: "🔴 Rossi", value: `${player["red_cards"]}`, inline: true },
      );

    await interaction.reply({ embeds: [embed] });
    return;
  }
}
