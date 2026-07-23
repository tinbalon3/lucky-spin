import type { Spin } from "@prisma/client";
import type { SpinPresenter } from "../presentation/spin-presenter.js";
import { SpinError } from "../services/spin.errors.js";
import type { SpinService } from "../services/spin.service.js";

export class SpinScheduler {
  private readonly timers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly service: SpinService,
    private readonly presenter: SpinPresenter
  ) {}

  async recover(): Promise<void> {
    const spins = await this.service.getWaitingSpins();
    for (const spin of spins) this.schedule(spin);
  }

  schedule(spin: Spin): void {
    this.cancel(spin.id);
    const delay = Math.max(0, spin.endsAt.getTime() - Date.now());
    const timer = setTimeout(() => {
      void this.lockRegistration(spin.id);
    }, delay);
    this.timers.set(spin.id, timer);
  }

  cancel(spinId: string): void {
    const timer = this.timers.get(spinId);
    if (timer) clearTimeout(timer);
    this.timers.delete(spinId);
  }

  stopAll(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private async lockRegistration(spinId: string): Promise<void> {
    this.timers.delete(spinId);
    try {
      const spin = await this.service.lockScheduled(spinId);
      if (spin) await this.presenter.update(spin);
    } catch (error) {
      if (error instanceof SpinError) return;
      console.error("Failed to lock spin registration", error);
    }
  }
}
