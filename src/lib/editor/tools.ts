import type { ToolId } from './types';

export interface ToolDef {
  id: ToolId;
  name: string;
  /** Single-key shortcut (uppercase letter). */
  key: string;
  /** Tools are drawn in groups separated by a divider. */
  group: 0 | 1 | 2;
}

export const TOOLS: readonly ToolDef[] = [
  { id: 'select', name: 'Select', key: 'V', group: 0 },
  { id: 'crop', name: 'Crop', key: 'C', group: 0 },
  { id: 'arrow', name: 'Arrow', key: 'A', group: 1 },
  { id: 'rect', name: 'Rectangle', key: 'R', group: 1 },
  { id: 'ellipse', name: 'Ellipse', key: 'O', group: 1 },
  { id: 'pen', name: 'Draw', key: 'P', group: 1 },
  { id: 'highlighter', name: 'Highlighter', key: 'H', group: 1 },
  { id: 'text', name: 'Text', key: 'T', group: 1 },
  { id: 'step', name: 'Step', key: 'N', group: 1 },
  { id: 'blur', name: 'Blur', key: 'B', group: 2 },
];

export const toolByKey = (key: string): ToolDef | undefined =>
  TOOLS.find((t) => t.key === key.toUpperCase());

export const toolById = (id: ToolId): ToolDef => TOOLS.find((t) => t.id === id) ?? TOOLS[0]!;
