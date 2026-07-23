import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SpinStatus } from "../../src/domain/spin.js";
import { SpinError } from "../../src/services/spin.errors.js";
import { SpinService } from "../../src/services/spin.service.js";

const databasePath = "prisma/service-test.db";
const databaseUrl = "file:./service-test.db";
let db: PrismaClient;
let service: SpinService;

beforeAll(async () => {
  if (existsSync(databasePath)) unlinkSync(databasePath);
  db = new PrismaClient({ datasourceUrl: databaseUrl });
  for (const migration of [
    "prisma/migrations/20260723000000_init/migration.sql",
    "prisma/migrations/20260723001000_one_active_spin/migration.sql",
    "prisma/migrations/20260723002000_closed_spin_status/migration.sql"
  ]) {
    const statements = readFileSync(migration, "utf8")
      .split(";")
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) await db.$executeRawUnsafe(statement);
  }
  service = new SpinService(db, () => 0);
});

beforeEach(async () => {
  await db.draw.deleteMany();
  await db.participant.deleteMany();
  await db.spin.deleteMany();
});

afterAll(async () => {
  if (db) await db.$disconnect();
  if (existsSync(databasePath)) unlinkSync(databasePath);
});

async function createSpin() {
  return service.create({
    guildId: "guild",
    channelId: "channel",
    title: "Test",
    reward: "Nitro",
    createdBy: "admin",
    endsAt: new Date(Date.now() + 60_000)
  });
}

describe("SpinService", () => {
  it("allows only one active spin and rejects duplicate joins", async () => {
    const spin = await createSpin();
    await expect(createSpin()).rejects.toMatchObject({ code: "ACTIVE_SPIN_EXISTS" });
    await service.join(spin.id, "alice");
    await expect(service.join(spin.id, "alice")).rejects.toMatchObject({
      code: "ALREADY_JOINED"
    });
  });

  it("supports leave only for an existing participant", async () => {
    const spin = await createSpin();
    await expect(service.leave(spin.id, "alice")).rejects.toMatchObject({ code: "NOT_JOINED" });
    await service.join(spin.id, "alice");
    const updated = await service.leave(spin.id, "alice");
    expect(updated.participants).toHaveLength(0);
  });

  it("records a draw with a sorted candidate snapshot", async () => {
    const spin = await createSpin();
    await service.join(spin.id, "zoe");
    await service.join(spin.id, "alice");
    await service.lockScheduled(spin.id);
    const result = await service.drawActive({
      guildId: "guild",
      channelId: "channel",
      trigger: "ADMIN",
      triggeredByUserId: "admin"
    });
    expect(result.winnerId).toBe("alice");
    expect(result.spin.status).toBe(SpinStatus.ENDED);
    const draw = await db.draw.findFirstOrThrow();
    expect(JSON.parse(draw.candidateSnapshot)).toEqual(["alice", "zoe"]);
  });

  it("excludes every previous winner during reroll", async () => {
    const spin = await createSpin();
    await service.join(spin.id, "alice");
    await service.join(spin.id, "bob");
    await service.lockScheduled(spin.id);
    const first = await service.drawActive({
      guildId: "guild",
      channelId: "channel",
      trigger: "ADMIN"
    });
    const second = await service.reroll("guild", "channel", "admin");
    expect(second.winnerId).not.toBe(first.winnerId);
    await expect(service.reroll("guild", "channel", "admin")).rejects.toBeInstanceOf(SpinError);
    expect((await service.getById(spin.id))?.status).toBe(SpinStatus.ENDED);
  });

  it("locks without drawing and waits for an admin", async () => {
    const spin = await createSpin();
    await expect(
      service.drawActive({ guildId: "guild", channelId: "channel", trigger: "ADMIN" })
    ).rejects.toMatchObject({ code: "SPIN_NOT_CLOSED" });
    const locked = await service.lockScheduled(spin.id);
    expect(locked?.status).toBe(SpinStatus.CLOSED);
    expect(await db.draw.count()).toBe(0);
    const result = await service.drawActive({
      guildId: "guild",
      channelId: "channel",
      trigger: "ADMIN"
    });
    expect(result.winnerId).toBeNull();
    expect(result.spin.status).toBe(SpinStatus.ENDED);
  });

  it("lets only one competing draw claim the spin", async () => {
    const spin = await createSpin();
    await service.join(spin.id, "alice");
    await service.lockScheduled(spin.id);
    const draws = await Promise.allSettled([
      service.drawActive({ guildId: "guild", channelId: "channel", trigger: "ADMIN" }),
      service.drawActive({ guildId: "guild", channelId: "channel", trigger: "ADMIN" })
    ]);
    expect(draws.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.draw.count()).toBe(1);
  });
});
