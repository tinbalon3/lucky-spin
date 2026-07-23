import type { Spin } from "@prisma/client";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from "discord.js";
import type { SpinWithParticipants } from "../services/spin.service.js";
import { SpinStatus } from "../domain/spin.js";

export const JOIN_PREFIX = "spin:join:";
export const LEAVE_PREFIX = "spin:leave:";

function statusLabel(status: string): string {
  if (status === SpinStatus.WAITING) return "🟢 Đang nhận đăng ký";
  if (status === SpinStatus.CLOSED) return "🔒 Đã khóa — chờ Admin quay";
  if (status === SpinStatus.DRAWING) return "🎡 Đang quay";
  return "🔴 Đã kết thúc";
}

export function buildSpinMessage(spin: SpinWithParticipants): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const participantPreview = spin.participants
    .slice(0, 15)
    .map((participant) => `✅ <@${participant.userId}>`)
    .join("\n");
  const overflow =
    spin.participants.length > 15 ? `\n… và ${spin.participants.length - 15} người khác` : "";
  const winner = spin.currentWinnerId ? `🥇 <@${spin.currentWinnerId}>` : "Chưa có";

  const embed = new EmbedBuilder()
    .setColor(spin.status === SpinStatus.ENDED ? 0xf1c40f : 0x5865f2)
    .setTitle(`🎡 ${spin.title}`)
    .addFields(
      { name: "🎁 Giải thưởng", value: spin.reward },
      { name: "👥 Người tham gia", value: String(spin.participants.length), inline: true },
      { name: "Trạng thái", value: statusLabel(spin.status), inline: true },
      {
        name: "⏰ Kết thúc",
        value: `<t:${Math.floor(spin.endsAt.getTime() / 1000)}:R>`
      },
      { name: "🏆 Người thắng", value: winner },
      {
        name: "Danh sách",
        value: participantPreview ? `${participantPreview}${overflow}` : "Chưa có người tham gia."
      }
    )
    .setFooter({ text: `Spin ID: ${spin.id}` })
    .setTimestamp(spin.createdAt);

  const disabled = spin.status !== SpinStatus.WAITING || spin.endsAt <= new Date();
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${JOIN_PREFIX}${spin.id}`)
      .setLabel("Join")
      .setEmoji("✅")
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`${LEAVE_PREFIX}${spin.id}`)
      .setLabel("Leave")
      .setEmoji("↩️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );

  return { embeds: [embed], components: [row] };
}

export function buildDrawingMessage(
  spin: SpinWithParticipants,
  highlightedUserId?: string
): {
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder>[];
} {
  const view = buildSpinMessage({ ...spin, status: SpinStatus.DRAWING });
  view.embeds[0]!.setDescription(
    highlightedUserId ? `🎡 Đang quay...\n\n# <@${highlightedUserId}>` : "🎡 Đang quay..."
  );
  return view;
}

export function isSpinMessageEditable(spin: Spin): spin is Spin & { messageId: string } {
  return spin.messageId !== null;
}
