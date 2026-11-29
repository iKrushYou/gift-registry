# Gift registry: context for Claude

A Christmas gift registry. Guests open the site, tap "I'll get this", enter their name (and a quantity for
multi-quantity gifts), and the gift is marked claimed for everyone. They can undo with "Never mind" from
the same browser. No guest sign-in.

- **Live site:** https://ikrushyou.github.io/gift-registry/ (GitHub Pages, `main` branch, repo root)
- **Repo:** https://github.com/iKrushYou/gift-registry (public, so keep personal info and secrets out of it)

## Architecture

```
index.html (static, GitHub Pages)
   │  GET  → list of gifts with claimed counts
   │  POST → {action:"claim"|"unclaim", id, name, token, qty}
   ▼
Google Apps Script web app  (apps-script/Code.gs)
   ▼
Google Sheet "Christmas Registry"  (Gifts tab + Claims tab)
```

- **Web app URL** (in `index.html` as `API_URL`):
  `https://script.google.com/macros/s/AKfycbyJdulyDabSbuy20lw4xrFL6P5EFDVFwX159aqD_ib2rp5-_-BYWkBH0A8YAk5L0MkaIw/exec`
- **Sheet ID:** `1fSJHZXR-kUAcmgat-kyZmUgrN3G9yG3baIn1BbDL2Ys`
- **Apps Script project:** https://script.google.com/home/projects/1ZujuKryOP-G8Bat7zOlGHF-2jaFoUciBLhO3gIpmsGC2wLfOlYbXvgw5/edit
  (standalone project named "Untitled project", opened with `SpreadsheetApp.openById`)
- POSTs use `Content-Type: text/plain` so the browser skips the CORS preflight, which Apps Script can't answer.

## Data model

**Gifts** tab: `id | name | category | price | store | url | note | want | image | hidden`
- `id`: a unique slug that matches the photo file name (for example `terry-robe`)
- `category`: drives the filter chips on the site (currently Outdoors, Bath, Bedroom, Home, Kitchen)
- `want`: how many are wanted (more than 1 turns on the quantity picker)
- `image`: a relative path like `img/terry-robe.jpg`, a file committed to this repo
- `hidden`: any value hides the gift from the site

**Claims** tab: `timestamp | giftId | gift | name | token | qty`
- `token`: a random 24-char hex string stored in the guest's localStorage (`xmas-claims`) so they can undo
- `qty`: blank means 1. The claimed count is the sum of `qty` across a gift's rows.
- The owner removes a claim by deleting its row. The site then clears the guest's local "you're getting
  this" note whenever the Sheet shows 0 claims for that gift.

## Workflows

### Adding a gift from a product link (current process)
1. Open the product page in a browser and pull the name, current price (check for sale prices and the
   selected size/color), a short note, and the main image URL (`og:image` works on most stores).
2. Photo: open the image URL directly at about 600px wide (Quince `?fm=jpg&w=600`, Shopify `&width=600`,
   Crate & Barrel scene7 `?wid=600&hei=600&fmt=jpg`), draw it to a canvas, and download it as `registry-<id>.jpg`.
   Wait a few seconds after each download before navigating away, or the file is left as a hidden
   `.Q6L2SF6YDW.com.anthropic.claudefordesktop.*` temp file in ~/Downloads.
3. Commit the photo to `img/<id>.jpg` and push.
4. Add the row to the Gifts tab. Typing into Google Sheets through browser automation doesn't register, so in
   the past rows were added by temporarily adding an `addNewGifts()` function in the Apps Script editor,
   calling it from `setup()`, running `setup`, then restoring the clean code. Editing the script doesn't
   change the live web app until a new version is deployed.
   - **Better option (once deployed):** the `addGift` POST action in `Code.gs`. It needs a Script Property
     `ADMIN_SECRET` (Apps Script > Project Settings > Script Properties; never in this repo). Body:
     `{"action":"addGift","secret":"...","gift":{"id","name","category","price","store","url","note","want","image","hidden"}}`
     (`image` defaults to `img/<id>.jpg`; duplicate ids are rejected). Send it as `Content-Type: text/plain`
     with `curl -L`. Deploying it needs the new-version step below.
     The secret is set in Script Properties and saved locally at `.private/ADMIN_SECRET` (gitignored;
     read it with `cat .private/ADMIN_SECRET`, never commit or print it in files).

### Deploying backend changes
Update `apps-script/Code.gs` here, paste it into the Apps Script editor, save, then
**Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. This keeps the same
web app URL. (A "New deployment" would create a different URL that `index.html` would need.)
The live deployment is currently **version 3** (quantity support + `addGift`).

### Frontend
Everything is in `index.html`: inline CSS and JS, no build step. Pushing to `main` redeploys Pages within
about a minute. The styling is a pine and holly-red Christmas palette with gift-tag cards, Young Serif and
Figtree fonts, and light/dark themes.

## Gotchas
- The Claude GitHub proxy can't create repos or change Pages settings. The owner did both by hand.
- The Apps Script needs the owner's Google approval the first time it runs or deploys. Later versions with
  the same permissions don't ask again.
- GitHub Pages caches for a few minutes, so use Cmd+Shift+R to see changes.

## Open items
- Terry robe: size isn't specified, so guests won't know which to buy. Ask the owner and add it to the note.
- The honeycomb duvet link has no size, so confirm it with the owner.
- Nick and Nora glass is set to `want: 4` as a guess. Confirm the number with the owner.
- A half-finished Google Form "Christmas gift claims" from an earlier approach is in the owner's Drive and can be deleted.
- Stray hidden temp downloads in ~/Downloads (`.Q6L2SF6YDW.com.anthropic.claudefordesktop.*`) can be deleted.
