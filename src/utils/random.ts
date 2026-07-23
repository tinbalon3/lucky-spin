import { randomInt } from "node:crypto";

export type RandomIndex = (maxExclusive: number) => number;

export function cryptoRandomIndex(maxExclusive: number): number {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError("maxExclusive must be a positive safe integer");
  }
  return randomInt(maxExclusive);
}

export function pickWinner(
  candidateIds: readonly string[],
  randomIndex: RandomIndex = cryptoRandomIndex
): string {
  if (candidateIds.length === 0) {
    throw new RangeError("Cannot pick a winner from an empty candidate list");
  }
  return candidateIds[randomIndex(candidateIds.length)]!;
}
