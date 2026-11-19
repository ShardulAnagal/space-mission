# Space Mission: Fact sources

Every fact card for the 12 MVP stages, every gravity value and every star-system distance shown in the game
was checked against NASA sources on **2026-11-07** (Solar System in Phase 4, the four exoplanet planets in Phase 5). The text lives in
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

## Fact cards (exoplanets, Phase 5)

Only claims a NASA page states were used. Claims I could not confirm on a NASA page were left out:
HR 8799's age, the "first directly imaged multi-planet system" claim, a possible atmosphere and
temperature for 55 Cancri e, and the machine-learning discovery of Kepler-90i.

| Planet       | Facts used                                                                                                                                                                                                           | Source                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| HR 8799 e    | Gas giant, "Its mass is 10 Jupiters"; "takes 57 years to complete one orbit of its star, and is 16.4 AU from its star"; discovered 2010 by direct imaging                                                            | <https://science.nasa.gov/exoplanet-catalog/hr-8799-e/>                                                     |
| 55 Cancri e  | 7.99 Earth masses, 1.875 Earth radii (super-Earth); orbit 0.7 days; "covered in a global ocean of lava"                                                                                                              | <https://science.nasa.gov/exoplanet-catalog/55-cancri-e/>                                                   |
| TRAPPIST-1 b | 1.374 Earth masses, one orbit in 1.5 days around a red dwarf; "All seven planets … could easily fit inside the orbit of Mercury"; Webb "revealed its dayside temperature and found little evidence of an atmosphere" | <https://science.nasa.gov/exoplanet-catalog/trappist-1-b/>, <https://science.nasa.gov/exoplanets/trappist1> |
| Kepler-90 b  | Eight confirmed planets; small ones close in, larger ones farther out; b: 1.31 Earth radii, orbit 7.01 days                                                                                                          | NASA Exoplanet Archive, <https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-90>                      |

### Corrections made in Phase 5

- HR 8799 e: dropped "first multi-planet system ever photographed" (not on the NASA page).
- 55 Cancri e: "a year under 18 hours" → **0.7 days**; "may be covered in molten lava" → NASA's
  "covered in a global ocean of lava".
- TRAPPIST-1 b: "all seven orbit closer than Mercury does" → NASA's wording, "could easily fit
  inside the orbit of Mercury".
- Kepler-90 b: dropped "tying our Solar System" (comparison not made on the source page); the card
  now describes the small-inside, large-outside layout.
- System descriptions: HR 8799 is "a bright star circled by four giant planets"; 55 Cancri is "an
  orange star with a lava world and a distant red-dwarf companion" (companion 55 Cnc B is listed
  in the NASA Exoplanet Archive, <https://exoplanetarchive.ipac.caltech.edu/overview/55%20Cnc>).

### Re-checked in the Milky Way restructure (2026-11-19)

All four exoplanet fact cards were checked again against the sources above, and every number on
them still matches: HR 8799 e ("Its mass is 10 Jupiters", "57 years", "16.4 AU", announced 2010,
discovery method "Imaging"); 55 Cancri e (7.99 Earth masses, 1.875 Earth radii, 0.7-day orbit,
"covered in a global ocean of lava"); TRAPPIST-1 b (1.374 Earth masses, 1.5-day orbit; the
system page: "could easily fit inside the orbit of Mercury" and Webb "revealed its dayside
temperature and found little evidence of an atmosphere"); Kepler-90 (eight confirmed planets,
b = 1.31 Earth radii and 7.01 days, distance 848.25 pc).

| Restored fact                                                                                                       | Source                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kepler-90i, the eighth planet, was found with machine learning (Kepler-90 b card; Kepler-90 i card, not in the MVP) | NASA news release 17-098, 14 December 2017, "Artificial Intelligence, NASA Data Used to Discover Eighth Planet Circling Distant Star": Kepler-90i "was found using machine learning from Google"; "the Kepler-90 system is the first to tie with our solar system in number of planets." <https://www.nasa.gov/news-release/artificial-intelligence-nasa-data-used-to-discover-eighth-planet-circling-distant-star/> |
| HR 8799 has an inner and an outer debris belt (level design of HR 8799 e; not on a fact card)                       | NASA/JPL, "Follow the Dust to Find Planets" (Spitzer): "an inner and outer belt of debris surrounded by a large halo of fine dust", with the planets between the belts. <https://www.jpl.nasa.gov/news/follow-the-dust-to-find-planets/>                                                                                                                                                                             |

## Fact cards (completing the Milky Way)

Checked against the NASA exoplanet catalogue pages (science.nasa.gov) when each level was built.
Values are from each page's summary sentence; where a page's data fields disagree with it, the
card avoids the exact number.

| Planet    | Card says                                                                    | NASA wording                                                                                                                                             | Source                                                  |
| --------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| HR 8799 d | gas giant, ~10 Jupiter masses, found 2008 by imaging, ~101-year orbit, 24 AU | "a gas giant … Its mass is 10 Jupiters, it takes 101.4 years to complete one orbit … and is 24.0 AU from its star … announced in 2008"; method "Imaging" | <https://science.nasa.gov/exoplanet-catalog/hr-8799-d/> |
| HR 8799 c | gas giant, ~10 Jupiter masses, imaged 2008, 38 AU, ~189-year orbit           | "Its mass is 10 Jupiters, it takes 189 years to complete one orbit … and is 38.0 AU from its star … announced in 2008"                                   | <https://science.nasa.gov/exoplanet-catalog/hr-8799-c/> |
| HR 8799 b | outermost of the four, ~7 Jupiter masses, 68 AU, ~466-year orbit             | "Its mass is 7 Jupiters, it takes 465.8 years to complete one orbit … and is 68.0 AU from its star"                                                      | <https://science.nasa.gov/exoplanet-catalog/hr-8799-b/> |

- Gravity for HR 8799 d, c and b stays a **gameplay** value (1.6, 1.5, 1.4): NASA gives masses
  (7–10 Jupiters) and radii (about 1.2 Jupiter), which would mean roughly 12–17 g at the cloud
  tops, far beyond playable. The order (heavier inner giants) is kept.
- "Outermost of the four": b has the largest orbit of HR 8799 b, c, d and e (68 AU vs 38, 24
  and 16.4 AU on the same NASA pages).

| Planet                  | Card says                                                                                                             | NASA wording (summary sentence)                                                                                                                       | Source                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| 55 Cancri b (Galileo)   | gas giant a little lighter than Jupiter; announced 1996, first planet found around the star, by its wobble; 14.7 days | "a gas giant … Its mass is 0.8306 Jupiters, it takes 14.7 days to complete one orbit … Its discovery was announced in 1996"; method "Radial Velocity" | <https://science.nasa.gov/exoplanet-catalog/55-cancri-b/> |
| 55 Cancri c (Brahe)     | gas giant about a sixth of Jupiter's mass (~54 Earths); ~44 days; announced 2004                                      | "Its mass is 0.1714 Jupiters, it takes 44.4 days to complete one orbit … announced in 2004"                                                           | <https://science.nasa.gov/exoplanet-catalog/55-cancri-c/> |
| 55 Cancri f (Harriot)   | gas giant about half Saturn's mass; a year of ~260 days; announced 2007, the fifth planet found                       | "Its mass is 0.141 Jupiters, it takes 259.9 days to complete one orbit … announced in 2007"                                                           | <https://science.nasa.gov/exoplanet-catalog/55-cancri-f/> |
| 55 Cancri d (Lipperhey) | almost 4 Jupiter masses; farthest known planet from its star, ~6 times Earth's distance; well over a decade per orbit | "Its mass is 3.878 Jupiters, it takes 15.3 years to complete one orbit … and is 5.957 AU from its star … announced in 2002"                           | <https://science.nasa.gov/exoplanet-catalog/55-cancri-d/> |

- **Where the NASA pages disagree with themselves**, the cards stay vague. Every one of the four
  pages gives a different orbital distance in its data field than in its summary (b 0.118 vs
  0.1134 AU, c 0.247 vs 0.2373, f 0.802 vs 0.7708, d 5.6 vs 5.957), so no card quotes an exact
  distance; d says "about 6 times" (5.6–5.96 AU). f's period is 259.9 days in the summary and
  260.6 in the field ("about 260 days"); d's is 15.3 years in the summary and 13.1 in the field
  ("well over a decade").
- Arithmetic on the cards: 0.1714 × 317.8 ≈ 54 Earth masses (c); 0.141 Jupiters ≈ 45 Earth masses,
  about half of Saturn's 95 (f); 0.8306 Jupiters is "a little lighter than Jupiter" (b).
- Discovery order (from the same pages): b 1996, d 2002, c and e 2004, f 2007, so b is the first
  and f the fifth. "Farthest known planet": d's orbit (5.6–5.96 AU) is far larger than f's
  (0.77–0.80 AU), the next one out.
- The removed draft claim that Harriot lies in the habitable zone is not on NASA's page, so it is
  not on the card.
- **Names** (Copernicus for the star; Galileo, Brahe, Lipperhey, Janssen, Harriot for b, c, d, e,
  f) are the IAU NameExoWorlds 2015 names, listed on
  <https://www.nameexoworlds.iau.org/2015approved-names>. That page shows its table as an image,
  so the names could not be checked from its text in this pass; it does confirm the spelling
  "Lipperhey" (corrected from "Lippershey" on 15 January 2016).
  **Tried again in part 2 (19 November 2026), still not confirmed from text:** the IAU press release
  (<https://www.iau.org/news/pressreleases/detail/iau1514/>, also without `www`) and the IAU
  naming page and image-detail pages for the result tables (iau1514a, iau1514c) all return "not
  found"; Wikipedia's NameExoWorlds article (a secondary source) only links out to the results;
  NASA's 55 Cancri e page gives no names; the NameExoWorlds list above still shows its table as an
  image. So the names stay as they are (they match the well-known 2015 results) but remain
  **unverified from a text source**: a person should open the image table on the NameExoWorlds
  page to confirm them.

### TRAPPIST-1 c–h (part 2)

Checked against NASA's exoplanet catalogue pages (summary sentence and data fields agree on every
value used) and NASA's TRAPPIST-1 overview, <https://science.nasa.gov/exoplanets/trappist1>.

| Planet       | Card says                                                                                                         | NASA (catalogue page)                                                                                       | Source                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| TRAPPIST-1 c | rocky, a little bigger and heavier than Earth (~1.3 Earth masses); ~2.4 days; announced 2016                      | "Its mass is 1.308 Earths, it takes 2.4 days to complete one orbit … announced in 2016"; radius 1.097 Earth | <https://science.nasa.gov/exoplanet-catalog/trappist-1-c/> |
| TRAPPIST-1 d | small rocky world, ~40% of Earth's mass, a little over three-quarters as wide; 4-day year                         | No summary sentence; fields: mass 0.388 Earths, radius 0.788 Earth, period 4 days, type Terrestrial         | <https://science.nasa.gov/exoplanet-catalog/trappist-1-d/> |
| TRAPPIST-1 e | rocky, a little smaller than Earth, ~70% of its mass; ~6-day year; in the habitable zone                          | "terrestrial … Its mass is 0.692 Earths, it takes 6.1 days"; radius 0.92 Earth                              | <https://science.nasa.gov/exoplanet-catalog/trappist-1-e/> |
| TRAPPIST-1 f | almost exactly Earth's mass and size; ~9.2 days; habitable zone; announced 2017                                   | "Its mass is 1.039 Earths, it takes 9.2 days … announced in 2017"; radius 1.045 Earth                       | <https://science.nasa.gov/exoplanet-catalog/trappist-1-f/> |
| TRAPPIST-1 g | largest of the seven, ~13% wider than Earth; ~12.4-day year; habitable zone                                       | "Its mass is 1.321 Earths, it takes 12.4 days"; radius 1.129 Earth (the largest of b–h on the same pages)   | <https://science.nasa.gov/exoplanet-catalog/trappist-1-g/> |
| TRAPPIST-1 h | outermost and lightest of the seven (~a third of Earth's mass); ~18.8 days; all seven orbits fit inside Mercury's | "Its mass is 0.326 Earths, it takes 18.8 days … 0.06189 AU" (the largest orbit of the seven)                | <https://science.nasa.gov/exoplanet-catalog/trappist-1-h/> |

- Habitable zone (e, f, g): NASA's overview: "Three of the TRAPPIST-1 planets – TRAPPIST-1e, f
  and g – dwell in their star's so-called "habitable zone"" (as of February 2017).
- "All seven orbits would fit inside Mercury's": the same overview: the planets "could easily fit
  inside the orbit of Mercury".
- **Not on any card:** tidal locking. NASA's overview page doesn't state it, so the "night side"
  darkness in e–h is game flavour only. The old draft cards ("most Earth-like … in size and
  density", "may hold large amounts of water or ice", "coldest") were replaced by the supported
  facts above.

### Kepler-90 c–h and i (part 2)

NASA's catalogue pages for Kepler-90 use unhyphenated addresses (`kepler-90c`, …); the
hyphenated ones return "not found". Masses on the pages for b–f are NASA catalogue values; the
NASA Exoplanet Archive's default parameter set (host KOI-351) publishes **no measured mass** for
b–f and i, and measured masses only for g (15 Earths) and h (203 Earths).

| Planet      | Card says                                                                                                                    | NASA                                                                                                                                                                                                                   | Source                                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Kepler-90 c | super-Earth ~1.2 times Earth's width; ~8.7 days; announced 2013                                                              | "super Earth … it takes 8.7 days … announced in 2013"; radius 1.19 Earth                                                                                                                                               | <https://science.nasa.gov/exoplanet-catalog/kepler-90c/>                                                                    |
| Kepler-90 i | found in 2017 with machine learning from Google; Kepler-90 first to tie our eight planets; sizzling hot and rocky, 14.4 days | NASA release 17-098 (14 Dec 2017): "found using machine learning from Google"; "the first to tie with our solar system in number of planets"; "a sizzling hot, rocky planet that orbits its star once every 14.4 days" | <https://www.nasa.gov/news-release/artificial-intelligence-nasa-data-used-to-discover-eighth-planet-circling-distant-star/> |
| Kepler-90 d | Neptune-like, nearly three times Earth's width; year ~60 days                                                                | "Neptune-like … 59.7 days"; radius 0.256 Jupiter (2.87 Earth; archive 2.87)                                                                                                                                            | <https://science.nasa.gov/exoplanet-catalog/kepler-90d/>                                                                    |
| Kepler-90 e | Neptune-like, ~2.7 times Earth's width; year ~92 days                                                                        | "Neptune-like … 91.9 days"; radius 0.237 Jupiter (2.66 Earth)                                                                                                                                                          | <https://science.nasa.gov/exoplanet-catalog/kepler-90e/>                                                                    |
| Kepler-90 f | Neptune-like, nearly three times Earth's width; ~125 days; a little farther out than Mercury                                 | "Neptune-like … 124.9 days … 0.48 AU" (Mercury: 0.39 AU); radius 0.257 Jupiter (2.88 Earth)                                                                                                                            | <https://science.nasa.gov/exoplanet-catalog/kepler-90f/>                                                                    |
| Kepler-90 g | big planet about two-thirds as wide as Jupiter; ~210 days; about Venus's distance                                            | radius field 0.689 Jupiter; period 210.6 (summary) / 210.7 (field) days; 0.71 AU (Venus: 0.72 AU)                                                                                                                      | <https://science.nasa.gov/exoplanet-catalog/kepler-90g/>                                                                    |
| Kepler-90 h | gas giant about as wide as Jupiter, outermost of eight; ~332 days; at a similar distance as Earth from the Sun               | "gas giant … 331.6 days"; radius 1.004 Jupiter; release 17-098: "orbits at a similar distance to its star as Earth does to the Sun"                                                                                    | <https://science.nasa.gov/exoplanet-catalog/kepler-90h/>                                                                    |

- **Conflicts avoided.** Kepler-90 g's page calls it a "gas giant" of "0.8 Jupiters" in its summary
  but "Neptune-like" with "15 Earths" in its fields, so the card names neither its type nor its
  mass. Kepler-90 h's summary gives "1.2 Jupiters" and "1.01 AU" but its fields give 0.639 Jupiters
  and 0.971 AU, so the card quotes neither (it uses NASA's own release wording for the distance).
- Kepler-90 b's card is unchanged (checked in Phase 5); its page now also lists 2.27 Earth masses.
- The old draft cards ("small, hot world", "a sub-Neptune", "puffy gas giant with an unusually low
  density", "Jupiter-sized giant") were replaced; "unusually low density" can't be supported while
  NASA's two masses for g disagree.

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

| Planet       | Data (NASA)                                                                                                          | Multiplier                                                    | Source                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------- |
| 55 Cancri e  | 7.99 Earth masses, 1.875 Earth radii → 7.99 ÷ 1.875² ≈ 2.27 g                                                        | **2.27** (was 2.2)                                            | <https://science.nasa.gov/exoplanet-catalog/55-cancri-e/>      |
| TRAPPIST-1 b | 1.374 Earth masses, 1.116 Earth radii → ≈ 1.10 g                                                                     | 1.1 (unchanged)                                               | <https://science.nasa.gov/exoplanet-catalog/trappist-1-b/>     |
| HR 8799 e    | 10 Jupiter masses, 1.17 Jupiter radii (a gas giant; the real value would be about 17 g)                              | 1.6, marked `gameplay`                                        | <https://science.nasa.gov/exoplanet-catalog/hr-8799-e/>        |
| Kepler-90 b  | radius 1.31 Earth radii, **no mass published**                                                                       | 1.3, marked `gameplay`                                        | <https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-90> |
| TRAPPIST-1 c | 1.308 Earth masses, 1.097 Earth radii → ≈ 1.09 g                                                                     | 1.09, `estimated` (unchanged)                                 | <https://science.nasa.gov/exoplanet-catalog/trappist-1-c/>     |
| TRAPPIST-1 d | 0.388 Earth masses, 0.788 Earth radii → ≈ 0.62 g                                                                     | 0.62, `estimated` (unchanged)                                 | <https://science.nasa.gov/exoplanet-catalog/trappist-1-d/>     |
| TRAPPIST-1 e | 0.692 Earth masses, 0.92 Earth radii → ≈ 0.82 g                                                                      | 0.82, `estimated` (unchanged)                                 | <https://science.nasa.gov/exoplanet-catalog/trappist-1-e/>     |
| TRAPPIST-1 f | 1.039 Earth masses, 1.045 Earth radii → ≈ 0.95 g                                                                     | **0.95**, `estimated` (was 0.85)                              | <https://science.nasa.gov/exoplanet-catalog/trappist-1-f/>     |
| TRAPPIST-1 g | 1.321 Earth masses, 1.129 Earth radii → ≈ 1.04 g                                                                     | **1.04**, `estimated` (was 0.87)                              | <https://science.nasa.gov/exoplanet-catalog/trappist-1-g/>     |
| TRAPPIST-1 h | 0.326 Earth masses, 0.755 Earth radii → ≈ 0.57 g                                                                     | 0.57, `estimated` (unchanged)                                 | <https://science.nasa.gov/exoplanet-catalog/trappist-1-h/>     |
| Kepler-90 b  | 2.27 Earth masses (NASA page), 1.31 Earth radii → ≈ 1.32 g                                                           | **1.32**, `estimated` (was 1.3 `gameplay`)                    | <https://science.nasa.gov/exoplanet-catalog/kepler-90b/>       |
| Kepler-90 c  | 1.81 Earth masses, 1.19 Earth radii → ≈ 1.28 g                                                                       | **1.28**, `estimated`                                         | <https://science.nasa.gov/exoplanet-catalog/kepler-90c/>       |
| Kepler-90 i  | 2.3 Earth masses, 1.32 Earth radii → ≈ 1.32 g                                                                        | **1.32**, `estimated`                                         | <https://science.nasa.gov/exoplanet-catalog/kepler-90-i/>      |
| Kepler-90 d  | 8.6 Earth masses, 2.87 Earth radii → ≈ 1.04 g                                                                        | **1.04**, `estimated`                                         | <https://science.nasa.gov/exoplanet-catalog/kepler-90d/>       |
| Kepler-90 e  | 7.56 Earth masses, 2.66 Earth radii → ≈ 1.07 g                                                                       | **1.07**, `estimated`                                         | <https://science.nasa.gov/exoplanet-catalog/kepler-90e/>       |
| Kepler-90 f  | 8.65 Earth masses, 2.88 Earth radii → ≈ 1.04 g                                                                       | **1.04**, `estimated`                                         | <https://science.nasa.gov/exoplanet-catalog/kepler-90f/>       |
| Kepler-90 g  | two masses on one page (0.8 Jupiters / 15 Earths); the archive's measured 15 Earths with 7.72 Earth radii → ≈ 0.25 g | 0.38, marked `gameplay` (clamped to the lightest in the game) | <https://science.nasa.gov/exoplanet-catalog/kepler-90g/>       |
| Kepler-90 h  | archive's measured 203 Earth masses (= the page's 0.639-Jupiter field), 11.25 Earth radii → ≈ 1.60 g                 | **1.6**, `estimated` (was 2.4 `gameplay`)                     | <https://exoplanetarchive.ipac.caltech.edu/overview/Kepler-90> |
| 55 Cancri b  | 0.8306 Jupiter masses (264 Earths), radius 1.24 Jupiter (13.9 Earths, NASA estimate) → 264 ÷ 13.9² ≈ 1.37 g          | **1.37**, `estimated` (was 1.3 draft)                         | <https://science.nasa.gov/exoplanet-catalog/55-cancri-b/>      |
| 55 Cancri c  | 0.1714 Jupiter masses (54.5 Earths), radius 0.76 Jupiter (8.52 Earths, estimate) → ≈ 0.75 g                          | **0.75**, `estimated` (was 1.0 draft)                         | <https://science.nasa.gov/exoplanet-catalog/55-cancri-c/>      |
| 55 Cancri f  | 0.141 Jupiter masses (44.8 Earths), radius 0.677 Jupiter (7.59 Earths, estimate) → ≈ 0.78 g                          | **0.78**, `estimated` (was 1.0 draft)                         | <https://science.nasa.gov/exoplanet-catalog/55-cancri-f/>      |
| 55 Cancri d  | 3.878 Jupiter masses (1,233 Earths), radius 1.16 Jupiter (13.0 Earths, estimate) → ≈ 7.3 g                           | 2.0, marked `gameplay`                                        | <https://science.nasa.gov/exoplanet-catalog/55-cancri-d/>      |

The 55 Cancri giants use NASA's masses with its **estimated** radii (the pages label the radius
"estimate": none of these planets has been seen to transit), the same mass ÷ radius² method as
55 Cancri e, with 1 Jupiter mass = 317.83 Earth masses and 1 Jupiter radius = 11.21 Earth radii.
For gas giants this is gravity at the estimated cloud-top radius. 55 Cancri d would be about 7.3 g,
far beyond playable, so it keeps a heavy-but-flyable **gameplay** 2.0 (it is still the heaviest
of the system, as in reality).

The HR 8799 giants, 55 Cancri d and Kepler-90 g keep chosen gameplay values (`gravitySource:
'gameplay'` in the catalogue): a real value would make the level unplayable (HR 8799, 55 Cancri d)
or NASA's own numbers disagree (Kepler-90 g). **These numbers are gameplay values, not
measurements**, and the level intro screen labels them "(gameplay value)". Kepler-90 b now uses
NASA's catalogue mass (1.32 g, `estimated`); Kepler-90 h uses the archive's measured mass.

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
