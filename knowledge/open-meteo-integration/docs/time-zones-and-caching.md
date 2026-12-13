# Time zones, timestamps and caching

Sources:
- https://open-meteo.com/en/docs: the `timezone` and `timeformat` parameters, the response fields and the model update table.
- https://open-meteo.com/en/terms: the rate limits.
- https://open-meteo.com/en/docs/marine-weather-api: the marine data-set update frequency.

All retrieved 2026-12-13.

## Time zones (copied)
- `timezone` (default `GMT`): "The requested timezone's UTC offset at request time is returned as utc_offset_seconds and used for ISO 8601 timestamps and daily boundaries throughout the response. **Daylight saving time (DST) changes within the requested range are ignored.** For DST-aware local times, request timeformat=unixtime and convert using the returned timezone in your application."
- `utc_offset_seconds`: "resolved at request time and fixed throughout the response, including across daylight saving time transitions."
- `timeformat=iso8601` timestamps look like `"2026-12-13T09:00"`: local wall-clock time with **no offset in the string**. Combine them with `utc_offset_seconds`.

### What this means for Beach Day
- Always send `timezone=America/New_York`. Daily rows (sunrise and sunset, `daily.time`) then follow local days.
- **DST edge:** a 7-day request made the week DST starts or ends will be one hour off after the change. Either request `timeformat=unixtime` and format with `Intl.DateTimeFormat(..., { timeZone: "America/New_York" })`, or accept the 1-hour shift and recompute on the next refresh. US DST changes on the second Sunday of March and the first Sunday of November.
- To turn an ISO local string into an absolute instant: `Date.UTC(y, m-1, d, hh, mm) - utc_offset_seconds * 1000`. [`../examples/02-parse-and-merge.ts`](../examples/02-parse-and-merge.ts) does this.

## Freshness and caching (derived from the docs)
| Fact from the docs | Caching consequence |
| --- | --- |
| GFS/RRFS update "Every hour", ECMWF "Every 6 hours" | Re-fetching a beach more than about every 30–60 min returns the same forecast. |
| Marine wave models update "Every 6 hours" | Marine can be cached at least as long as the weather. |
| Free limits are per IP: 600/min, 5,000/h, 10,000/day, 300,000/month | One visitor checking 10 beaches uses 20 calls. That is fine as long as we don't poll. |
| `generationtime_ms` is server timing only | The response has no "valid until" field. Record our own `fetchedAt`. |

Beach Day policy (agreed with `pwa-mobile-engineer`):
1. The service worker uses **network-first with about a 4 s timeout, falling back to the last cached response**.
2. The UI shows "Updated N min ago" from our own `fetchedAt` and an offline badge.
3. Refresh a beach only if its cache is older than 30 minutes, or when the user pulls to refresh.
4. Never cache error responses (`error: true` or HTTP status not OK).

[`../examples/03-network-first-cache.ts`](../examples/03-network-first-cache.ts) runs this policy against a fake network.
