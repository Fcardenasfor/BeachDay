# OWASP Password Storage: the console password (SUPERSEDED by D6)

> **Superseded by D6 (2026-12-13).** The console password gate is not built. Supabase Auth stores and checks passwords. Kept for history and for the OWASP facts only. Current design: `docs/security/threat-model.md`, `docs/04-agent-console.md` §4.2.

Source: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html (retrieved 2026-12-13).

## Recommendations (copied, in OWASP's order)
- "Use **Argon2id** with a minimum configuration of 19 MiB of memory, an iteration count of 2, and 1 degree of parallelism."
- "If Argon2id is not available, use **scrypt** with a minimum CPU/memory cost parameter of (2^17), a minimum block size of 8 (1024 bytes), and a parallelization parameter of 1."
- "For legacy systems using bcrypt, use a work factor of 10 or more and with a password limit of 72 bytes."
- "If FIPS-140 compliance is required, use PBKDF2 with a work factor of 600,000 or more and set with an internal hash function of HMAC-SHA-256."
- "Consider using a pepper to provide additional defense in depth (though alone, it provides no additional secure characteristics)."
- A salt is "a unique, randomly generated string that is added to each password". A pepper "should not be stored along with the generated hash".
- Work factor: "There is no golden rule for the ideal work factor". It "can be increased over time", usually by re-hashing at next login.

## Beach Day decision (superseded by D6)
- Node has `crypto.scrypt` built in and no built-in Argon2id. Netlify Functions run Node, and adding a native Argon2 module adds bundling risk, so **use scrypt with N = 2^17, r = 8, p = 1** (OWASP's stated minimum).
- Memory is 128 × N × r = 128 MiB. Node's default `maxmem` is 32 MiB, so pass `maxmem: 256 * 1024 * 1024`. Netlify functions default to 1024 MB of memory (docs/03), so this fits.
- Store `scrypt$N$r$p$saltB64$hashB64` in the env var `CONSOLE_PASSWORD_HASH`, never the password itself.
- Compare with `crypto.timingSafeEqual`.
- [`../examples/superseded/01-password-hash.test.ts`](../examples/superseded/01-password-hash.test.ts) runs this (kept for history).
