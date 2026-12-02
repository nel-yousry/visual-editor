# Website security checklist (reusable)

Source: the 20-item "Website Security Checklist" image NEL sent on Dec 2, 2026. Use it for any website or program. For each project copy the table, mark every item **Yes / No / N/A**, and write down how it was verified. An item is only "Yes" if someone actually checked it. "Not checked" is a valid answer.

Static site on GitHub Pages cannot set HTTP response headers. Items that need headers can only be partly done with `<meta>` tags, or need a different host or a proxy in front (for example Cloudflare). See notes under each item.

| # | Item | What to check | Where it applies |
|---|---|---|---|
| 01 | Secret keys | No API keys, tokens, passwords in code, repo, or history. Search the whole git history, not only the current files. | Every project |
| 02 | .env and /.git | `.env`, `.git/`, backups, `package.json` with secrets are not downloadable from the live URL. Probe the live site for each. | Every project |
| 03 | Rotate keys | Keys have an expiry and a rotation plan. Delete or revoke keys when a project ends. Use the narrowest scope. | Anything with keys or tokens |
| 04 | 2FA | Two-factor on the accounts that control the site: GitHub, hosting, domain, email. | Account owner (cannot be verified by code) |
| 05 | Rate limit | Login, forms and APIs limit repeated requests. | Sites with a server or API |
| 06 | Roles | Users only see and do what their role allows, checked on the server. | Sites with accounts |
| 07 | IDOR | Changing an id in a URL or request never shows another user's data. | Sites with accounts or an API |
| 08 | HTTPS + HSTS | HTTP redirects to HTTPS. The `Strict-Transport-Security` header is present. | Every project |
| 09 | CSP | A Content-Security-Policy limits where scripts, frames and objects can load from. Header is best. A `<meta>` tag works but cannot do `frame-ancestors`, and only affects what loads after it. | Every project |
| 10 | Framing | The site cannot be put in someone else's iframe (clickjacking): `X-Frame-Options` or CSP `frame-ancestors`. Not possible on GitHub Pages. | Sites with sensitive actions |
| 11 | 3 headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `X-Frame-Options` (or `frame-ancestors`). | Every project (needs header control) |
| 12 | Cookies | Cookies use `Secure`, `HttpOnly`, `SameSite`. Know which cookies third-party scripts (ads, analytics) set. | Sites that use cookies |
| 13 | Updates | Dependencies, frameworks and plugins are current. Run an audit tool. | Sites with dependencies |
| 14 | Unused | Remove unused packages, files, routes, accounts, test pages and old backups from the live site. | Every project |
| 15 | Nulled | No cracked or "nulled" themes, plugins or libraries. Third-party code comes from the official source only. | Every project |
| 16 | Queries | Database queries are parameterised. No string-built SQL. | Sites with a database |
| 17 | Uploads | Upload type, size and content are checked. Files are not run as code. SVG is sanitised. | Sites that accept files |
| 18 | Errors | Error pages and messages do not show stack traces, paths or secrets. | Every project |
| 19 | Backups | There is a backup of the code AND of the data, and a restore was tried. | Every project |
| 20 | SPF + DMARC | The domain that sends email has SPF, DKIM and DMARC records. | Projects with their own email domain |

## How to check quickly (commands)
- Secrets in files: `git grep -nIE 'ghp_|github_pat_|AKIA|AIza|sk-|BEGIN .*PRIVATE KEY|password\s*[:=]|api[_-]?key'`
- Secrets in history: `git log -p --all -G'<same pattern>' --oneline`
- Bad file names in history: `git log --all --name-only --pretty=format: | sort -u | grep -iE '\.env|\.pem|\.key|secret|credential|\.sql|\.bak'`
- Live exposure: `curl -s -o /dev/null -w '%{http_code}' https://SITE/.env` (also `/.git/config`, `/package.json`). 404 is the right answer.
- Headers: `curl -sI https://SITE/` and `curl -sI http://SITE/` (look for a 301 to https, `strict-transport-security`, `content-security-policy`, `x-content-type-options`, `x-frame-options`, `referrer-policy`).
- Token scope and expiry (GitHub): `curl -sI -H "Authorization: Bearer $TOKEN" https://api.github.com/user` shows `x-oauth-scopes` and `github-authentication-token-expiration`. Never print the token.

---

# Result for the Pinaxel visual editor (checked Dec 2, 2026)

Site: https://nel-yousry.github.io/visual-editor/ . Static, client-side only, GitHub Pages, no server, no accounts, no database. Repo is public. Checks below were run on commit after `b586a1d` (see git log). Nothing here is a claim that the site is "secure", only what was checked.

| # | Result | Evidence and notes |
|---|---|---|
| 01 | **Yes (none found)** | No key or secret patterns in the 29 tracked files or in all 41 commits (git grep and `git log -G`). No sensitive file names in history. The AdSense publisher id (`ca-pub-...`) is public by design. The GitHub token used for pushing is kept in the vault, not in the repo. |
| 02 | **Yes** | Live probes returned 404 for `/.env`, `/.git/config`, `/.git/HEAD`, `/.gitignore`, `/package.json`, `/.DS_Store`. There is no `.env` file. No `.gitignore` exists (nothing needs ignoring yet, add one if a build or env file ever appears). |
| 03 | **Partly** | The push token is a classic token with scope `repo` (all of NEL's repos, wider than needed) and expires 2027-01-28. Better: a fine-grained token limited to this repo, and delete it when the project is finished. NEL asked to keep it until the project is done. |
| 04 | **Not checked** | 2FA state of the GitHub account cannot be read with the token. NEL should check it in GitHub settings. Also for the Google account tied to AdSense. |
| 05 | **N/A** | No server or API. |
| 06 | **N/A** | No accounts or roles. |
| 07 | **N/A** | No server-side records or ids. Projects live only in the visitor's own browser. |
| 08 | **Yes** | `http://` returns 301 to `https://`. Live response has `strict-transport-security: max-age=31556952` (set by GitHub Pages). Whether "Enforce HTTPS" is switched on in the repo settings could not be read without admin access, but the redirect works. |
| 09 | **Partly** | GitHub Pages cannot send a CSP header. Added a `<meta>` CSP with `object-src 'none'; base-uri 'none'` (blocks plugin objects and `<base>` tag tricks). Tested: all 6 test suites pass and no CSP violation appeared on load. Limits: a meta CSP only applies to what loads after it (the AdSense script tag is above it), it cannot set `frame-ancestors`, and a strict `script-src` is not possible because AdSense needs many Google domains and the app builds inline styles. |
| 10 | **No (cannot fix on Pages)** | No `X-Frame-Options` and no `frame-ancestors`. Anyone can embed the editor in an iframe. Risk is low here (no login, no actions on someone else's behalf), but it is open. A JS frame-buster was not added because it would also break the test pages and legitimate embeds. A proxy such as Cloudflare in front of Pages would allow real headers. |
| 11 | **No (cannot fix on Pages)** | `x-content-type-options`, `referrer-policy` and `x-frame-options` headers are absent in the live response. Pages does not allow custom headers. `Referrer-Policy` could be approximated with a meta tag, but it may change how AdSense works, so it was not added. |
| 12 | **Yes for the app, unknown for ads** | The app sets no cookies (no `document.cookie`). It stores projects in localStorage and IndexedDB in the visitor's browser. Google AdSense may set its own third-party cookies once ads run. Consent rules for visitors in some regions are a separate legal question, not checked. |
| 13 | **N/A** | No package manager and no dependencies. Vanilla JS. Third-party code: Google AdSense script and Google Fonts only. |
| 14 | **Partly** | Live site serves only the app, README, `docs/` and `tests/` files (tests are public because the repo is public and Pages publishes it; harmless but not needed by visitors). The AdSense script tag is on the page although AdSense review has not happened yet. Unused JS functions were not scanned. |
| 15 | **Yes** | No libraries at all. The only external code is the official Google URLs for AdSense and Fonts. |
| 16 | **N/A** | No database. |
| 17 | **Yes (client-side checks exist)** | Uploads accept PNG, JPG, SVG, WebP, GIF, limit 10 MB, reject empty files, and must decode as an image. SVG goes through a sanitiser (A.sanitizeSvgText). Custom HTML blocks and imported projects go through a sanitiser that removes script, iframe, event handlers and `javascript:` URLs (from the Nov 29 audit). Both preview frames use `sandbox="allow-same-origin"` with no scripts. Colour values in responsive overrides now reject `url()` and injected CSS (Step 2, tested). Content is not checked by file signature, only by type, extension and decoding. |
| 18 | **Yes (checked in code)** | No `console.*` output in the app. Errors show short toast messages. No server, so no stack traces to leak. |
| 19 | **Partly** | The code is backed up by GitHub (41+ commits, tags, `backup` branch). Visitor projects exist only in their browser: the app keeps up to 40 local revisions, but there is no cloud copy. Users must export JSON to keep a backup. No restore test of an exported file after a browser reset was run. |
| 20 | **N/A** | github.io sends no mail for this project. If a custom domain with email is added later, set SPF, DKIM and DMARC. |

## Open items for NEL
1. Turn on 2FA on GitHub and Google if not already on (item 04).
2. Replace the classic `repo` token with a fine-grained one for this repo only, and delete it when the project ends (item 03).
3. Decide if a proxy such as Cloudflare in front of Pages is worth it, to get real security headers (items 09, 10, 11).
4. Decide whether `tests/` and `docs/` should stay public.
