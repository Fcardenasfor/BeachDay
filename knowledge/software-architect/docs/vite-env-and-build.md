# Vite: env variables, modes, build targets

Sources (retrieved 2026-12-13 from the official vitejs/vite repo):
- https://vite.dev/guide/env-and-mode
- https://vite.dev/guide/build

## Env variables (copied)
- "Vite exposes certain constants under the special `import.meta.env` object. These constants are defined as global variables during dev and statically replaced at build time".
- Built-ins: `MODE`, `BASE_URL`, `PROD`, `DEV`, `SSR`.
- "Variables prefixed with `VITE_` will be exposed in client-side source code after Vite bundling. To prevent accidentally leaking env variables to the client, avoid using this prefix."
- "**`VITE_*` variables should _not_ contain sensitive information such as API keys.** The values of these variables are bundled into your source code at build time."
- Values are strings ("`VITE_SOME_KEY` is a number but returns a string when parsed").

## Build targets (copied)
- The default production bundle targets Baseline Widely Available: **Chrome ≥111, Edge ≥111, Firefox ≥114, Safari ≥16.4**.
- `build.target` can lower this, but "the lowest target is `es2015`", and Vite still needs native ESM dynamic import.

## Architecture consequences
- **Safari ≥16.4 matches our iOS floor:** iOS 16.4 is also when Home Screen web apps gained Web Push and third-party-browser install (WebKit). Keep the default target and state the support policy as "iOS/iPadOS 16.4+, current Chrome/Samsung on Android".
- The browser bundle may read only non-secret config (`VITE_APP_VERSION`, say). All keys stay in Netlify Functions (D1, D5). A CI check greps `dist/` for key patterns (security-engineer).
