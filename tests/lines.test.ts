import { describe, expect, it } from 'vitest';
import { wrappedLines } from '../src/ui/lines';

describe('lines a title needs', () => {
  /** Every letter is 10 wide. */
  const lines = (text: string, width: number) => wrappedLines(text, width, (part) => part.length * 10);

  it('breaks between words', () => {
    expect(lines('Salt', 100)).toBe(1);
    expect(lines('one two', 70)).toBe(1);
    expect(lines('one two', 60)).toBe(2);
    expect(lines('one two three four', 90)).toBe(3);
  });

  it('breaks a word that is wider than the line', () => {
    expect(lines('abcdefghijkl', 50)).toBe(3);
    expect(lines('abcdefghijkl no', 50)).toBe(3);
    expect(lines('a abcdefghijkl', 50)).toBe(4);
  });

  it('takes an empty name as one line', () => expect(lines('', 50)).toBe(1));
});
