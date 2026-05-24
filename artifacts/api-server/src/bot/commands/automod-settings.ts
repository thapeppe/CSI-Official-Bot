import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits, ChannelType } from "discord.js";
import db from "../database/db.js";
import { successEmbed, errorEmbed, infoEmbed, isAdmin } from "../utils/helpers.js";

export const data = new SlashCommandBuilder()
  .setName("automod-settings")
  .setDescription("Configura le impostazioni dell'automod")
  .addSubcommand((sub) => sub.setName("view").setDescription("Visualizza le impostazioni attuali"))
  .addSubcommand((sub) =>
    sub.setName("toggle")
      .setDescription("Attiva/disattiva una funzione automod")
      .addStringOption((o) =>
        o.setName("feature").setDescription("Funzione da modificare").setRequired(true)
          .addChoices(
            { name: "Anti Spam", value: "anti_spam" },
            { name: "Anti Link", value: "anti_link" },
            { name: "Anti Caps", value: "anti_caps" },
            { name: "Anti Parolacce", value: "anti_swear" },
          )
      )
      .addBooleanOption((o) => o.setName("enabled").setDescription("Attivo o disattivo").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub.setName("log-channel")
      .setDescription("Imposta il canale per i log di moderazione")
      .addChannelOption((o) => o.setName("channel").setDescription("Il canale di log").setRequired(true).addChannelTypes(ChannelType.GuildText))
  )
  .addSubcommand((sub) =>
    sub.setName("add-banned-word")
      .setDescription("Aggiungi una parola vietata")
      .addStringOption((o) => o.setName("word").setDescription("Parola da vietare").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub.setName("add-whitelist-link")
      .setDescription("Aggiungi un link alla whitelist")
      .addStringOption((o) => o.setName("domain").setDescription("Dominio da permettere (es. youtube.com)").setRequired(true))
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!isAdmin(interaction.member as { permissions: { has: (p: bigint) => boolean } })) {
    await interaction.reply({ embeds: [errorEmbed("Permesso Negato", "Solo gli admin possono modificare l'automod.")], ephemeral: true });
    return;
  }

  const guildId = interaction.guildId!;
  const config = db.getAutomodConfig(guildId);
  const sub = interaction.options.getSubcommand();

  if (sub === "view") {
    const banned = (config["banned_words"] as string[]) || [];
    const whitelist = (config["whitelist_links"] as string[]) || [];
    const embed = infoEmbed("Impostazioni Automod", "Configurazione attuale del sistema automod")
      .addFields(
        { name: "🚫 Anti Spam", value: config["anti_spam"] ? "✅ Attivo" : "❌ Disattivo", inline: true },
        { name: "🔗 Anti Link", value: config["anti_link"] ? "✅ Attivo" : "❌ Disattivo", inline: true },
        { name: "🔠 Anti Caps", value: config["anti_caps"] ? "✅ Attivo" : "❌ Disattivo", inline: true },
        { name: "🤬 Anti Parolacce", value: config["anti_swear"] ? "✅ Attivo" : "❌ Disattivo", inline: true },
        { name: "📋 Log Canale", value: config["log_channel_id"] ? `<#${config["log_channel_id"]}>` : "Non impostato", inline: true },
        { name: "🚫 Parole Vietate", value: banned.length > 0 ? banned.join(", ") : "Nessuna", inline: false },
        { name: "✅ Link Whitelist", value: whitelist.length > 0 ? whitelist.join(", ") : "Nessuno", inline: false },
      );
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  if (sub === "toggle") {
    const feature = interaction.options.getString("feature", true);
    const enabled = interaction.options.getBoolean("enabled", true) ? 1 : 0;
    db.updateAutomodConfig(guildId, { [feature]: enabled });
    await interaction.reply({ embeds: [successEmbed("Automod Aggiornato", `**${feature}** è ora ${enabled ? "attivo ✅" : "disattivo ❌"}`)], ephemeral: true });
    return;
  }

  if (sub === "log-channel") {
    const channel = interaction.options.getChannel("channel", true);
    db.updateAutomodConfig(guildId, { log_channel_id: channel.id });
    await interaction.reply({ embeds: [successEmbed("Log Canale Impostato", `I log di moderazione verranno inviati in <#${channel.id}>`)], ephemeral: true });
    return;
  }

  if (sub === "add-banned-word") {
    const word = interaction.options.getString("word", true).toLowerCase();
    const banned = [...((config["banned_words"] as string[]) || [])];
    if (!banned.includes(word)) banned.push(word);
    db.updateAutomodConfig(guildId, { banned_words: banned });
    await interaction.reply({ embeds: [successEmbed("Parola Aggiunta", `"**${word}**" è stata aggiunta alle parole vietate.`)], ephemeral: true });
    return;
  }

  if (sub === "add-whitelist-link") {
    const domain = interaction.options.getString("domain", true).toLowerCase();
    const whitelist = [...((config["whitelist_links"] as string[]) || [])];
    if (!whitelist.includes(domain)) whitelist.push(domain);
    db.updateAutomodConfig(guildId, { whitelist_links: whitelist });
    await interaction.reply({ embeds: [successEmbed("Link Aggiunto", `"**${domain}**" è stato aggiunto alla whitelist dei link.`)], ephemeral: true });
    return;
  }
}
