import { describe, expect, it } from 'vitest';
import { filterCommands, type Command } from './commands';

const COMMANDS: Command[] = [
  { id: 'export', group: 'File', label: 'Export design…', hint: 'Ctrl + E' },
  { id: 'enhance', group: 'Photo', label: 'Auto enhance image', keywords: 'levels contrast brightness' },
  { id: 'bg', group: 'Photo', label: 'Remove background', keywords: 'cutout transparent' },
  { id: 'templates', group: 'Panels', label: 'Open Templates panel' },
  { id: 'text', group: 'Panels', label: 'Open Text panel' },
  { id: 'undo', group: 'Edit', label: 'Undo', hint: 'Ctrl + Z' },
];

describe('filterCommands', () => {
  it('returns the first commands unchanged for an empty query', () => {
    expect(filterCommands(COMMANDS, '   ').map((c) => c.id)).toEqual(COMMANDS.map((c) => c.id));
    expect(filterCommands(COMMANDS, '', 2).map((c) => c.id)).toEqual(['export', 'enhance']);
  });

  it('matches every token across label, group and keywords', () => {
    expect(filterCommands(COMMANDS, 'photo').map((c) => c.id)).toEqual(['enhance', 'bg']);
    expect(filterCommands(COMMANDS, 'photo transparent').map((c) => c.id)).toEqual(['bg']);
    expect(filterCommands(COMMANDS, 'zzz')).toEqual([]);
  });

  it('ranks label prefix matches above group matches', () => {
    const ids = filterCommands(COMMANDS, 'open').map((c) => c.id);
    expect(ids).toEqual(['templates', 'text']);
    const undos = filterCommands(COMMANDS, 'undo').map((c) => c.id);
    expect(undos[0]).toBe('undo');
  });

  it('keeps original order inside a tier and respects the limit', () => {
    expect(filterCommands(COMMANDS, 'o', 3)).toHaveLength(3);
  });
});
