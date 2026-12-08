import { textClassName } from '../Text';

describe('textClassName', () => {
  it('uses the tone colour when className has no colour', () => {
    const classes = textClassName('label', undefined, 'default', 'flex-1 text-center').split(' ');
    expect(classes).toContain('text-text');
    expect(classes).toContain('text-center');
  });

  it('drops the tone colour when className sets one (dark text on bright fills)', () => {
    const classes = textClassName('caption', 'semibold', 'default', 'text-accent-foreground').split(' ');
    expect(classes).toContain('text-accent-foreground');
    expect(classes).not.toContain('text-text');
  });

  it('treats opacity-suffixed and plain colours as overrides', () => {
    expect(textClassName('body', undefined, 'muted', 'text-white').split(' ')).not.toContain('text-text-muted');
    expect(textClassName('body', undefined, 'default', 'text-danger/80').split(' ')).not.toContain('text-text');
  });

  it('does not mistake size or alignment utilities for colours', () => {
    expect(textClassName('body', undefined, 'muted', 'text-sm text-right').split(' ')).toContain('text-text-muted');
  });
});
