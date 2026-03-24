/**
 * commands/index.ts — barrel for all ConcreteCommand exports.
 *
 * Import all commands from this single path inside the example:
 *   import { InsertTextCommand, DeleteTextCommand, FormatCommand, MacroCommand } from '../commands/index.js';
 */

export { InsertTextCommand } from './insert-text.command.js';
export { DeleteTextCommand } from './delete-text.command.js';
export { FormatCommand } from './format-text.command.js';
export { MacroCommand } from './macro.command.js';
