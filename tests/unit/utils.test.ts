import { PermissionsBitField, PermissionFlagsBits } from "discord.js";
import { describe, expect, it } from "vitest";
import {
  MAX_DURATION_MINUTES,
  parseDurationMinutes
} from "../../src/utils/duration.js";
import { canManageSpin, isAllowedLocation } from "../../src/utils/permissions.js";
import { pickWinner } from "../../src/utils/random.js";

describe("duration", () => {
  it("accepts the configured boundaries", () => {
    expect(parseDurationMinutes(1)).toBe(1);
    expect(parseDurationMinutes(MAX_DURATION_MINUTES)).toBe(MAX_DURATION_MINUTES);
  });

  it.each([0, 1.5, MAX_DURATION_MINUTES + 1])("rejects invalid duration %s", (value) => {
    expect(() => parseDurationMinutes(value)).toThrow("số phút nguyên");
  });
});

describe("permissions and location", () => {
  it("allows Administrator and Manage Guild", () => {
    expect(
      canManageSpin(new PermissionsBitField(PermissionFlagsBits.Administrator))
    ).toBe(true);
    expect(canManageSpin(new PermissionsBitField(PermissionFlagsBits.ManageGuild))).toBe(true);
    expect(canManageSpin(new PermissionsBitField(PermissionFlagsBits.SendMessages))).toBe(false);
  });

  it("requires both configured guild and channel", () => {
    expect(isAllowedLocation("guild", "channel", "guild", "channel")).toBe(true);
    expect(isAllowedLocation("other", "channel", "guild", "channel")).toBe(false);
    expect(isAllowedLocation("guild", "other", "guild", "channel")).toBe(false);
  });
});

describe("winner selection", () => {
  it("uses the supplied auditable index source", () => {
    expect(pickWinner(["a", "b", "c"], () => 1)).toBe("b");
  });

  it("rejects an empty candidate list", () => {
    expect(() => pickWinner([])).toThrow(RangeError);
  });
});
