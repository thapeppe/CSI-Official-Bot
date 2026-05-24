import { randomUUID } from "crypto";
import { EmbedBuilder, Colors } from "discord.js";

export function generateId(): string {
  return randomUUID();
}

export function formatBudget(amount: number): string {
  return `€${amount.toLocaleString("it-IT")}`;
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function daysFromNow(days: number): number {
  return Math.floor(Date.now() / 1000) + days * 86400;
}

export function successEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(Colors.Green)
    .setTitle(`✅ ${title}`)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: "CSI: Calcio Supremo Italiano" });
}

export function errorEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(Colors.Red)
    .setTitle(`❌ ${title}`)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: "CSI: Calcio Supremo Italiano" });
}

export function infoEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(0x1a56db)
    .setTitle(`ℹ️ ${title}`)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: "CSI: Calcio Supremo Italiano" });
}

export function warningEmbed(title: string, description: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(Colors.Yellow)
    .setTitle(`⚠️ ${title}`)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: "CSI: Calcio Supremo Italiano" });
}

export function csiEmbed(title: string, description: string, color: number = 0x1a56db): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: "⚽ CSI: Calcio Supremo Italiano" })
    .setTitle(title)
    .setDescription(description)
    .setTimestamp()
    .setFooter({ text: "Sistema Gestione Lega CSI" });
}

export function isAdmin(member: { permissions: { has: (p: bigint) => boolean } }): boolean {
  return member.permissions.has(8n);
}
