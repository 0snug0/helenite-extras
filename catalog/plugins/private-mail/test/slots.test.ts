import { describe, expect, it } from 'vitest';
import { MESSAGE_ORDER, Slot } from '../src/slots';

describe('Slot', () => {
  it('orders sections whatever order they register in, one per id', () => {
    const slot = new Slot<null>();
    const draw = () => {};
    slot.add({ id: 'reply', order: MESSAGE_ORDER.reply, draw });
    slot.add({ id: 'thread', order: MESSAGE_ORDER.thread, draw });
    slot.add({ id: 'reply', order: MESSAGE_ORDER.reply, draw });
    expect(slot.ids()).toEqual(['thread', 'reply']);
  });
});
