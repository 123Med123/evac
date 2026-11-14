# Evac address test suite

The input covers 40 Indian queries, 25 US queries, and 15 across six other countries. It uses public places, published civic addresses and fictional unit-style queries.

From the parent folder, run with Node 20 or newer:

```sh
EVAC_CONTACT='REPLACE_WITH_PROJECT_EMAIL_OR_HTTPS_CONTACT_PAGE' node scripts/run-address-suite.mjs
```

The default is public Nominatim. Follow its rules for a one-off test from one machine. The script sends one request at a time with at least 1.1 seconds between request starts, caches successful responses and stops after a 403 or 429. For repeated runs, set `EVAC_GEOCODER` to a provider approved for your use. Consult both service policies before use. [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) · [OpenStreetMap API](https://wiki.openstreetmap.org/wiki/API_v0.6)

The CSV records the first result, coordinates, HTTP statuses, timing and counts in a 500 m square. The counts are tagged ways or relations, rather than counts of distinct physical buildings or streets. Review the matched label to catch plausible but wrong results.

A local smoke test covered successful requests, a missing result, building and road counts, and CSV output. The live CSV and ranked ten failures require a run with the project contact.
