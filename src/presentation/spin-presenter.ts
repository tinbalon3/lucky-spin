import type { Client, TextChannel } from "discord.js";
import type { DrawResult, SpinWithParticipants } from "../services/spin.service.js";
import {
  buildDrawingMessage,
  buildSpinMessage,
  isSpinMessageEditable
} from "./spin-view.js";

const ANIMATION_STEPS = 5;
const ANIMATION_DELAY_MS = 1_000;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SpinPresenter {
  constructor(private readonly client: Client) {}

  async update(spin: SpinWithParticipants): Promise<void> {
    if (!isSpinMessageEditable(spin)) return;
    const message = await this.fetchMessage(spin.channelId, spin.messageId);
    await message.edit(buildSpinMessage(spin));
  }

  async animateAndPublish(result: DrawResult): Promise<void> {
    if (!isSpinMessageEditable(result.spin)) return;
    const message = await this.fetchMessage(result.spin.channelId, result.spin.messageId);

    if (result.candidateIds.length > 0) {
      for (let index = 0; index < ANIMATION_STEPS; index += 1) {
        const candidate =
          result.candidateIds[(index * 7 + result.candidateIds.length) % result.candidateIds.length];
        await message.edit(buildDrawingMessage(result.spin, candidate));
        await delay(ANIMATION_DELAY_MS);
      }
    }
    await message.edit(buildSpinMessage(result.spin));
  }

  private async fetchMessage(channelId: string, messageId: string) {
    const channel = await this.client.channels.fetch(channelId);
    if (!channel?.isTextBased() || channel.isDMBased()) {
      throw new Error(`Configured channel ${channelId} is not a guild text channel`);
    }
    return (channel as TextChannel).messages.fetch(messageId);
  }
}
