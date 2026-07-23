export class SpinError extends Error {
  constructor(
    message: string,
    readonly code:
      | "ACTIVE_SPIN_EXISTS"
      | "NO_ACTIVE_SPIN"
      | "SPIN_NOT_CLOSED"
      | "NO_ENDED_SPIN"
      | "ALREADY_JOINED"
      | "NOT_JOINED"
      | "SPIN_CLOSED"
      | "DRAW_IN_PROGRESS"
      | "NO_REROLL_CANDIDATES"
  ) {
    super(message);
    this.name = "SpinError";
  }
}
