import { Message, PermissionsBitField, TextChannel } from "discord.js";
import db from "../database/db.js";
import { generateId } from "./helpers.js";

const spamMap = new Map<string, { count: number; firstMessage: number }>();

async function sendModLog(message: Message, action: string, reason: string) {
  const config = db.getAutomodConfig(message.guild!.id);
  const logChannelId = config["log_channel_id"] as string | null;
  if (!logChannelId) return;

  const channel = message.guild!.channels.cache.get(logChannelId) as TextChannel | undefined;
  if (!channel) return;

  const { EmbedBuilder, Colors } = await import("discord.js");
  const embed = new EmbedBuilder()
    .setColor(Colors.Orange)
    .setTitle("🛡️ Azione Automod")
    .addFields(
      { name: "Utente", value: `<@${message.author.id}> (${message.author.tag})`, inline: true },
      { name: "Canale", value: `<#${message.channel.id}>`, inline: true },
      { name: "Azione", value: action, inline: true },
      { name: "Motivo", value: reason, inline: false },
      { name: "Messaggio", value: message.content.slice(0, 500) || "(vuoto)", inline: false },
    )
    .setTimestamp();

  await channel.send({ embeds: [embed] });
}

export async function handleAutomod(message: Message): Promise<boolean> {
  if (!message.guild) return false;
  if (message.member?.permissions.has(PermissionsBitField.Flags.ManageMessages)) return false;

  const config = db.getAutomodConfig(message.guild.id);
  const guildId = message.guild.id;
  const userId = message.author.id;

  const URL_REGEX = /(https?:\/\/|www\.)[^\s]+/gi;
  const whitelistLinks: string[] = (config["whitelist_links"] as string[]) || [];
  const bannedWords: string[] = (config["banned_words"] as string[]) || [];
  const spamThreshold = (config["spam_threshold"] as number) || 5;
  const spamInterval = (config["spam_interval"] as number) || 5000;
  const maxCapsPercent = (config["max_caps_percent"] as number) || 70;

  const sendToChannel = async (content: string) => {
    if ("send" in message.channel) {
      await (message.channel as { send: (c: string) => Promise<unknown> }).send(content);
    }
  };

  if (config["anti_link"] && URL_REGEX.test(message.content)) {
    const isWhitelisted = whitelistLinks.some((w) => message.content.includes(w));
    if (!isWhitelisted) {
      await message.delete().catch(() => {});
      await sendToChannel(`<@${userId}>, i link non sono permessi in questo canale!`);
      await sendModLog(message, "Eliminazione Link", "Link non nella whitelist");
      db.createModLog(generateId(), guildId, userId, "DELETE_LINK", "Link non autorizzato");
      return true;
    }
  }

  if (config["anti_swear"] && bannedWords.length > 0) {
    const lowerContent = message.content.toLowerCase();
    const foundWord = bannedWords.find((w) => lowerContent.includes(w.toLowerCase()));
    if (foundWord) {
      await message.delete().catch(() => {});
      await sendToChannel(`<@${userId}>, il linguaggio offensivo non è permesso!`);
      await sendModLog(message, "Eliminazione Parolaccia", `Parola vietata: ${foundWord}`);
      db.createModLog(generateId(), guildId, userId, "DELETE_SWEAR", `Parola vietata: ${foundWord}`);
      return true;
    }
  }

  if (config["anti_caps"] && message.content.length > 10) {
    const upperCount = (message.content.match(/[A-Z]/g) || []).length;
    const letterCount = (message.content.match(/[a-zA-Z]/g) || []).length;
    if (letterCount > 0 && (upperCount / letterCount) * 100 > maxCapsPercent) {
      await message.delete().catch(() => {});
      await sendToChannel(`<@${userId}>, evita l'uso eccessivo di maiuscole!`);
      await sendModLog(message, "Anti-Caps", "Troppi caratteri maiuscoli");
      db.createModLog(generateId(), guildId, userId, "CAPS_LOCK", "Uso eccessivo maiuscole");
      return true;
    }
  }

  if (config["anti_spam"]) {
    const key = `${guildId}:${userId}`;
    const now = Date.now();
    const userData = spamMap.get(key);

    if (!userData || now - userData.firstMessage > spamInterval) {
      spamMap.set(key, { count: 1, firstMessage: now });
    } else {
      userData.count++;
      if (userData.count >= spamThreshold) {
        spamMap.delete(key);
        try {
          await message.member?.timeout(60000, "Spam rilevato dall'automod");
          await sendToChannel(`<@${userId}>, sei stato messo in timeout per 1 minuto per spam!`);
          await sendModLog(message, "Timeout (60s)", "Spam rilevato");
          db.createModLog(generateId(), guildId, userId, "TIMEOUT_SPAM", "Spam messaggi");
        } catch {
          // no perms
        }
        return true;
      }
    }
  }

  return false;
}
