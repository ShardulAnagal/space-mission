/**
 * Planets with no solid surface: their floor is drawn as a glowing cloud deck. All four HR 8799
 * giants, 55 Cancri b, c, f and d and Kepler-90 d–h are gas giants or Neptune-like (NASA), so
 * they get the same look.
 */
export const GAS_GIANTS = new Set([
  'sol-jupiter',
  'sol-saturn',
  'sol-uranus',
  'sol-neptune',
  'hr8799-e',
  'hr8799-d',
  'hr8799-c',
  'hr8799-b',
  '55cnc-b',
  '55cnc-c',
  '55cnc-f',
  '55cnc-d',
  'kepler90-d',
  'kepler90-e',
  'kepler90-f',
  'kepler90-g',
  'kepler90-h',
]);
