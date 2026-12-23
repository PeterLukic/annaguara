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

## Meditations catalog

- [ ] Open `/sl/meditations` and `/en/meditations` from the desktop navigation, mobile menu, and footer. Switch languages on the catalog page and check the active navigation item in both languages.
- [ ] Verify the four cards show the localized title, cover, description, category, duration, and price. Check Morning Peace (15 min) and Evening Relaxation (20 min) show **Free** or **Brezplačno**. Check Inner Harmony (30 min) shows EUR 9.90 and Deep Relaxation (45 min) shows EUR 14.90 in the locale's currency format.
- [ ] Switch between All, Free, and Paid. Check the counts are four, two, and two, and that each filter keeps the original display order. Use Tab and the arrow keys to try the filters with a keyboard.
- [ ] Before attaching audio, verify that free cards explain why listening and downloading are unavailable and paid cards explain why a preview is unavailable. Check that Buy meditation opens the demo checkout only on paid cards.
- [ ] Check the catalog at desktop, tablet, and phone widths. Verify the covers, action buttons, price labels, navigation, and keyboard focus remain readable and within the layout.

## Meditation administration

- [ ] Open `/sl/admin/meditations` and `/en/admin/meditations` from the admin navigation. Check the section title, field labels, alerts, and confirmations in both languages and verify the editor on a phone.
- [ ] Add a meditation with both localized titles, descriptions, and categories, a valid duration, and a price of `0`. Leave the cover, status, and order at their defaults. Check the success message, default cover, active status, and last position. Confirm the ID field is hidden in both Add and Edit.
- [ ] Submit an empty editor, then try whitespace-only text, a blank or negative price, a value with three decimal places, and a zero, fractional, or out-of-range duration. Verify the general alert, red borders, inline messages, and focus on the first invalid field. Check that the editor keeps the entered values and that the catalog and success messages change only after a valid save, in both Add and Edit.
- [ ] Add or replace a JPEG, PNG, or WebP cover and check the local preview. Try an unsupported, corrupt, and larger-than-5-MB file. Check the inline error and that saving is blocked. Discard the rejected file or select a supported image and verify that the error clears.
- [ ] Follow **View public catalog** in the same tab and language. Verify the new entry appears under All and Free. Edit the title, description, category, duration, cover, and price to a positive amount. Check that the original entry updates without creating a duplicate and moves from Free to Paid with the demo checkout button.
- [ ] Move a meditation using the arrow controls and set its position in the editor. Verify that All, Free, and Paid respect the relative positions. Deactivate the entry and confirm it is hidden publicly, then reactivate it. Deactivate every entry and check the public empty state.
- [ ] Start deleting a meditation, cancel, then confirm the deletion. Check that the entry is gone in both views and that the remaining positions are consecutive. Reload the page and verify that the four original entries return and that preview covers reset.

## Meditation audio

Use only fictional or non-confidential recordings you have permission to use. The browser holds all selected files in memory, including paid full recordings. Production paid access requires private server-side storage, verified Stripe payments, and server-side authorization.

- [ ] In Administration → Meditations, attach a valid MP3 under 100 MB. Verify the filename, size, and detected duration. Listen in the editor and confirm that playback starts only after pressing Play.
- [ ] Try a non-MP3 file, a non-audio file renamed `.mp3`, and an MP3 larger than 100 MB. Verify the localized inline error, that saving is blocked, and that discarding the rejected file keeps the previous recording.
- [ ] Play and pause a recording, seek to a new position, and adjust volume. Check loading and time displays. Start a second recording and verify that the first pauses. Try Tab and the arrow keys on player controls and check the layout on a phone.
- [ ] Replace a recording while it is playing, then remove it. Verify the previous audio stops and that Save updates the public card. Repeat a replacement and cancel editing to check that the original saved recording returns. Delete an entry with audio and verify that its public card disappears.
- [ ] Attach a full recording to a free meditation, save, and follow **View public catalog** in the same tab and language. Verify that **Listen to meditation** plays the entire recording and **Download MP3** saves it using the original filename.
- [ ] Attach only a full recording to an unpurchased paid meditation. Verify that the public card reports a missing preview and offers neither full playback nor download. Attach a different preview MP3 and check that **Listen to preview** plays that file only.
- [ ] Repeat key checks in Slovenian and English. Navigate between the editor and catalog in the same locale to check that saved files remain available. Reload the page and confirm that the original catalog returns with no attached audio.

## Meditation demo checkout and sales

- [ ] Open **Buy meditation** on a paid card. Check the cover, title, description, duration, MP3 product label, EUR total, and illustrative Stripe Checkout pane. Full card payment should be the only method, with no card fields or registration. Try Escape or Return to catalog and check that canceling creates no sale.
- [ ] Submit a malformed email and then a valid fictional address such as `visitor@example.com` without agreeing to the terms. Check both errors and focus behavior. Agree to the terms and confirm simulated card payment. Verify the localized confirmation and reference, with wording that a download link would be emailed only in production.
- [ ] Buy a meditation with different full and preview MP3s. Check that confirmation and the catalog give full playback and **Download MP3** using the original filename. Return to the catalog and navigate away and back within the same tab and language. Check that access remains and Buy meditation is replaced by the purchased label. Rapidly press the confirmation button on another checkout and verify that it creates just one sale.
- [ ] Buy a paid meditation without a full MP3. Verify that the confirmation explains the missing recording and gives no download link, even when a preview is attached. Add a full recording in the same session and verify access from the catalog.
- [ ] Open **Meditation sales** and check the reference, meditation title, fictional email, purchase date, original EUR price, and payment status. Search by email or reference and filter Paid and Refunded. Change the price of a purchased meditation and verify that the original sale still shows the purchase price.
- [ ] Cancel a simulated refund once, then confirm it. Check that the original row becomes Refunded, revenue decreases by the original price, and the number of purchased meditations drops. Return to the paid card and verify access is back to preview-only and Buy meditation is available again. A previously downloaded file remains on the device.
- [ ] Play and download a free meditation. Verify that it requires no purchase and does not add a sales record. Check that meditation sales and refunds do not change the appointment payment ledger.
- [ ] Try the checkout and sales screens in both languages and on a phone. Reload the page and verify that sales, refunds, and purchase access reset together with the local recordings.

## Booking preview

- [ ] Open booking from the homepage, then from a different service card. The second entry point should preselect that service.
- [ ] Change the service, move between months, pick a highlighted date, and choose a time. Changing the date or service clears the previous time.
- [ ] Continue with missing details to see validation. Use the example-details button and tick the sample consent checkbox.
- [ ] For a priced service in both languages, check that the only choices are card and payment at the appointment.
  Check that Continue requires selecting a method. Verify that card payment states that the full
  service price is due when booking, shows Visa and Mastercard, and has no card data fields.
- [ ] Check that the payment summary contains only the total service price and selected payment method.
  Use Back to change the method and confirm the summary updates.
- [ ] Choose payment at the appointment. Verify that the full service price is due at the visit.
- [ ] Confirm with card payment. Verify the simulated successful payment creates a **Confirmed** reservation and a **Paid** payment record. The selected time must disappear from booking availability immediately.
- [ ] Confirm with payment at the appointment. Verify the result says **Pending**, not confirmed, and creates a separate **Unpaid** payment record. The pending reservation must still remove the selected time from booking availability.
- [ ] Rapidly press the final confirmation action or return to the same service after completion. Verify the same slot cannot be booked twice and the confirmation clearly identifies the preview.
- [ ] Use Start again and verify the selection and contact details are cleared. Confirm that no reservation email is sent; production email notifications remain deferred.

## Free booking preview

- [ ] In Administration → Services, save an active service with a price of `0` EUR. Verify that blank and negative prices are rejected. Add a future availability slot for it, then follow the site links in the same tab and language and check for **Brezplačno** or **Free** on the homepage and Services cards.
- [ ] Open the free service from its card and complete the example details. Confirm that there is no payment step in the progress list and that Continue opens Review. Use Back from Review to return to Details. Verify that Review and confirmation show the free label and explain that no payment is required.
- [ ] Find the reference in Administration → Overview and Reservations. Check that the reservation is **Pending** and marked **Brezplačno** or **Free**. Confirm it from the dashboard or Reservations and verify the payment ledger is unchanged because free reservations create no payment record.
- [ ] Disable both payment methods and confirm another free booking in the same tab. Check that a priced service still stops at payment selection until a method is enabled. Change a free service to a positive price and verify that a new booking requires a payment method while the earlier reservation still shows **Free** or **Brezplačno**.
- [ ] Repeat in both languages and check the three-step layout on a phone. Refresh to reset the demo reservations and service prices.

## Administration preview

- [ ] Open each admin section in both languages. Filter Reservations by Pending, Confirmed, Rejected, and Cancelled. Check the amber, green, red, and gray indicators and open the status history.
- [ ] Confirm a pending reservation from Reservations and from the dashboard quick action. Verify the pending count, current status, available-slot count, calendar, and action buttons update immediately. Confirming an unpaid reservation must not mark its payment Paid.
- [ ] Start rejecting a pending reservation and cancel the dialog. Repeat and confirm rejection. Verify the reservation remains in history, repeated actions are unavailable, and its future source slot becomes bookable again.
- [ ] Start cancelling a confirmed unpaid reservation and cancel the dialog. Repeat and confirm cancellation. Verify its payment status stays separate and the unpaid record no longer contributes to the outstanding total.
- [ ] Create a card booking, then cancel its confirmed reservation. Verify the dialog clearly states the simulated full refund amount. After confirmation, check the reservation is Cancelled, the payment is Refunded, and payment history contains the original payment and one refund. Verify a second refund is unavailable.
- [ ] Add a future slot, then try the same date and time again. The second attempt should show the duplicate message.
- [ ] Edit the new slot. Open Calendar and select its date. The edited time should appear as available. Pending and confirmed appointments must appear separately with their current status and must not also appear as available.
- [ ] Return to Available slots and delete it. Try Keep slot first, then confirm the deletion.
- [ ] Cancel or reject a reservation, then delete its released source slot. Verify the slot does not reappear after later status or payment actions. Verify expired slots are never offered for booking.
- [ ] Refresh to restore the initial examples. Public booking, dashboard, admin availability, and calendar must use the same in-memory schedule.

## Service management

- [ ] In Administration → Services, open **Add service** and submit the empty editor. Verify that every required field has an asterisk, a red border, and an inline message. Check the general error, scroll and keyboard focus on the first invalid field, and absence of a success message or new record.
- [ ] Enter valid text in some fields and spaces only in a name or description in either language. Leave price or duration blank, then try a negative price, three decimal places, a fractional duration, zero minutes, and more than 1440 minutes. Check the field-specific messages and confirm previously entered values stay in place. Correct one field and verify that only its error clears.
- [ ] Save an otherwise valid service without uploading a photo or changing the optional status and order. Verify that it is active, appears at the end of the list, uses the default photo, and shows the creation success message once.
- [ ] Try an unsupported, corrupt, or oversized image and submit. Verify that the photo control shows an inline error with a red border, and that saving is blocked. Discard the rejected file or replace it with a JPEG, PNG, or WebP up to 5 MB and verify that the photo error clears. Save, reopen the service, and replace the image. Confirm that cancelling an edit discards the draft.
- [ ] Edit an existing service and blank a required field. Check that the editor stays open with the same validation as creation and that the saved record remains unchanged. Correct the field and verify that the update success message appears only after saving. Repeat the error and success checks in both languages.
- [ ] Edit the name, descriptions, price, and duration. Change the display position in the form and with the move buttons. Use the site links in the same tab and language to verify the order and new details on the homepage and Services page. Expand the full description on the Services page.
- [ ] Open booking from the edited service card. Check the preselection, duration, and new total in the review and confirmation. Confirm that both payment methods remain available and an earlier payment record retains its original price.
- [ ] Add an admin slot for the service and check the updated name in Availability and Calendar. Attempt to delete the service and check the explanation. Try deleting a service with an active reservation as well.
- [ ] Deactivate a service and verify it disappears from the public cards and new bookings while its existing admin slot remains visible. Deactivate all services to check the empty states, then reactivate one.
- [ ] Create another service with no slots or reservations. Cancel the deletion once, then confirm it. Check that the service disappears from the admin list and public catalog.
- [ ] Repeat the key steps in Slovenian and English. Check the editor, photo controls, confirmation, and ordering on a phone. Refresh to verify that the original catalog and photos return.

## Payments and payment settings

- [ ] Open `/sl/admin/payments` and `/en/admin/payments`. Check the example totals and try method, status, and exact appointment-date filters, including a combination with no results.
- [ ] After a priced booking preview, use the public footer to go back to Administration in the same language and tab. Find its demo reference in Payments. Confirm that its customer label is fictional and the form details are absent.
- [ ] Verify the method filter offers only card and payment at the appointment. Change a pending
  card example to Paid in its details dialog and check the totals. Check that the status filter
  includes Pending, Paid, Unpaid, Refunded, and Cancelled, with no partial-payment status.
- [ ] On a paid example, open the refund confirmation. Cancel once, then simulate the refund. Check the Refunded status, confirm the refund amount equals the example amount received, and open the payment/refund history. Verify the refunded payment is terminal and a duplicate refund or reopen action is unavailable.
- [ ] For an unpaid reservation, note the outstanding count, then reject or cancel the reservation. Verify the payment record and its independent Unpaid status remain in history while the outstanding count decreases.
- [ ] In Settings, disable each method separately and check the effect using **Open booking preview**
  in the same tab and language. Confirm that settings has only the two method toggles.
- [ ] Enter sample cancellation and refund policy text in both languages and verify that it appears
  in the booking review. Confirm there are no amount, percentage, or payment-plan settings.
- [ ] Turn off all methods and verify a priced booking stops at the payment step with an explanation. Restore defaults to reset settings. Refresh to also reset the example payment records.
- [ ] On a phone, check that the payment cards and detail dialog fit on screen. Tab through methods and admin controls on a desktop and try closing the payment dialog with Escape.

## Project checks

```bash
npm run typecheck
npm run lint
npm run build
```

The same build can be used for a Vercel preview without adding any environment variables.
