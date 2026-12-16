# FoodLens — Email Verification Page

Static callback page for Supabase email confirmation. It verifies signup
links **on any device** (register on phone, confirm on laptop), shows a
branded success/failure state, and offers a resend option with cooldown.

## Files

- `verify/index.html` — the whole page, self-contained (no build step, no
  external requests except the Supabase Auth API).

## 1. Deploy (free, ~2 minutes)

Pick any static host — the folder `web/` is the publish directory.

### Option A — Cloudflare Pages (recommended, free, fast)

1. Go to https://pages.cloudflare.com → **Connect to Git** (or drag & drop).
2. For drag & drop: create a new project → **Upload assets** → select the
   `web/` folder from this repo.
3. Your site is live at `https://<project>.pages.dev`.
   The verify page is at `https://<project>.pages.dev/verify`
   (if you uploaded only `web/`, the URL is `https://<project>.pages.dev/verify`).

### Option B — Netlify Drop (no account needed to start)

1. Go to https://app.netlify.com/drop
2. Drag the `web/` folder onto the page.
3. Site lives at `https://<random-name>.netlify.app`
   → verify page: `https://<random-name>.netlify.app/verify`

### Option C — Vercel / GitHub Pages / Surge.sh

Any static host works the same way: publish the `web/` directory and use
`<your-url>/verify` as the callback URL.

## 2. Configure Supabase

In your Supabase project → **Authentication → URL Configuration**:

- **Site URL:** `https://<your-host>/verify`
- **Redirect URLs** — add both:
  - `https://<your-host>/verify`
  - `foodlens://**`  (for the optional "Open FoodLens" deep link)

## 3. Update the confirmation email template (required for cross-device)

Supabase's default confirmation link uses a PKCE `?code=` that only works
in the browser that signed up. For verify-on-any-device, use the token
hash instead.

Supabase → **Authentication → Email Templates → Confirm signup**, replace
the link href with:

```html
<a href="{{ .SiteURL }}?token_hash={{ .TokenHash }}&type=signup">
  Confirm your email
</a>
```

(`{{ .SiteURL }}` already points at your `/verify` page because of step 2.)

The page also handles the legacy `token`+`type` params, implicit-flow
`#access_token` fragments, Supabase `error`/`error_code` redirects, and
shows a clear message for device-bound `?code=` links with a resend option.

## 4. Page behavior

| Incoming URL | Result |
|---|---|
| `?token_hash=…&type=signup` | POST `/auth/v1/verify` → success only on HTTP 200 |
| `#access_token=…` | validated against `/auth/v1/user` → success on 200 |
| `?error_code=otp_expired` / `access_denied` | "link expired / invalid" + resend form |
| `?code=…` (PKCE) | explains device-binding + resend form |
| already-used token | classified as "already verified" / invalid |
| no params | "No verification link found" + resend form |
| network failure | "Network error" + retry via resend |

Security notes:

- Tokens are scrubbed from the address bar (`history.replaceState`) before
  any API call and are never logged, stored, or sent anywhere except the
  Supabase verify/user endpoints.
- The anon key in the page is public by design; all data access is still
  protected by Row Level Security.
- Resend hits `POST /auth/v1/resend` with a 60 s client cooldown and
  surfaces Supabase 429 rate-limit responses.
- The "Open FoodLens" button uses the `foodlens://` scheme and is only
  shown after successful verification — it never auto-redirects.

## 5. Test it

1. Deploy, set Site URL/Redirect URLs, update the email template.
2. In the app: Profile → Account → Create account with a real email.
3. Open the confirmation email **on your laptop** → page shows
   "Your email has been successfully verified…"
4. Back on the phone → Sign in → data syncs.
