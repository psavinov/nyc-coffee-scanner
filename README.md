# 🗽 NYC Coffee Scanner ☕

A map of coffee places in Manhattan, Brooklyn and Queens, block by block.

**https://psavinov.github.io/nyc-coffee-scanner/**

![The map of Manhattan with blocks coloured by the number of coffee places](public/preview.png)

![The same map of Brooklyn](docs/brooklyn.png)

![The same map of Queens](docs/queens.png)

- Three boroughs, chosen at the top of the menu: all of Manhattan with Roosevelt Island; the north and west of Brooklyn, from Greenpoint and Bushwick to Bay Ridge, with Bedford-Stuyvesant, Crown Heights and Park Slope; and the west of Queens: Astoria, Long Island City, Sunnyside and Ridgewood.
- Blocks are coloured by the number of places: 0 or unknown, 1–3, 4–7, 8–12, 13 or more.
- Filters: type of place, neighbourhood, blocks without any coffee places, without specialty coffee, with a subway exit, a bus stop, large offices or shopping malls, and socio-economic figures: income, rent, condo prices, residents, age, jobs, subway riders and empty storefronts.
- A block card with everything within a 5-minute walk: residents, jobs, subway riders and coffee shops.
- A list of blocks that puts the best ones for an idea first: commuter grab-and-go, neighborhood café or office crowd. And a comparison of up to three blocks, also from different boroughs.
- Search by name or address, place cards with a website and a Google Maps link, and private notes that stay in your browser.
- English, Russian and Spanish, by the language of the browser until you choose one; light and dark theme; works on phones and with the keyboard.

## Development

Needs Node 24 or newer.

```sh
npm install
npm run dev            # development server
npm test               # unit and component tests
npm run test:coverage  # the same, and at least 85% of the code must be covered
npm run e2e            # browser tests; first time: npx playwright install
npm run typecheck && npm run lint && npm run format:check
npm run build && npm run check-size
```

| Folder                                           | Content                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| `data`                                           | The data as JSON, with schemas in `data/schema`                   |
| `scripts`                                        | Commands that build and check the data                            |
| `src/data`, `src/logic`                          | Loading, counting, filters and search, without any interface code |
| `src/map`, `src/panel`, `src/place`, `src/notes` | The interface                                                     |
| `src/i18n/locales`                               | All texts. A test checks that every language is complete          |

A push to `master` runs all checks and publishes the site to GitHub Pages.
Once, set _Settings → Pages → Source_ to _GitHub Actions_.

## Data

The data is updated monthly: see [docs/monthly-update.md](docs/monthly-update.md).
The types are a judgement, and "other places with coffee" is an estimate by the kind of place. The Sources window in the application explains this.

## Licences

Code: [MIT](LICENSE). Data: [ODbL 1.0](data/LICENSE.md).
The map comes from [OpenFreeMap](https://openfreemap.org), © OpenMapTiles, data from OpenStreetMap.
