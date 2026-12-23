// The board's dots: STATUS_DOT in Helenite's plugins/core-work-queue/src/card.ts. Keep the two in step.

export interface Dot {
  tone: 'default' | 'accent' | 'warning' | 'success';
  label: string;
  pulse?: boolean;
}

const STATUS_DOT: Record<string, Dot> = {
  backlog: { tone: 'default', label: 'Backlog' },
  ready: { tone: 'default', label: 'Ready' },
  preparing: { tone: 'accent', label: 'Preparing', pulse: true },
  'eng-ready': { tone: 'default', label: 'Engineering Ready' },
  doing: { tone: 'accent', label: 'Running', pulse: true },
  testing: { tone: 'accent', label: 'Testing', pulse: true },
  review: { tone: 'warning', label: 'Needs you', pulse: true },
  done: { tone: 'success', label: 'Done' },
  dropped: { tone: 'default', label: 'Dropped' },
};

/** A status this version does not know shows as its own name, with a plain dot. */
export const dotFor = (status: string): Dot => STATUS_DOT[status] ?? { tone: 'default', label: status };
