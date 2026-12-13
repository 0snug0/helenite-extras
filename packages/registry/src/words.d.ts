import type { Capability, Finding } from './index.js';

export const HUB_URL: string;
export function hubEntryUrl(id: string): string;
export function capabilityName(c: Pick<Capability, 'id' | 'detail'>): string;
export function capabilityDetail(c: Pick<Capability, 'id' | 'detail'>): string;
export function sortCapabilities<T extends Pick<Capability, 'id'>>(list: T[]): T[];
export function ruleName(rule: string): string;
export const LEVELS: Record<Finding['level'], { text: string; tone: 'danger' | 'warning' }>;
