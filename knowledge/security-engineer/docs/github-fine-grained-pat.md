# GitHub fine-grained personal access tokens (decision D5)

Source: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens (retrieved 2026-12-13).

## Facts (copied)
- "GitHub recommends that you use fine-grained personal access tokens instead of personal access tokens (classic) whenever possible."
- "Each token is limited to access resources owned by a single user or organization." "Each token is granted specific, fine-grained permissions".
- Tokens "are tied to the user who generated them and will become inactive if the user loses access to the resource."
- "Treat your access tokens like passwords." "Personal access tokens are like passwords, and they share the same inherent security risks."
- "GitHub automatically removes personal access tokens that haven't been used in a year. ... we highly recommend adding an expiration".
- Creation steps:
  - Repository access: "You should choose the minimal repository access that meets your needs. Tokens always include read-only access to all public repositories on GitHub."
  - Permissions: "You should choose the minimal permissions necessary for your needs. The REST API reference document for each endpoint states whether the endpoint works with fine-grained personal access tokens and states what permissions are required".
- "There is a limit of 50 fine-grained personal access tokens you can create."
- Known gaps include: contributing to repos where the user is an outside collaborator, multiple organizations at once, Packages, the Checks API, and user-owned Projects. None of these affect Beach Day.

## Beach Day token spec
| Setting | Value |
| --- | --- |
| Resource owner | `fcardenasfor` |
| Repository access | Only select repositories → `beachday` |
| Permissions | Repository → **Contents: Read and write** (Metadata: read is added automatically). Nothing else. |
| Expiration | 90 days; a calendar reminder to rotate |
| Storage | Netlify env var `GITHUB_TOKEN`, marked secret. Never in code, logs, the browser or fixtures |

The Git Data pages for create-a-tree and create-a-commit state "Contents" repository permissions (write), and the contents page states Contents read/write (see agent-console-engineer's notes). The refs page wasn't retrieved in this pass; check its permission line before relying on it.
