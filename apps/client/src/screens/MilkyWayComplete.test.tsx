import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MilkyWayComplete } from './MilkyWayComplete';

describe('MilkyWayComplete', () => {
  const html = renderToStaticMarkup(
    <MilkyWayComplete totalStars={57} starsAvailable={90} onContinue={() => undefined} />,
  );

  it('celebrates with the total stars and the journey from Earth to Kepler-90', () => {
    expect(html).toContain('Milky Way complete!');
    expect(html).toContain('★ 57 / 90 stars');
    expect(html).toContain('From Earth&#x27;s satellites to the giants of Kepler-90');
    expect(html).toContain('2,770 light-years');
    expect(html).toContain('32 worlds across 5 star systems');
  });

  it('teases Andromeda, with a way back to the results', () => {
    expect(html).toContain('Weapons unlock in the next galaxy. Coming soon.');
    expect(html).toContain('data-testid="milky-way-continue"');
    expect(html).toContain('role="dialog"');
  });
});
