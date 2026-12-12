import { describe, expect, it } from 'vitest';
import { LARGE_MIN, MEDIUM_MIN, parseBlock, pickSize } from '../src/widget/size';

describe('pickSize', () => {
  it('picks the largest size that fits', () => {
    expect(pickSize(0)).toBe('small');
    expect(pickSize(160)).toBe('small');
    expect(pickSize(MEDIUM_MIN - 1)).toBe('small');
    expect(pickSize(MEDIUM_MIN)).toBe('medium');
    expect(pickSize(LARGE_MIN - 1)).toBe('medium');
    expect(pickSize(LARGE_MIN)).toBe('large');
    expect(pickSize(2000)).toBe('large');
  });
});

describe('parseBlock', () => {
  it('defaults to medium and the given state', () => {
    expect(parseBlock('', 'closed')).toEqual({ size: 'medium', state: 'closed', errors: [] });
  });
  it('reads size and state lines, ignoring blanks, comments and case', () => {
    const o = parseBlock('size: Large\n\n# note\nstate: merged\n');
    expect(o).toEqual({ size: 'large', state: 'merged', errors: [] });
  });
  it('reports bad values, unknown names and loose lines', () => {
    const o = parseBlock('size: huge\nstate: nope\ncolor: red\njust text');
    expect(o.errors).toHaveLength(4);
    expect(o.size).toBe('medium');
  });
});
