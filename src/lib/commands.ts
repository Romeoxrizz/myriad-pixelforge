export interface Command {
  id: string;
  group: string;
  label: string;
  /** Shortcut or extra context shown on the right of the row. */
  hint?: string;
  /** Extra search words that are not part of the label. */
  keywords?: string;
  /** Action to run when the command is chosen. Filtering ignores it. */
  run?: () => void;
}

/**
 * Filter and rank commands for the command palette.
 * Every whitespace-separated token in the query must match the label, group or keywords.
 * Commands whose label starts with the whole query rank first, then group matches, then the rest,
 * keeping the original order inside each tier.
 */
export function filterCommands<T extends Command>(commands: T[], query: string, limit = 40): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return commands.slice(0, limit);
  const tokens = needle.split(/\s+/);
  const scored: { command: T; score: number; order: number }[] = [];
  commands.forEach((command, order) => {
    const label = command.label.toLowerCase();
    const haystack = `${label} ${command.group.toLowerCase()} ${(command.keywords ?? '').toLowerCase()}`;
    if (!tokens.every((token) => haystack.includes(token))) return;
    const score = label.startsWith(needle) ? 0 : label.includes(needle) ? 1 : 2;
    scored.push({ command, score, order });
  });
  scored.sort((a, b) => a.score - b.score || a.order - b.order);
  return scored.slice(0, limit).map((item) => item.command);
}
