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
- [ ] In both languages, check that the only choices are card and payment at the appointment.
  Check that Continue requires selecting a method. Verify that card payment states that the full
  service price is due when booking, shows Visa and Mastercard, and has no card data fields.
- [ ] Check that the payment summary contains only the total service price and selected payment method.
  Use Back to change the method and confirm the summary updates.
- [ ] Choose payment at the appointment. Verify that the full service price is due at the visit.
- [ ] Confirm the example. The confirmation clearly identifies the preview, and Start again clears the selection and contact details.

## Administration preview

- [ ] Open each admin section in both languages. Filter the example reservations by status.
- [ ] Add a future slot, then try the same date and time again. The second attempt should show the duplicate message.
- [ ] Edit the new slot. Open Calendar and select its date. The edited time should appear in that view.
- [ ] Return to Available slots and delete it. Try Keep slot first, then confirm the deletion.
- [ ] Refresh to restore the initial examples. Public booking and admin availability use separate example schedules.

## Payments and payment settings

- [ ] Open `/sl/admin/payments` and `/en/admin/payments`. Check the example totals and try method, status, and exact appointment-date filters, including a combination with no results.
- [ ] After a booking preview, use the public footer to go back to Administration in the same language and tab. Find its demo reference in Payments. Confirm that its customer label is fictional and the form details are absent.
- [ ] Verify the method filter offers only card and payment at the appointment. Change a pending
  card example to Paid in its details dialog and check the totals. Check that the status filter
  includes Pending, Paid, Unpaid, Refunded, and Cancelled, with no partial-payment status.
- [ ] On a paid example, open the refund confirmation. Cancel once, then simulate the refund. Check the Refunded status and that the refund amount equals the example amount received.
- [ ] In Settings, disable each method separately and check the effect using **Open booking preview**
  in the same tab and language. Confirm that settings has only the two method toggles.
- [ ] Enter sample cancellation and refund policy text in both languages and verify that it appears
  in the booking review. Confirm there are no amount, percentage, or payment-plan settings.
- [ ] Turn off all methods and verify booking stops at the payment step with an explanation. Restore defaults to reset settings. Refresh to also reset the example payment records.
- [ ] On a phone, check that the payment cards and detail dialog fit on screen. Tab through methods and admin controls on a desktop and try closing the payment dialog with Escape.

## Project checks

```bash
npm run typecheck
npm run lint
npm run build
```

The same build can be used for a Vercel preview without adding any environment variables.
