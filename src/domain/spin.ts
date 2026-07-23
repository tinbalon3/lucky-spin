export const SpinStatus = {
  WAITING: "WAITING",
  CLOSED: "CLOSED",
  DRAWING: "DRAWING",
  ENDED: "ENDED"
} as const;

export type SpinStatus = (typeof SpinStatus)[keyof typeof SpinStatus];

export const DrawTrigger = {
  ADMIN: "ADMIN",
  REROLL: "REROLL"
} as const;

export type DrawTrigger = (typeof DrawTrigger)[keyof typeof DrawTrigger];
