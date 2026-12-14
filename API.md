# Research drafts API

The deployed client uses same-origin JSON under `/api/ideas`. Use HTTPS. Never send passwords in query strings. Do not log request bodies, account headers or tickets.

| Method | Path | Contract |
| --- | --- | --- |
| POST | `/unlock` | Same-origin JSON with a `password` string. Returns a short-lived `ticket`. Invalid passwords return 401. Retry throttling can return 429. |
| GET | `/session` | Returns `authenticated`, `user` and `limits`. Authenticated users retain `id` and `display_name`. The additional `kind` field identifies `shared` or `personal` sessions. Include `X-Alpha-Book` with the ticket for a shared session. |
| GET | `/` | List the current owner's `ideas`. |
| GET | `/{id}` | Read one draft and its revision. |
| PUT | `/{id}` | Save a JSON object containing `draft`, `expected_revision` and `mutation_id`. |

For reads and writes to drafts, pass the session's user ID as `X-Idea-Account` and keep sending the ticket for a shared book. A verified legacy session has a separate namespace. The account header alone never authorizes access.

Create a draft with [makeResearchDraft](public/alpha-lab/drafts.mjs). Its ID must match the URL. Start with revision 0. A successful create returns 201 and an edit returns 200. Use the last acknowledged revision on subsequent edits. Retry a lost response with the same mutation ID and identical payload. A new edit needs a new mutation ID. On 409, distinguish account change, mutation reuse and revision conflict before resolving. Preserve local edits.

Draft schema v1 keeps `execution_ready` false. Up to 100 drafts per workspace and 128 KiB per request. Locking clears the in-memory ticket. Browser recovery data may remain. Never store the shared password in the repository.
