/**
 * InsertTextCommand — ConcreteCommand (re-export from core with scenario alias).
 *
 * Wraps the core InsertTextCommand from src/command.ts.
 * Re-exported here so the example folder is self-describing:
 * consumers import from commands/index.ts, not from src/.
 */

export { InsertTextCommand } from '../../../src/command.js';
