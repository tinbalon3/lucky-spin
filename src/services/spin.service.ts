import {
  Prisma,
  type Participant,
  type PrismaClient,
  type Spin
} from "@prisma/client";
import {
  DrawTrigger,
  SpinStatus,
  type DrawTrigger as DrawTriggerType,
  type SpinStatus as SpinStatusType
} from "../domain/spin.js";
import { pickWinner, type RandomIndex } from "../utils/random.js";
import { SpinError } from "./spin.errors.js";

export type SpinWithParticipants = Spin & { participants: Participant[] };

export interface DrawResult {
  spin: SpinWithParticipants;
  winnerId: string | null;
  candidateIds: string[];
}

export class SpinService {
  constructor(
    private readonly db: PrismaClient,
    private readonly randomIndex?: RandomIndex
  ) {}

  async create(input: {
    guildId: string;
    channelId: string;
    title: string;
    reward: string;
    createdBy: string;
    endsAt: Date;
  }): Promise<SpinWithParticipants> {
    try {
      return await this.db.$transaction(async (tx) => {
        const active = await tx.spin.findFirst({
          where: {
            guildId: input.guildId,
            channelId: input.channelId,
            status: { in: [SpinStatus.WAITING, SpinStatus.CLOSED, SpinStatus.DRAWING] }
          }
        });
        if (active) {
          throw new SpinError("Kênh này đang có một vòng quay hoạt động.", "ACTIVE_SPIN_EXISTS");
        }
        return tx.spin.create({ data: input, include: { participants: true } });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new SpinError("Kênh này đang có một vòng quay hoạt động.", "ACTIVE_SPIN_EXISTS");
      }
      throw error;
    }
  }

  async attachMessage(spinId: string, messageId: string): Promise<void> {
    await this.db.spin.update({ where: { id: spinId }, data: { messageId } });
  }

  async getById(spinId: string): Promise<SpinWithParticipants | null> {
    return this.db.spin.findUnique({
      where: { id: spinId },
      include: { participants: { orderBy: { joinedAt: "asc" } } }
    });
  }

  async getActive(guildId: string, channelId: string): Promise<SpinWithParticipants | null> {
    return this.db.spin.findFirst({
      where: {
        guildId,
        channelId,
        status: { in: [SpinStatus.WAITING, SpinStatus.CLOSED, SpinStatus.DRAWING] }
      },
      include: { participants: { orderBy: { joinedAt: "asc" } } },
      orderBy: { createdAt: "desc" }
    });
  }

  async getWaitingSpins(): Promise<Spin[]> {
    return this.db.spin.findMany({ where: { status: SpinStatus.WAITING } });
  }

  async lockScheduled(spinId: string): Promise<SpinWithParticipants | null> {
    const locked = await this.db.spin.updateMany({
      where: { id: spinId, status: SpinStatus.WAITING },
      data: { status: SpinStatus.CLOSED }
    });
    if (locked.count === 0) return null;
    return this.db.spin.findUniqueOrThrow({
      where: { id: spinId },
      include: { participants: { orderBy: { joinedAt: "asc" } } }
    });
  }

  async join(spinId: string, userId: string): Promise<SpinWithParticipants> {
    try {
      return await this.db.$transaction(async (tx) => {
        const spin = await tx.spin.findUnique({ where: { id: spinId } });
        if (!spin || spin.status !== SpinStatus.WAITING || spin.endsAt <= new Date()) {
          throw new SpinError("Vòng quay đã đóng đăng ký.", "SPIN_CLOSED");
        }
        await tx.participant.create({ data: { spinId, userId } });
        return tx.spin.findUniqueOrThrow({
          where: { id: spinId },
          include: { participants: { orderBy: { joinedAt: "asc" } } }
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new SpinError("Bạn đã tham gia vòng quay này rồi.", "ALREADY_JOINED");
      }
      throw error;
    }
  }

  async leave(spinId: string, userId: string): Promise<SpinWithParticipants> {
    return this.db.$transaction(async (tx) => {
      const spin = await tx.spin.findUnique({ where: { id: spinId } });
      if (!spin || spin.status !== SpinStatus.WAITING || spin.endsAt <= new Date()) {
        throw new SpinError("Vòng quay đã đóng đăng ký.", "SPIN_CLOSED");
      }
      const removed = await tx.participant.deleteMany({ where: { spinId, userId } });
      if (removed.count === 0) {
        throw new SpinError("Bạn chưa tham gia vòng quay này.", "NOT_JOINED");
      }
      return tx.spin.findUniqueOrThrow({
        where: { id: spinId },
        include: { participants: { orderBy: { joinedAt: "asc" } } }
      });
    });
  }

  async drawActive(input: {
    guildId: string;
    channelId: string;
    trigger: DrawTriggerType;
    triggeredByUserId?: string;
  }): Promise<DrawResult> {
    const active = await this.db.spin.findFirst({
      where: {
        guildId: input.guildId,
        channelId: input.channelId,
        status: SpinStatus.CLOSED
      },
      orderBy: { createdAt: "desc" }
    });
    if (!active) {
      const drawing = await this.db.spin.findFirst({
        where: { guildId: input.guildId, channelId: input.channelId, status: SpinStatus.DRAWING }
      });
      if (drawing) throw new SpinError("Vòng quay đang được xử lý.", "DRAW_IN_PROGRESS");
      const waiting = await this.db.spin.findFirst({
        where: {
          guildId: input.guildId,
          channelId: input.channelId,
          status: SpinStatus.WAITING
        }
      });
      if (waiting) {
        throw new SpinError(
          "Vòng quay chưa khóa. Hãy chờ hết thời gian đăng ký.",
          "SPIN_NOT_CLOSED"
        );
      }
      throw new SpinError("Không có vòng quay đang chờ quay.", "NO_ACTIVE_SPIN");
    }
    return this.drawSpin(active.id, SpinStatus.CLOSED, input.trigger, input.triggeredByUserId);
  }

  async reroll(
    guildId: string,
    channelId: string,
    triggeredByUserId: string
  ): Promise<DrawResult> {
    const spin = await this.db.spin.findFirst({
      where: { guildId, channelId, status: SpinStatus.ENDED },
      orderBy: { endedAt: "desc" }
    });
    if (!spin) throw new SpinError("Chưa có vòng quay đã kết thúc để reroll.", "NO_ENDED_SPIN");
    return this.drawSpin(spin.id, SpinStatus.ENDED, DrawTrigger.REROLL, triggeredByUserId);
  }

  private async drawSpin(
    spinId: string,
    expectedStatus: SpinStatusType,
    trigger: DrawTriggerType,
    triggeredByUserId?: string
  ): Promise<DrawResult> {
    const claimed = await this.db.spin.updateMany({
      where: { id: spinId, status: expectedStatus },
      data: { status: SpinStatus.DRAWING }
    });
    if (claimed.count === 0) {
      throw new SpinError("Vòng quay đang được xử lý.", "DRAW_IN_PROGRESS");
    }

    try {
      return await this.db.$transaction(async (tx) => {
        const spin = await tx.spin.findUniqueOrThrow({
          where: { id: spinId },
          include: {
            participants: { orderBy: { userId: "asc" } },
            draws: { orderBy: { drawNumber: "asc" } }
          }
        });
        const previousWinners = new Set(spin.draws.map((draw) => draw.winnerId));
        const candidateIds = spin.participants
          .map((participant) => participant.userId)
          .filter((userId) => !previousWinners.has(userId))
          .sort();

        if (candidateIds.length === 0) {
          if (trigger === DrawTrigger.REROLL) {
            throw new SpinError(
              "Không còn người tham gia hợp lệ để reroll.",
              "NO_REROLL_CANDIDATES"
            );
          }
          const ended = await tx.spin.update({
            where: { id: spinId },
            data: { status: SpinStatus.ENDED, currentWinnerId: null, endedAt: new Date() },
            include: { participants: { orderBy: { joinedAt: "asc" } } }
          });
          return { spin: ended, winnerId: null, candidateIds };
        }

        const winnerId = pickWinner(candidateIds, this.randomIndex);
        await tx.draw.create({
          data: {
            spinId,
            winnerId,
            drawNumber: spin.draws.length + 1,
            triggeredBy: trigger,
            triggeredByUserId: triggeredByUserId ?? null,
            candidateSnapshot: JSON.stringify(candidateIds)
          }
        });
        const ended = await tx.spin.update({
          where: { id: spinId },
          data: {
            status: SpinStatus.ENDED,
            currentWinnerId: winnerId,
            endedAt: new Date()
          },
          include: { participants: { orderBy: { joinedAt: "asc" } } }
        });
        return { spin: ended, winnerId, candidateIds };
      });
    } catch (error) {
      await this.db.spin.updateMany({
        where: { id: spinId, status: SpinStatus.DRAWING },
        data: { status: expectedStatus }
      });
      throw error;
    }
  }
}
