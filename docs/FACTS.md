# Space Mission: Fact sources

Every Solar System fact card, every gravity value and every star-system distance shown in the game
was checked against NASA sources on **2026-11-07** (Phase 4). The text lives in
[`packages/shared/src/catalogue.ts`](../packages/shared/src/catalogue.ts).

Wording was kept close to NASA's. Numbers are rounded the way NASA rounds them ("about", "more than").

## Fact cards (Solar System)

| Planet  | Facts used                                                                                                                                                                                                 | Source                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Mercury | Smallest planet, nearest the Sun; orbits every 88 Earth days; days up to 800 °F (430 °C), nights down to −290 °F (−180 °C)                                                                                 | <https://science.nasa.gov/mercury/facts/>         |
| Venus   | Hottest planet, about 872 °F (467 °C), hotter than Mercury; clouds of sulfuric acid; spins backwards; day 243 Earth days, longer than its 225-day year                                                     | <https://science.nasa.gov/venus/venus-facts/>     |
| Earth   | Only place known to be inhabited by living things; ocean covers about 71% of the surface; air 78% nitrogen, 21% oxygen; only planet with exactly one moon                                                  | <https://science.nasa.gov/earth/facts/>           |
| Mars    | Reddish because iron in rocks, regolith and dust has oxidised (rusted); Olympus Mons is the largest volcano in the solar system, more than 25 miles (40 km) tall; dust storms can cover much of the planet | <https://science.nasa.gov/mars/facts/>            |
| Jupiter | Largest planet, 1,000 Earths could fit inside; Great Red Spot is a storm bigger than Earth that has raged for hundreds of years; a day lasts 9.9 hours                                                     | <https://science.nasa.gov/jupiter/jupiter-facts/> |
| Saturn  | Rings made of billions of small chunks of ice and rock; only planet with an average density less than water ("could float in a bathtub if such a colossal thing existed"); a day lasts 10.7 hours          | <https://science.nasa.gov/saturn/facts/>          |
| Uranus  | Equator nearly at a right angle to its orbit, tilt 97.77°; first planet found with the aid of a telescope, by William Herschel in 1781; a year is about 84 Earth years                                     | <https://science.nasa.gov/uranus/facts/>          |
| Neptune | Windiest world in the solar system, winds of more than 1,200 mph (2,000 km/h); first planet located through mathematical predictions (found by Galle in 1846); a year is about 165 Earth years             | <https://science.nasa.gov/neptune/neptune-facts/> |

## Gravity

Source: **NASA Planetary Fact Sheet**, <https://nssdc.gsfc.nasa.gov/planetary/factsheet/> (row
"Gravity (m/s²)"). Its notes (<https://nssdc.gsfc.nasa.gov/planetary/factsheet/planetfact_notes.html>)
say that for the gas giants "the gravity is given at the 1 bar pressure level in the atmosphere".
The game's multiplier is that value ÷ Earth's 9.8 m/s², rounded to two decimals.

| Body    | NASA (m/s²) | Multiplier in game  |
| ------- | ----------- | ------------------- |
| Mercury | 3.7         | 0.38                |
| Venus   | 8.9         | 0.91                |
| Earth   | 9.8         | 1.00                |
| Mars    | 3.7         | 0.38                |
| Jupiter | 23.1        | **2.36** (was 2.53) |
| Saturn  | 9.0         | **0.92** (was 1.07) |
| Uranus  | 8.7         | 0.89                |
| Neptune | 11.0        | **1.12** (was 1.14) |

The old Jupiter, Saturn and Neptune values came from a different convention (gravity without the
effect of rotation). The game now follows NASA's fact sheet.

### Exoplanets

| Planet       | Data (NASA)                                                                             | Multiplier             | Source                                                         |
| ------------ | --------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------- |
| 55 Cancri e  | 7.99 Earth masses, 1.875 Earth radii → 7.99 ÷ 1.875² ≈ 2.27 g                           | **2.27** (was 2.2)     | <https://science.nasa.gov/exoplanet-catalog/55-cancri-e/>      |
| TRAPPIST-1 b | 1.374 Earth masses, 1.116 Earth radii → ≈ 1.10 g                                        | 1.1 (unchanged)        | <https://science.nasa.gov/exoplanet-catalog/trappist-1-b/>     |
| HR 8799 e    | 10 Jupiter masses, 1.17 Jupiter radii (a gas giant; the real value would be about 17 g) | 1.6, marked `gameplay` | <https://science.nasa.gov/exoplanet-catalog/hr-8799-e/>        |
| Kepler-90 b  | radius 1.31 Earth radii, **no mass published**                                          | 1.3, marked `gameplay` | <https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-90> |

HR 8799 e and Kepler-90 b keep chosen gameplay values (`gravitySource: 'gameplay'` in the catalogue).
A real value is either unknown or would make the level unplayable.

## Distances (galaxy map)

| System       | Value                       | Shown                      | Source                                                                                 |
| ------------ | --------------------------- | -------------------------- | -------------------------------------------------------------------------------------- |
| Solar System | —                           | Home                       | —                                                                                      |
| HR 8799      | 41.24 pc ≈ 134.5 ly         | **≈ 135 ly** (was 133)     | NASA Exoplanet Archive, <https://exoplanetarchive.ipac.caltech.edu/overview/HR%208799> |
| 55 Cancri    | 12.59 pc ≈ 41.05 ly         | ≈ 41 ly (unchanged)        | <https://exoplanetarchive.ipac.caltech.edu/overview/55%20Cnc>                          |
| TRAPPIST-1   | "about 40 light-years away" | **≈ 40 ly** (was 41)       | <https://science.nasa.gov/exoplanets/trappist1>                                        |
| Kepler-90    | 848.25 pc ≈ 2,767 ly        | **≈ 2,770 ly** (was 2,500) | <https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-90>                         |

The Kepler-90 b fact card said "about 2,500 light-years"; it now says "about 2,800".

## Corrections made in Phase 4

- Venus surface temperature: 465 °C → **467 °C** (NASA's figure).
- Mars: dropped "dust storms that can cover the whole planet" → "**much of** the planet"; Olympus
  Mons given by NASA's height (more than 40 km) instead of a comparison NASA doesn't make.
- Jupiter: day length given as **9.9 hours** (NASA's primary figure).
- Uranus: the card does **not** call it "the coldest planet" (NASA only says it is colder than
  Neptune in some places).
- Gravity: Jupiter 2.53 → 2.36, Saturn 1.07 → 0.92, Neptune 1.14 → 1.12, 55 Cancri e 2.2 → 2.27.
- Distances: HR 8799 133 → 135 ly, TRAPPIST-1 41 → 40 ly, Kepler-90 2,500 → 2,770 ly.

Exoplanet fact cards other than the Kepler-90 distance are re-checked when their levels get
content in Phase 5.
