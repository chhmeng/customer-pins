# Customer Pins

A shared map of customers for a field team: see who is nearby, navigate to them, and mark visits.
Open it at https://chhmeng.github.io/customer-pins/ and enter the team password.

## Daily use

1. Tap **Use my location**. The next nearest customer appears at the top.
2. Tap **Navigate**, or **Open route** to send the next few stops to Google Maps.
3. After the visit, tap **Mark visited**. Tapped by mistake? Tap **Undo**.
4. To add a customer, open **Add new**, type the name, then use your location, tap the map, or paste a Google Maps link.

If the signal drops, a new customer is kept on the phone and sent later. Keep the app signed in until "Not sent yet" disappears.

**Team & tools** has progress by person, a summary to share, a backup file, import, and sign out.

## Keep private

This repository is public. Never upload a customer list or the team password here.
Customer details live in the team's Google Sheet, not in these files.

## Technical notes

- Everything is in `index.html`; GitHub Pages serves the `main` branch.
- The Google Apps Script behind the sheet is not in this repository. The page expects:
  - `GET ?key=PASSWORD` returns `{rows: [{row, name, lat, lng, visited, by}]}` or `{error: "auth"}`
  - `POST {key, action: "add", pins: [{name, lat, lng, visited, by}]}`
  - `POST {key, action: "visited", row, visited}` and `POST {key, action: "delete", row}`
- Before changing a customer, the page reads the list again and checks the row still holds that customer.
