# Trade Journal

A private trading journal for **Somnath Trader** and **Suraj Trader**.

Founded by Suraj & Somnath.

## Features

- Separate sign-in for each trader. IDs and passwords are checked live against the "Trade Journal Logins" Google Sheet.
- Log every trade with the date, pair, Buy or Sell, entry, stop loss, take profit, lot size, result, P&L and your reason.
- Risk : reward is worked out from entry, SL and TP.
- Attach chart screenshots by drag and drop, file picker, or Ctrl+V paste.
- Stats for each trader: trades, wins, losses, win rate and net P&L.
- Search and filter by pair or result, and see your partner's journal (read-only).
- A new profit affirmation each time the page is opened.
- Midnight black and gold design, using DM Serif Display and Plus Jakarta Sans.

## How it runs

`index.html` is one self-contained page built for Claude artifacts. It uses the artifact runtime (`window.claude.use(...)`) for:

- `db`: saving trades
- `assets`: storing screenshots
- `mcp`: reading the Google Sheets login sheet through the viewer's Google Sheets connector

Because of this, the page works when opened from its claude.ai artifact link. Opened on its own (for example on GitHub Pages) it shows the design, but saving trades, screenshots and sign-in won't work.

## Managing logins

Logins live in the **Trade Journal Logins** Google Sheet, on the `Logins` tab:

| Trader ID | Display Name | Password | Active |
|-----------|--------------|----------|--------|
| somnath   | Somnath Trader | (set in sheet) | Yes |
| suraj     | Suraj Trader   | (set in sheet) | Yes |

- Change a password: edit column C.
- Block a trader: set Active to No.
- Add a trader: add a new row.

Passwords in the sheet are plain text, so share the sheet only with the traders.
