# Monthly update

The commands work on Manhattan (`data`). For Brooklyn (`data/brooklyn`) and Queens (`data/queens`), add `--borough brooklyn` or `--borough queens` to each of them, for example `npm run data:build -- --source <blocks> --borough brooklyn`. Each borough has its own folder with block files. `data:verify` always checks all, and the list of chains in `data/chains.json` is shared.

`<blocks>` is the folder with the block files (`INDEX.md` and one file for each block) after they were refreshed.

1. **Positions of new places** (city permits and the city geocoder; known places are kept):

   ```sh
   npm run data:locate -- --source <blocks>
   ```

2. **Build**:

   ```sh
   npm run data:build -- --source <blocks>
   ```

   It prints added, retired and changed places. It stops when
   - a place has a new name at the same address. If it is the same business, change the name in `data/place-ids.json`, so that the id and the notes of users stay. If not, add `--accept-new`;
   - the number of places changes by more than 10%. Add `--accept-new` if this is correct.

3. **Websites of new places**:

   ```sh
   npm run data:websites -- --source <blocks> --overture <file>
   npm run data:check-links
   ```

   - The Overture file is optional, see below.
   - `data:check-links` lists dead, moved and taken over addresses. "Blocked" means only that the site refuses scripts.
   - Corrections go to `data/websites.manual.json`, which always wins. `"url": null` means "has no website".
   - Look for websites of new specialty and regular coffee shops by hand. Then build again (step 2).

4. **Walking distances**, once for all boroughs, after the last of them was built:

   ```sh
   npm run data:walks
   ```

   It adds up residents, jobs, subway riders and coffee shops within 400 m of each block and writes `walks.json` of every borough. A test fails when this step was forgotten.

5. **Check and publish**:

   ```sh
   npm run data:verify && npm test
   git diff --stat data
   ```

   Commit `data` and push to `master`. The date in the menu changes only when the data changed.
   If everything was checked and nothing changed, `npm run data:touch` sets the date.

   Some tests contain totals of the real data (for example 1195 blocks in Manhattan, 1431 in Brooklyn, 525 in Queens, or 296 specialty shops). Update them when the change is correct.

## Socio-economic figures

```sh
npm run data:stats
```

It takes about half a minute and writes `data/stats.json` and the update date. Run `npm run data:walks` afterwards. Run it after blocks were added or got another shape, and when a source has a newer period. The periods are in `PERIODS` in `scripts/find-stats.ts`; change the years in the texts `sources.*` together with them.

| Figure                   | Source                                       | New data                 |
| ------------------------ | -------------------------------------------- | ------------------------ |
| Income, rent, age        | Census, American Community Survey            | December or January      |
| Residents                | Census 2020                                  | after the census of 2030 |
| Jobs                     | Census, LODES                                | once a year              |
| Empty storefronts        | City, Storefronts Reported Vacant or Not     | once a year              |
| Condo prices             | City, rolling and annualized sales, tax roll | every month              |
| Subway riders            | MTA, hourly ridership                        | every week               |
| Pedestrians (few blocks) | City, bi-annual counts                       | May and October          |

Hotels are not collected: remove them from the block files before the import.

## Overture file

With Python and `pip install duckdb`, and a current [release](https://docs.overturemaps.org/release/latest/):

```python
import duckdb
db = duckdb.connect()
db.execute("install httpfs; load httpfs; set s3_region='us-west-2'")
db.execute("""
copy (
  select names.primary as name, websites, addresses[1].freeform as address, confidence,
         sources[1].dataset as src,
         (bbox.xmin + bbox.xmax) / 2 as lon, (bbox.ymin + bbox.ymax) / 2 as lat
  from read_parquet('s3://overturemaps-us-west-2/release/<release>/theme=places/type=place/*')
  where bbox.xmin between -74.0205 and -73.9060 and bbox.ymin between 40.6995 and 40.8805
    and websites is not null
    -- Brooklyn: xmin between -74.0450 and -73.8900 and ymin between 40.6050 and 40.7400
    -- Queens:   xmin between -73.9700 and -73.8800 and ymin between 40.6850 and 40.7950
) to 'overture.ndjson' (format json)
""")
```

Do not commit this file.
