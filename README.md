# Trade Journal

A private trading journal for **Somnath Trader** and **Suraj Trader**.

Founded by Suraj & Somnath.

## Features

- Separate sign-in for each trader. IDs and passwords are checked live against the "Trade Journal Logins" Google Sheet.
- Log every trade with the date, pair, Buy or Sell, entry, stop loss, take profit, lot size, result, P&L and your reason.
- Risk : reward is worked out from entry, SL and TP.
- Attach **Before trade** and **After trade** chart screenshots by drag and drop, file picker, or Ctrl+V paste. Trade cards show them side by side.
- Stats for each trader: trades, wins, losses, win rate and net P&L.
- Search and filter by pair, result and date (today, this week, this month, last 30 days, last month or a custom range). Stats follow the chosen dates.
- Private journals: each trader only sees their own trades, stats and screenshots. The server only ever sends a trader their own trades.
- A new profit affirmation each time the page is opened.
- **Analysis tab:** post market analysis with a title, date, pair, timeframe, bias (Bullish / Bearish / Neutral), your notes and any number of chart screenshots. Saved in the "Analysis" tab of the Trade Journal Logins sheet, with screenshots in Google Drive. Each trader only sees their own.
- **Prop firms tab:** log every prop firm account you buy (date, firm, account size, challenge type, fee, status, payout, notes) and see accounts bought, fees, payouts, funded and failed counts and net profit / loss. Entries are saved into your own tab ("Somnath Trader" / "Suraj Trader") in the **Prop Firm Trading Tracker** Google Sheet, from row 12, so its Summary tab stays up to date.
- Midnight black and gold design, using DM Serif Display and Plus Jakarta Sans.

## How it runs

- **Website:** `index.html`, hosted on GitHub Pages.
- **Server:** a Google Apps Script web app (`apps-script/Code.gs`) in the owner's Google account. It:
  - checks logins against the `Logins` tab of the **Trade Journal Logins** Google Sheet
  - saves trades in a `Trades` tab of the same sheet
  - saves screenshots to the **Trade Journal Screenshots** folder in Google Drive (shared as "anyone with the link can view", so they can show on the site)

To change the server code: paste `apps-script/Code.gs` into the Apps Script project, then **Deploy → Manage deployments → Edit → New version**. The URL stays the same.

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
