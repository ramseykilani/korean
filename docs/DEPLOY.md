# Put it on Cloudflare

Static files on Cloudflare Pages, one Pages Function for `/api`, and one KV namespace. Google handles sign-in. All of it fits the free plans at a few people's use.

Until every part below is in place the app still runs, with recorded voices, lessons and progress in the browser. Sign-in and live features simply stay off.

## Once

1. **Project.** `npx wrangler pages project create korean --production-branch main`
2. **Storage.** Create a KV namespace and bind it to the project's production environment as `KOREAN`.
3. **Google.** In Google Cloud → Google Auth Platform, set up the consent screen (External), then create an OAuth client of type *Web application*. Its one redirect URI is `https://YOUR-ADDRESS/api/auth/callback`. Publish the consent screen, or add each person as a test user. The app asks only for `openid email`, which needs no review by Google.
4. **Settings**, under the Pages project's *Variables and secrets*, for production only.

| Name | Kind | Value |
|---|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | secret | from step 3 |
| `SESSION_SECRET` | secret | 32 or more random characters. Changing it signs everyone out |
| `ALLOWED_EMAILS` | secret | who may sign in, separated by commas |
| `LLM_API_KEY` | secret | the model provider's key |
| `LLM_PROVIDER`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_EFFORT`, `LLM_PRICE_IN`, `LLM_PRICE_OUT` | text | as in [.env.example](../.env.example) |
| `MONTHLY_BUDGET_USD` | text | `10`, for everyone together |

Set the compatibility date to 2026-12-01 or later. No compatibility flags are needed.

## Each time

```bash
npm run deploy
```

New settings take effect with the next deployment. Then, to run the scenarios that need no account against the real address:

```bash
E2E_URL=https://YOUR-ADDRESS npm run e2e
```

## At a path on a site you already have

[router/index.ts](../router/index.ts) is a small Worker that puts the app at an address like `https://example.com/korean/` and leaves the rest of the site alone.

1. Set `APP_URL` on the Pages project to that address, with its closing slash, and deploy. Sign-in then starts and ends there, and Google's redirect URI becomes `https://example.com/korean/api/auth/callback`.
2. Deploy the router with a small `wrangler.jsonc` kept outside the repo. `vars` holds `TARGET` (the Pages address) and `PREFIX` (`/korean`, lower case). `routes` holds the host with `/korean`, `/korean/*`, and the same two spelled `/Korean`. This needs a token with *Workers Scripts: Edit* and *Workers Routes: Edit*.

Progress saved without an account belongs to one address. To carry it to another, download a backup under You and restore it there.

## Invite someone

Add their Google address to the KV key `allowed-emails`: one per line, or separated by commas. It works within about a minute, with no deployment. Removing it ends their access just as quickly. `ALLOWED_EMAILS` does the same job but needs a deployment.

## How it behaves

- **Who's who.** A signed, HttpOnly cookie holds Google's account number and address for 30 days, and renews with use. The guest list is checked on every request.
- **Records** are filed under Google's account number, never an address. A tab left open by one person can't read or write as the next. If two devices drift apart, their evidence is combined; an erase or a restore wins over anything older.
- **The browser keeps its own copy**, so a lost connection or an expired sign-in never stops anyone. Signing out clears it once it's safely in the account.
- **Models** are never sent an address, account number or cookie. If someone types their own address, it's removed.
- **The monthly limit** is one total for everyone. KV has no atomic add, so each running copy of the function writes its own subtotal and the month is their sum. Copies learn of each other's spending within about a minute, so the limit can be overshot by whatever is asked in that minute: cents, at most. If a total can't be saved, live features stop until it can. A cap at the provider is still a sensible second lock.
- **Free KV allows 1,000 writes a day.** An hour of practice uses up to about 120, plus one for each live reply. Past that, progress stays in the browser and catches up the next day, and live features pause.
