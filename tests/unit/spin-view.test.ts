import type { Participant, Spin } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { SpinStatus } from "../../src/domain/spin.js";
import { buildSpinMessage } from "../../src/presentation/spin-view.js";

const spin: Spin & { participants: Participant[] } = {
  id: "spin-1",
  guildId: "guild",
  channelId: "channel",
  messageId: "message",
  title: "Lucky Weekend",
  reward: "Nitro",
  status: SpinStatus.WAITING,
  currentWinnerId: null,
  createdBy: "admin",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  endsAt: new Date(Date.now() + 60_000),
  endedAt: null,
  participants: []
};

describe("spin view", () => {
  it("renders the prize, count and enabled buttons while waiting", () => {
    const payload = buildSpinMessage(spin);
    const json = payload.embeds[0]!.toJSON();
    expect(json.title).toContain("Lucky Weekend");
    expect(json.fields?.some((field) => field.value === "Nitro")).toBe(true);
    expect(payload.components[0]!.components.every((button) => !button.data.disabled)).toBe(true);
  });

  it("disables buttons after the game ends and renders the winner", () => {
    const payload = buildSpinMessage({
      ...spin,
      status: SpinStatus.ENDED,
      currentWinnerId: "winner"
    });
    expect(payload.components[0]!.components.every((button) => button.data.disabled)).toBe(true);
    expect(payload.embeds[0]!.toJSON().fields?.some((field) => field.value.includes("winner"))).toBe(
      true
    );
  });

  it("disables buttons while waiting for an admin after registration closes", () => {
    const payload = buildSpinMessage({ ...spin, status: SpinStatus.CLOSED });
    expect(payload.components[0]!.components.every((button) => button.data.disabled)).toBe(true);
    expect(
      payload.embeds[0]!.toJSON().fields?.some((field) => field.value.includes("chờ Admin"))
    ).toBe(true);
  });
});
