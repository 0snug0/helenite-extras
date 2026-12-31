import type { FieldValues } from "@helenite/ui";
export function modalOf(win: Window): (spec: any) => Promise<{ action: string | null; values: FieldValues }>;
