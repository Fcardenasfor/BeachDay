# Netlify rate limiting (code-based rules)

Source: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/ (retrieved 2026-12-13).

- "Basic functionality is available on all plans." "Customers in all plans can programmatically apply limits to specific functions, edge functions, or redirects, by adding rules in code." UI rules are Enterprise with High-Performance Edge only.
- Exceeding a limit can "Block the request (returns HTTP status `429`)" or rewrite.
- "Rate limiting is applied after DDoS protection, firewall traffic rules, and WAF rules."
- Aggregation: per domain + IP (each visitor limited), or per domain.
- Function config example from the page: `windowLimit: 100, windowSize: 60` per IP. `windowSize` "in seconds. Maximum is 180."
- Code-based rules take precedence over UI rules.

## From docs/03
Enforcement may lag up to about 10 s after a client crosses the threshold, so keep an application-level counter in Blobs for the Claude budget too.

## Beach Day limits
| Endpoint | Rule |
| --- | --- |
| `/api/login` | 5 per 60 s per IP+domain (slows password guessing; scrypt adds ~0.3 s each) |
| `/api/chat` | 20 per 60 s per IP+domain, plus a daily token budget in Blobs |
| `/api/approve` | 10 per 60 s |
