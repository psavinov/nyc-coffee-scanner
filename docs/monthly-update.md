# Monthly update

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

4. **Check and publish**:

   ```sh
   npm run data:verify && npm test
   git diff --stat data
   ```

   Commit `data` and push to `master`. The date in the menu changes only when the data changed.
   If everything was checked and nothing changed, `npm run data:touch` sets the date.

   Some tests contain totals of the real data (for example 1184 blocks or 296 specialty shops). Update them when the change is correct.

## Income, once a year

The US Census Bureau publishes a new five-year survey every December or January. Then change `YEAR` in `scripts/find-income.ts` and the years in the texts `sources.acs`, and run

```sh
npm run data:income
```

and build again (step 2). Do the same without changing the year when blocks are added or get another shape.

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
) to 'overture.ndjson' (format json)
""")
```

Do not commit this file.
