import { PermissionFlagsBits, type PermissionsBitField } from "discord.js";

export function canManageSpin(permissions: Readonly<PermissionsBitField> | null): boolean {
  return (
    permissions?.has(PermissionFlagsBits.Administrator) === true ||
    permissions?.has(PermissionFlagsBits.ManageGuild) === true
  );
}

export function isAllowedLocation(
  guildId: string | null,
  channelId: string,
  expectedGuildId: string,
  expectedChannelId: string
): boolean {
  return guildId === expectedGuildId && channelId === expectedChannelId;
}
