# Tachbu-Rabbi / תחבו־רבי

Open-source, browser-based scheduled public transport planner for Israel. MIT-licensed application code. Third-party maps, Leaflet and Ministry data retain their own terms.

## Run

Python 3.10+ and a modern browser with Web Workers and DecompressionStream are required. No npm dependencies or API keys.

```sh
python3 prepare.py
python3 -m http.server 8765 --directory dist
```

Open http://localhost:8765. The preparation script downloads the official national GTFS if `data/israel.zip` is absent. To refresh, remove that cached ZIP, rerun the script, and redeploy `dist`. Refresh daily in production. The published build is a snapshot, not an automatically updating feed. Browser downloads approximately 22 MB initially; processing uses appreciable memory, especially on older phones.

## Features

National stops and lines; English/Hebrew station search, station numbers, explicit address lookup with a nearby-stop chooser, line variants and stop lists, station and line favorites, resumable step-by-step guidance; departure and arrive-by planning; configurable arrival cushion; 0–2 transfers; approximate walking connections; departure boards; local saved trips; interactive OSM map.

Routing scans active trips over bounded boarding rounds, observes pickup/drop-off restrictions and service calendars, and applies a 2-minute transfer allowance in addition to walking. It returns an earliest-arrival or latest-departure candidate for each boarding limit, rather than an exhaustive collection of alternatives. Tests cover real feed routing, arrival buffers, service-date exclusion, and transfer limits.

## Current limits

Stop-to-stop routing, not arbitrary street addresses. English interface with Hebrew stop names. Walking distance is estimated with a 1.35 allowance over straight-line distance and 1.15 m/s speed; it does not check sidewalks, accessibility or crossings. Map route lines join stop coordinates, not exact route shapes. Journeys search the selected GTFS service day; previous service-day trips after midnight are not included. No live routing, disruption feed, fares, ticketing, notifications, or accessibility routing. Timetable data can change; a buffer is not a reliability guarantee. Full Hebrew interface and street-level walking navigation remain future work.

## Bus estimates

Run `node live/preview.mjs` with Node 22+ to serve the app and snapshot relay together. Pass a LAN address as the first argument for phone testing. For Pages, deploy `live/relay.mjs` as a Worker and set the open-bus-snapshot meta value to its HTTPS /snapshot URL before publishing. With no relay the hosted app uses schedules. A configured live-arrivals-endpoint takes precedence for official SIRI.

The stop board uses Hasadna Open Bus snapshots. It matches each unique route and origin departure to GTFS, estimates progress between stops using shape distance, and blends observed pace with scheduled travel time. Only buses with reports up to three minutes old and predictions within 20 minutes qualify. Journey planning and line timetables use scheduled times.

Run `node test-estimates.cjs` for regression checks. Append chronological .br snapshot paths from one service day covered by the timetable to replay a sample. The comparison uses interpolated distance crossings, not verified door openings. Each bus contributes at most one prediction 4–10 minutes out. Later reports must bracket that stop within 90 seconds. Missing crossings are excluded.

## Checks

```sh
node --check dist/app.js
node --check dist/router.js
node test-router.cjs
```

Data: https://gtfs.mot.gov.il/gtfsfiles/israel-public-transportation.zip
Leaflet 1.9.4: https://leafletjs.com (BSD-2-Clause)
Map tiles: https://www.openstreetmap.org/copyright

## Map perspectives

The street map uses OpenFreeMap Positron vector tiles with Leaflet transit overlays. Near me centers the map on the rider’s location.

### Place search data

Map and planner suggestions combine the Ministry’s GTFS localities with populated places and alternate names from [GeoNames](https://www.geonames.org/), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). To refresh the additional index, download [IL.zip](https://download.geonames.org/export/dump/IL.zip) and run `python3 build-places.py /path/to/IL.zip`. The builder adds a local alias record for Ramat Beit Shemesh Alef and uses its Nahal Dolev area for nearby transit stops.

## Publish a phone build

GitHub Pages publishes the `docs` directory on `main`. Stage new project files, then run `python3 publish.py "Describe the tested change"` from the repository. It versions the browser assets, regenerates the source download, commits tracked edits and pushes to GitHub. Run without a message to prepare a build for local testing. The permanent phone link is https://shalmoni.github.io/Tacburabbi/.
