# tableaumakeovermonday

Bespoke interactive data apps for Tableau Makeover Monday, hosted on GitHub Pages and embedded in Tableau dashboards.

## Weeks

Each week lives in its own folder, `weeks/<YYYY-MM-DD>-<slug>/`.

- **2026-12-28** · [The Flames That Went Still](https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-28-measles/): measles in the US from 1928 to 2022, told as a TV news report where every state is a row of fire that goes still after the 1963 vaccine (`weeks/2026-12-28-measles/`)
- **2026-12-21** · [78 Gifts on the Tree: The Twelve Days of Christmas, Priced for 2026](https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-21-twelve-days-christmas/): the PNC Christmas Price Index as a tree of 78 gift ornaments, each a picture of its gift sized by price (`weeks/2026-12-21-twelve-days-christmas/`)
- **2026-12-14** · [The Start Line: 5,002 Promises for a New Year](https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-14-new-year-resolutions/): New Year's resolutions tweeted across the US, a movie-trailer of glowing grains filling 2015 (`weeks/2026-12-14-new-year-resolutions/`)
- **2026-12-07** · [The Integrity Exchange: Corruption Perceptions Index 2020](https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-corruption-perceptions/): challenge build of NEHA's first Tableau Public viz, 180 countries on one trading board (`weeks/2026-12-07-corruption-perceptions/`)
- **2026-12-07** · [Grounded & Delayed: Four Days of Global Flight Disruptions](https://neha221.github.io/tableaumakeovermonday/weeks/2026-12-07-flight-delays/): flight delays and cancellations around the US ground stop, 11–14 November 2026 (`weeks/2026-12-07-flight-delays/`)
- **2026-11-30** · [The Ones We Lost Along the Way](https://neha221.github.io/tableaumakeovermonday/weeks/2026-11-30-himalaya-deaths/): lives lost on Nepal Himalayan expeditions, 1905–2019 (`weeks/2026-11-30-himalaya-deaths/`)

## How each week is built

- [CLAUDE.md](CLAUDE.md): what we built, what worked, what didn't, and repo conventions.
- [SKILLS.md](SKILLS.md): design system (one hue per week, shown in shades), interactivity, storytelling, voice, Tableau embedding and accessibility.
- [`template/`](template/): a working starter app for a new dataset.
- [`.claude/agents/makeover-builder.md`](.claude/agents/makeover-builder.md): an agent that turns a new weekly dataset into an app following the guide.
