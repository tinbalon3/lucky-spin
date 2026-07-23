export const MIN_DURATION_MINUTES = 1;
export const MAX_DURATION_MINUTES = 7 * 24 * 60;

export function parseDurationMinutes(value: number): number {
  if (
    !Number.isSafeInteger(value) ||
    value < MIN_DURATION_MINUTES ||
    value > MAX_DURATION_MINUTES
  ) {
    throw new Error(
      `Thời gian phải là số phút nguyên từ ${MIN_DURATION_MINUTES} đến ${MAX_DURATION_MINUTES}.`
    );
  }
  return value;
}
