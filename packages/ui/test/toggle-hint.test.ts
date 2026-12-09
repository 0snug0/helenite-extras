// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { toggle } from '../src/toggle';

describe('ui.toggle hint', () => {
  it('draws the hint under the label and describes the switch with it', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const t = toggle(host, { value: true, label: 'Add finished apps for me', hint: 'They show up here.' });
    const input = t.el.querySelector('input')!;
    const text = t.el.querySelector('.hel-toggle-text')!;
    expect(t.el.classList.contains('has-hint')).toBe(true);
    expect([...text.children].map((c) => c.textContent)).toEqual(['Add finished apps for me', 'They show up here.']);
    expect(document.getElementById(input.getAttribute('aria-labelledby')!)!.textContent).toBe('Add finished apps for me');
    expect(document.getElementById(input.getAttribute('aria-describedby')!)!.textContent).toBe('They show up here.');
  });

  it('is unchanged without one', () => {
    const t = toggle(document.createElement('div'), { value: false, label: 'Plain' });
    expect(t.el.querySelector('.hel-toggle-text')).toBeNull();
    expect(t.el.querySelector('input')!.hasAttribute('aria-describedby')).toBe(false);
  });
});
