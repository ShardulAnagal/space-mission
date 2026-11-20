/**
 * Prints the Deep Space Run zone table (speed, gap, obstacle density and types, zone length and
 * the time to reach each zone at the scroll speed) for the first 15 zones, from the shared code.
 *
 * Run: npm run report:endless   (builds the shared package first)
 */
import { endlessReport, endlessTable } from '../packages/shared/dist/index.js';

console.log(endlessTable(endlessReport(15)));
