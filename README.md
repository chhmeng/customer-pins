# Customer Pins

A shared map of customers for a field team: see who is nearby, navigate to them, and mark visits.
Open it at https://chhmeng.github.io/customer-pins/ and enter the team password.

## Daily use

1. Tap **Use my location**. The next nearest customer appears at the top.
2. Tap **Navigate**, or **Open route** to send the next few stops to Google Maps.
3. After the visit, tap **Mark visited**. Tapped by mistake? Tap **Undo**.
4. To add a customer, open **Add new**, type the name, then use your location, tap the map, or paste a Google Maps link.

If the signal drops, a new customer is kept on the phone and sent later. Keep the app signed in until "Not sent yet" disappears.

**Reports** also has progress by person, a summary to share, a backup file, import, and sign out.

## Customers, sales and debts

Tap **Sale and history** on a customer to record a sale, receive money for a debt, record a visit, or save a phone number, notes and a follow-up date.
Packs are 12 bottles: 1,800៛ picked up, 1,900៛ delivered. The total can be changed for a special price.
**Reports** shows monthly sales, who owes money, follow-ups due, and who has not bought for 14 days.

These need the sheet program in `backend/Code.gs`. Until it is installed the app works as a map and visit list.

## Driver login

A second password lets a driver see customers, navigate, call, add customers and record visits. Sales, debts, customer notes, editing, deleting and exports are left out, and the sheet never sends the money details to that phone.
Set or change it in Apps Script: **Project Settings > Script properties > `DRIVER_PASSWORD`**. Remove it to switch the driver login off.

## Keep private

This repository is public. Never upload a customer list or the team password here.
Customer details live in the team's Google Sheet, not in these files.

## Technical notes

- Everything is in `index.html`; GitHub Pages serves the `main` branch.
- `backend/Code.gs` is the Google Apps Script for the team's sheet. The password is typed only in Apps Script, never in this repository.
- It adds columns to the customer list and creates `Sales` and `Visits` tabs. Deleted records are marked, not erased.
- A debt payment is a sale record with no packs and only money received. What a customer owes is all totals minus all money received.
- Records made without a connection wait on the phone. Each has its own id, so sending one twice does not double it.
- Prices are at the top of the script in `index.html` (`PRICE_PICKUP`, `PRICE_DELIVERY`).
