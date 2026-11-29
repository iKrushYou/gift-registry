# Our Christmas List

Gift registry site served by GitHub Pages.

- `index.html` – the site. Gifts and claims load live from a Google Apps Script web app.
- `img/` – product photos, referenced from the `image` column of the Gifts sheet.
- `apps-script/Code.gs` – the backend script, bound to the "Christmas Registry" Google Sheet
  (tabs: **Gifts** for the list, **Claims** for who's getting what).

To add a gift: add a row to the Gifts tab (and a photo to `img/`). To hide one, put anything in its `hidden` column.
