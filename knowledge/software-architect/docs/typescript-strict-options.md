# TypeScript compiler options we require

Sources (retrieved 2026-12-13 from microsoft/TypeScript-Website, tsconfig reference):
- https://www.typescriptlang.org/tsconfig/#strict
- https://www.typescriptlang.org/tsconfig/#noUncheckedIndexedAccess
- https://www.typescriptlang.org/tsconfig/#exactOptionalPropertyTypes
- https://www.typescriptlang.org/tsconfig/#verbatimModuleSyntax

| Option | What the reference says | Why Beach Day wants it |
| --- | --- | --- |
| `strict` | "enables a wide range of type checking behavior that results in stronger guarantees of program correctness ... equivalent to enabling all of the *strict mode family* options". "Future versions of TypeScript may introduce additional stricter checking under this flag". | Baseline. Pin the TypeScript version so upgrades are deliberate. |
| `noUncheckedIndexedAccess` | Index-signature and array element reads include `undefined` in their type. | Open-Meteo hourly arrays: `hourly.wave_height[i]` really can be missing. This forces the null handling the scorer needs. |
| `exactOptionalPropertyTypes` | `prop?: T` means "absent", and assigning `undefined` explicitly is an error unless the type says `\| undefined`. | Distinguishes "no marine data" from "marine data is undefined" in shared types. |
| `verbatimModuleSyntax` | Turns off import elision. Type-only imports must say `import type`, and "anything that's imported without the `type` modifier is kept". | Predictable output for esbuild (Netlify) and Vite; no accidental runtime imports from type-only modules. |

## Baseline tsconfig (shared by `src/`, `netlify/functions/`, `tests/`)
```json
{
  "compilerOptions": {
    "target": "ES2023", "module": "ESNext", "moduleResolution": "Bundler",
    "strict": true, "noUncheckedIndexedAccess": true, "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true, "isolatedModules": true, "noEmit": true, "skipLibCheck": true
  }
}
```
`../examples/02-shared-types/` compiles against exactly these options.
