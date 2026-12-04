# AnnaGuara prototype walkthrough

Run these commands from the project folder. The prototype requires no environment file or external credentials.

```bash
npm install
npm run dev
```

Open [Slovenian](http://localhost:3000/sl) or [English](http://localhost:3000/en).
For a phone on the same Wi-Fi network, run `npm run dev -- --hostname 0.0.0.0`
and open the computer’s local network address on port 3000. Use only a network you trust.

## Public website

- [ ] Try navigation on a wide screen, a tablet, and a phone. Open and close the mobile menu and try the language switch.
- [ ] Tab through the header, links, and buttons. In the gallery, filter images, open one, use the arrow keys, and press Escape. Focus should return to the image button.
- [ ] Open Contact. The preview notice is visible, the fields are disabled, and Send cannot be activated.
- [ ] Find Administration in the footer. The public menu stays reserved for visitor pages.

## Booking preview

- [ ] Open booking from the homepage, then from a different service card. The second entry point should preselect that service.
- [ ] Change the service, move between months, pick a highlighted date, and choose a time. Changing the date or service clears the previous time.
- [ ] Continue with missing details to see validation. Use the example-details button and tick the sample consent checkbox.
- [ ] Check the date, time, and example details in the summary. Go back, make an edit, and return to the summary.
- [ ] Confirm the example. The confirmation clearly identifies the preview, and Start again clears the selection and contact details.

## Administration preview

- [ ] Open each admin section in both languages. Filter the example reservations by status.
- [ ] Add a future slot, then try the same date and time again. The second attempt should show the duplicate message.
- [ ] Edit the new slot. Open Calendar and select its date. The edited time should appear in that view.
- [ ] Return to Available slots and delete it. Try Keep slot first, then confirm the deletion.
- [ ] Refresh to restore the initial examples. Public booking and admin availability use separate example schedules.

## Project checks

```bash
npm run typecheck
npm run lint
npm run build
```

The same build can be used for a Vercel preview without adding any environment variables.
