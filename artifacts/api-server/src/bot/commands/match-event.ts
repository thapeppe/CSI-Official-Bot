import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import db from "../database/db.js";
import { generateId, errorEmbed, csiEmbed } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("match-event")
  .setDescription("Registra un evento in una partita (gol, assist, cartellino)")
  .addStringOption((o) => o.setName("match-id").setDescription("ID della partita").setRequired(true))
  .addStringOption((o) =>
    o.setName("type").setDescription("Tipo di evento").setRequired(true)
      .addChoices(
        { name: "⚽ Gol", value: "goal" },
        { name: "🎯 Assist", value: "assist" },
        { name: "🟡 Cartellino Giallo", value: "yellow_card" },
        { name: "🔴 Cartellino Rosso", value: "red_card" },
        { name: "🔄 Sostituzione", value: "substitution" },
      )
  )
  .addUserOption((o) => o.setName("player").setDescription("Il giocatore coinvolto").setRequired(true))
  .addIntegerOption((o) => o.setName("minute").setDescription("Minuto del match (es. 45)").setMinValue(1).setMaxValue(120))
  .addStringOption((o) => o.setName("description").setDescription("Note aggiuntive"))
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction) {
  const matchIdPartial = interaction.options.getString("match-id", true);
  const type = interaction.options.getString("type", true);
  const user = interaction.options.getUser("player", true);
  const minute = interaction.options.getInteger("minute");
  const description = interaction.options.getString("description");

  const match = db.getMatch(matchIdPartial);
  if (!match) return interaction.reply({ embeds: [errorEmbed("Partita Non Trovata", `Nessuna partita con ID "${matchIdPartial}"`)], ephemeral: true });

  const player = db.getPlayerByDiscordId(user.id);
  if (!player) return interaction.reply({ embeds: [errorEmbed("Giocatore Non Trovato", `<@${user.id}> non è nel sistema.`)], ephemeral: true });

  db.createMatchEvent(generateId(), match["id"] as string, player["id"] as string, type, minute ?? null, description ?? null);

  if (type === "goal") db.updatePlayer(player["id"] as string, { goals: (player["goals"] as number) + 1 });
  if (type === "assist") db.updatePlayer(player["id"] as string, { assists: (player["assists"] as number) + 1 });
  if (type === "yellow_card") db.updatePlayer(player["id"] as string, { yellow_cards: (player["yellow_cards"] as number) + 1 });
  if (type === "red_card") db.updatePlayer(player["id"] as string, { red_cards: (player["red_cards"] as number) + 1 });

  const typeEmoji: Record<string, string> = {
    goal: "⚽", assist: "🎯", yellow_card: "🟡", red_card: "🔴", substitution: "🔄",
  };

  const embed = csiEmbed(
    `${typeEmoji[type] || "📋"} Evento Registrato`,
    `Minuto ${minute ?? "?"} — <@${user.id}>`
  ).addFields(
    { name: "Tipo", value: type.replace("_", " ").toUpperCase(), inline: true },
    { name: "Partita", value: `ID: ${(match["id"] as string).slice(0, 8)}`, inline: true },
    ...(description ? [{ name: "Note", value: description, inline: false }] : []),
  );

  return interaction.reply({ embeds: [embed] });
}
