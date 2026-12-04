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
- [ ] Check that Continue requires selecting a payment method. Try card payment with both full payment and a deposit.
  Verify that the card screen shows Visa, Mastercard, Apple Pay and Google Pay, and has no card data fields.
- [ ] Check the appointment details, method, example price, amount due, and total in the review. With a deposit, verify the deposit plus the remaining balance equals the total. Use Back to change the method.
- [ ] Try a bank transfer. Check the non-payable bank information, reference, purpose, example amount, deadline, and the text placeholder for UPN QR. Confirm and verify it remains pending.
- [ ] Pay at the appointment. Verify that the full amount is due at the visit and the confirmation describes the payment as payable at the appointment.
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
- [ ] Open a pending bank transfer and mark it as paid. Full payment should become Paid and a deposit should become Partially paid. Check the totals and try setting another status manually.
- [ ] On a paid example, open the refund confirmation. Cancel once, then simulate the refund. Check the Refunded status and that the refund amount equals the example amount received.
- [ ] In Settings, disable one method, change the deposit to a fixed amount, and choose different fictional bank presets. Enter sample instructions and policy text in both languages and apply the settings.
- [ ] Use **Open booking preview** within the same tab and language. Verify that the disabled method is absent, the new deposit is used where it is below the service price, and the chosen transfer details and policy appear.
- [ ] Turn off all methods and verify booking stops at the payment step with an explanation. Restore defaults to reset settings. Refresh to also reset the example payment records.
- [ ] On a phone, check that the payment cards and detail dialog fit on screen. Tab through methods and admin controls on a desktop and try closing the payment dialog with Escape.

## Project checks

```bash
npm run typecheck
npm run lint
npm run build
```

The same build can be used for a Vercel preview without adding any environment variables.
