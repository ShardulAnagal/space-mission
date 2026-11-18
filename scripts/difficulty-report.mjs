/**
 * Prints the difficulty report for every Milky Way level as a Markdown table (see
 * packages/shared/src/levels/difficulty.ts for what each column means). The difficulty curve
 * itself is checked by a unit test in packages/shared/src/levels/levels.test.ts.
 *
 * Run: npm run report:difficulty   (builds the shared package first)
 */
import { difficultyReport, difficultyTable, getAllLevels } from '../packages/shared/dist/index.js';

console.log(difficultyTable(getAllLevels().map(difficultyReport)));
