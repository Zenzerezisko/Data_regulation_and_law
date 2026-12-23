# Access control: two options

**Problem.** The API has no authentication. `GET /api/assessments` lists every saved assessment and `GET /api/assessments/{id}` returns any of them, so anyone with the site link can read all saved data. The site currently shows a "Demo: do not enter real personal data" notice. That is a warning, not a fix.

Both options below keep all access checks in FastAPI. Hiding things in the frontend is not access control.

## Option A: user accounts with a managed identity provider

Users sign in through a hosted provider (e.g. Auth0, Clerk, Microsoft Entra ID or Supabase Auth). Each assessment belongs to the user who created it.

- **Backend:** add an `owner_id` column to `assessments`. Add a FastAPI dependency that verifies the provider's signed token (JWT) on every request. `create` stores the owner; `list` and `get` only return the caller's own rows (a missing row and someone else's row both return 404, so IDs cannot be probed).
- **Frontend:** a sign-in page using the provider's SDK; send the token as `Authorization: Bearer …` (CORS already allows this header).
- **Existing data:** current rows have no owner. Assign them to an admin account, or keep them readable only by admins.
- **Pros:** real per-person separation; audit trail of who created what; passwords, MFA and resets are handled by the provider; teams and roles can be added later.
- **Cons:** most work (about 2-3 days with tests); an external service, possibly with a cost; user accounts are personal data themselves, so the provider needs a DPA and the privacy notice must cover it.
- **Best when:** more than one person or organisation will use the tool for real.

## Option B: one shared access key and private share links

The whole site sits behind a single secret, and individual results can be shared with an unguessable link.

- **Backend:** a `ACCESS_KEY` environment variable. A FastAPI dependency rejects requests without it (sent in a header, or exchanged once for an HTTP-only session cookie). Add a random `share_token` (e.g. 32 bytes from `secrets.token_urlsafe`) per assessment, and a read-only route `/api/shared/{token}` that returns only that one result.
- **Alternative with no code:** turn on Vercel Deployment Protection (password or Vercel login) for the whole deployment.
- **Pros:** small change (about half a day); no external identity provider; good enough for a single owner or a demo shown in interviews.
- **Cons:** everyone with the key sees everything; no record of who did what; the key must be rotated if it leaks; not suitable for several clients' data.
- **Best when:** it stays a personal portfolio tool used by one person.

## Recommendation

For a portfolio project, **Option B** now (it closes the open list quickly), and design the `owner_id` column so that **Option A** can follow without a data migration if the tool is ever used by more than one person.
