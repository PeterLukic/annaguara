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
- [ ] Confirm with card payment. Verify the simulated successful payment creates a **Confirmed** reservation and a **Paid** payment record. A full appointment disappears from booking availability immediately.
- [ ] Confirm with payment at the appointment. Verify the result says **Pending** and creates a separate **Unpaid** payment record. Pending places are occupied immediately.
- [ ] Rapidly press the final confirmation action. Verify one reservation and at most one payment are created. Only groups with places remaining can be booked again.
- [ ] Use Start again and verify the selection and contact details are cleared. Confirm that no reservation email is sent; production email notifications remain deferred.

## Individual and group appointment capacity

Use the same tab and language throughout each scenario. Refresh to restore the examples before
independent checks. Dates below are relative to today in Europe/Ljubljana. Use fictional contact data.
Record reservation references so you can match them to the payment ledger.

The children's workshop in three days at 10:00 starts with G (3 confirmed), H (2 pending) and
I (4 confirmed). The personal development workshop in seven days at 09:30 has C (9 confirmed)
and J (6 pending). The free group meditation in five days at 18:00 has K (3 pending).

1. [ ] Select Individual in the service editor, then select that service in Appointments. Both capacities
   are fixed at 1. Details has no quantity control. Verify that administrative details show one participant.
2. [ ] Choose an empty children's workshop, enter one parent's sample details and select three children.
   No child details are requested. Go back from Review to Details and check that the quantity, country
   and phone remain. Complete once and verify one reference for exactly three places.
3. [ ] For the same booking, check €20 per participant and €60 total in the live summary, payment
   choices, review and confirmation. Pay by card and verify one paid €60 record with three participants.
4. [ ] Book three places on an empty personal development workshop. Verify the fixed booking price
   and total are both €50. Choose payment at the appointment and find one unpaid €50 record.
5. [ ] Book three places at the free group meditation. Check the payment step is absent, the total is
   free and one pending reservation appears. K and the new booking occupy 6/12. No payment is added.
6. [ ] On a fresh empty 10-place group slot, use Start again for three different customers booking
   3, 2 and 4 places. Verify three references, one calendar row, occupancy 9/10 and one public place.
7. [ ] Check the seeded children's workshop. G and I account for seven confirmed participants and H
   reserves two more while pending. The public time shows one place and no customer references.
8. [ ] Confirm H from expanded appointment details. Check nine confirmed, zero pending, one remaining
   and the same three reservations. H's payment stays unpaid.
9. [ ] Verify the seeded 15/15 group is red and fully booked in administration and absent from the
   public time choices. Fill the last children's place and verify its time also disappears.
10. [ ] On a fresh demo, select three children on an empty slot, go back and change to the 9/10 slot.
    Verify the selection is limited to one and both controls are disabled. Try rapid presses on the last
    available place and on final submission. Check one reservation at most, with no overbooking.
11. [ ] Reset, then cancel G. The dialog shows three children and a €60 full refund. Verify occupancy
    falls from 9/10 to 6/10 and the public time now offers four places.
12. [ ] Reject H after step 11. Verify occupancy 4/10, six places available, no outstanding payment for H,
    and preserved rejected history. I remains confirmed.
13. [ ] Check the references, amounts and status histories for all three customers after cancelling just G
    in a fresh demo. H and I retain their original quantities, reservations and payments.
14. [ ] With several active customers, check that removal is unavailable and explained in the dialog.
    Confirm that editing only allows capacity changes. After closing all but one reservation, verify both
    release and removal options appear for the last customer. Try each separately after a reset.
15. [ ] On the seeded 9/10 slot, reject capacity 8 and accept 9. Also try blank, whitespace, zero, negative,
    decimal and 1001 in both the group service and appointment editors. Valid values are 1 through 1000.
16. [ ] Increase the same slot to 12 and verify three places open. Change the service default to 14.
    Existing slots keep their capacities. New slots start at 14 and accept overrides. Verify service type
    is locked while in use. Try changing type on a new service with no appointments.
17. [ ] Change the children's price to €25 and cancel G. Confirm the full simulated refund is €60,
    the original payment. Check revenue decreases once and the other payments are untouched.
18. [ ] Try cancelling or refunding G again from history and Payments. Neither operation is available.
    Confirm repeated actions do not release extra places or add duplicate refund events.
19. [ ] Repeat individual bookings with card and at-appointment payment. Verify automatic and manual
    confirmation respectively, the occupied time disappears, and cancelling restores just one place.
20. [ ] Add a 90-minute group appointment at 10:00 on an empty date. Book several customers into it.
    Try a duplicate, a separate group and an individual at 10:30. All conflict. An 11:30 start is allowed.
    Change the service duration and verify new customers on that occupied slot retain its original interval.
21. [ ] Filter by date. Empty slots appear under Available, occupied individuals under Pending or Booked,
    and occupied groups under Partially booked or Fully booked. These counts sum to All. Check calendar
    navigation and dashboard totals. Booking three on an empty 10-place slot adds one reservation and three
    participants, removes three bookable places, and leaves both appointment counts unchanged. Deactivate
    the service and verify its places are excluded from public availability and dashboard bookable totals.
22. [ ] Repeat in Slovenian and English. Check service and pricing labels, child terminology, feedback,
    seasonal CET/CEST ranges, and remaining-place grammar for 0, 1, 2, 3, 4 and 5 places.
23. [ ] Check mobile and desktop. Use touch, Tab, Enter and Space for the quantity buttons. Verify the
    minimum of one, disabled bounds, live total, readable progress bars, wrap-safe details and dialogs.
24. [ ] After a three-child booking, edit the service name, price and pricing mode. Look up the original
    reservation in active records and later in history. Its original label, unit price, duration, quantity,
    total and payment amount remain unchanged. A new customer gets the current price and mode.
25. [ ] Remove the appointment when closing its last reservation. Recreate it at the same date, time and
    service. Verify empty occupancy, full capacity and no linked old reservations in its expandable list.
    The old reference and any refund remain in the separate reservation and payment histories.

## Booking phone input

- [ ] Open the customer Details step in Slovenian and English. Verify the default country is Slovenia (Slovenija), the Slovenian flag and `+386` are visible, and the number is empty. On a phone, tap the number field and check the telephone keyboard.
- [ ] Open the country selector. Search for Slovenia/Slovenija, Germany/Nemčija and `+44` or `44`. Verify localized country names, flags and calling codes. Search for an unmatched term and check the localized empty state. Use Tab, arrow keys, Home/End, Enter and Escape to select or close it. Check the picker on narrow mobile screens and verify the email and phone fields are aligned on desktop.
- [ ] With Slovenia selected, enter the example number `031 234 567`, then try `31 234 567`. Continue to Review and verify both formats produce `+386 31 234 567`. The national trunk prefix must be handled correctly.
- [ ] Select the United Kingdom and enter the fictional example `020 7946 0958`. Verify automatic formatting and the international review value `+44 20 7946 0958`. Use Back to verify country and number are preserved.
- [ ] With Slovenia selected, paste `+44 20 7946 0958` into the phone field. The United Kingdom flag and calling code should be selected, and the number should be formatted without a duplicate calling code. Also try typing a complete international number, pasting a Slovenian number, and an international dialing prefix such as `0044` from Slovenia. Verify the review always shows a single international calling code.
- [ ] Before the first submission, type a partial number; no validation error should appear. Submit with the number missing, then with too few digits or an invalid numbering-plan pattern. Verify the exact localized required and invalid-number messages below the field, the invalid border, and the general validation summary. Correct the number and verify the phone error clears.
- [ ] Submit with multiple missing fields. Focus should go to the first invalid field (name, email, phone, then consent). Correct the preceding fields and submit again to verify focus moves to the phone field when it is the first invalid one.
- [ ] Select a different country, then use **Use sample data**. Verify the form returns to Slovenia and fills the library's valid demo number `+386 31 234 567`. Tick consent and continue. Repeat with a free service, then use Back from Review and verify the selected country and number are retained.
- [ ] Complete a demo reservation and choose Start again. The next Details step should have Slovenia selected and an empty number. Verify the Contact page retains its original phone input and preview behavior.

## Timezone display

- [ ] Create two future, non-overlapping 60-minute appointments at 09:00, one in winter and one in summer. Verify the time ranges are `09:00 – 10:00 (CET)` and `09:00 – 10:00 (CEST)` in both languages.
- [ ] Check the public booking time choices, summary, review and confirmation, plus Administration → Overview, Calendar, Appointments and Reservation details. Verify each time is labeled using its actual appointment date, and English dates use day–month–year order (for example 25 December 2026).
- [ ] Check Settings shows `CET / CEST` and that the appointment editor and validation messages use the abbreviations. Payment and reservation history timestamps should also show the timezone abbreviation for their own timestamp.
- [ ] Create an appointment with a 120-minute duration beginning at 01:30 on a future spring clock-change date. Its range should show `01:30 (CET) – 04:30 (CEST)`. On a future autumn clock-change date, the equivalent range should show `01:30 (CEST) – 02:30 (CET)`. Preserve the existing rejection of nonexistent times and earlier-occurrence policy for repeated local start times.
- [ ] Create an appointment that ends after midnight. Verify the end date is included and the elapsed duration is correct. If possible, change the device/browser timezone without changing the actual instant and check that all appointment dates, ranges, seasonal abbreviations and availability remain consistent.

## Free booking preview

- [ ] In Administration → Services, save an active service with a price of `0` EUR. Verify that blank and negative prices are rejected. Add a future availability slot for it, then follow the site links in the same tab and language and check for **Brezplačno** or **Free** on the homepage and Services cards.
- [ ] Open the free service from its card and complete the example details. Confirm that there is no payment step in the progress list and that Continue opens Review. Use Back from Review to return to Details. Verify that Review and confirmation show the free label and explain that no payment is required.
- [ ] Find the reference in Administration → Overview and Reservations. Check that the reservation is **Pending** and marked **Brezplačno** or **Free**. Confirm it from the dashboard or Reservations and verify the payment ledger is unchanged because free reservations create no payment record.
- [ ] Disable both payment methods and confirm another free booking in the same tab. Check that a priced service still stops at payment selection until a method is enabled. Change a free service to a positive price and verify that a new booking requires a payment method while the earlier reservation still shows **Free** or **Brezplačno**.
- [ ] Repeat in both languages and check the three-step layout on a phone. Refresh to reset the demo reservations and service prices.

## Administration preview

- [ ] Open Administration in both languages. The existing `/admin/availability` route is named **Termini** or **Appointments**. Check all six filters, their counters, service, date, start/end time, duration and green/amber/red text indicators. Apply a date filter and clear it.
- [ ] Open Reservations. Confirm that seeded past, rejected and cancelled records appear in Reservation history, while upcoming pending and confirmed records appear in Active reservations. Try all four detailed status filters and inspect status/payment histories. Verify past records have no status-changing actions.
- [ ] Confirm a pending reservation from Appointments, Reservations and the dashboard quick action (use a different pending booking for each). Verify the counts, calendar and actions update. Confirming an unpaid reservation leaves its payment Unpaid.
- [ ] From a pending appointment, open View details. Check the original service, reference, date, time range, duration, price and payment status. Repeat from a booked appointment and verify the cancellation action is available.
- [ ] Check the dashboard counts against the appointment and reservation lists. Deactivate a service and verify the active-service count decreases; reactivate it. Closed and past reservations do not inflate the active counts.
- [ ] Create multiple appointments on a free future day, book one with pay-at-appointment and one with card, and leave one available. Verify the calendar shows green, amber and red dots on that day and all three rows in chronological order with their time ranges and duration. Select a different day and return. Click Manage appointments and verify the selected date filters the list.
- [ ] Select an empty future day in Calendar, click Add appointment, and verify the date is prefilled. On a phone and by keyboard, check tabs, date filters, dialogs, status text, touch targets, wrapping, and Escape.
- [ ] Refresh to restore the initial examples. Booking, dashboard, Appointments and Calendar use the same schedule within one locale and tab.

## Appointment validation

Use an otherwise empty future date for each example, in the same locale and tab.

- [ ] With the 60-minute Individual session, add 12:30–13:30. Submit the same date and start time again. Verify the informational duplicate message identifies the existing service and offers Edit existing appointment. Click it and change the time; the same appointment is updated and the count does not increase.
- [ ] Try the same start time for another service. The message identifies the existing service, and editing loads that appointment. Book it as pending, then try duplicating it again. The warning identifies Pending; after confirmation it identifies Booked. Neither warning offers editing or creates a new appointment.
- [ ] With the existing 12:30–13:30 appointment, try 13:00–14:00 and 12:00–13:00. Both overlap and must be rejected with the conflicting time range. Try a different service that overlaps, and try editing another available appointment into the conflict. All are rejected.
- [ ] Add 13:30–14:30 and 11:30–12:30. Both adjacent appointments are permitted. Save an existing appointment without changing its time; it does not conflict with itself.
- [ ] Create 23:30–00:30 on one day and attempt 00:15 the following day. It conflicts. Try 00:30 the following day; the adjacent interval is accepted. Check the end date in the displayed time range.
- [ ] Edit a service duration so its available appointment would overlap the next appointment. Saving is rejected with a localized conflict range, and the original duration remains. Shorten it or move the conflicting appointment, then save. Book an appointment and edit the service name, price and duration; the reservation and linked payment retain their original values and the occupied interval uses its original duration.
- [ ] Try adding yesterday's date, a past time today, or moving an available appointment into the past. All are rejected. Add a time several minutes in the future today; it is available. If convenient, change the browser/device timezone while retaining the same actual time and confirm that the Europe/Ljubljana business clock governs validation.
- [ ] Open booking for an appointment starting in the next few minutes and reach Review before its start. Wait until it starts, then try to submit. It disappears from public options and available counters, the stale selection is rejected, and no new reservation or payment is created. If a valid booking is made before the start, verify it remains active until its end time, then moves to history.
- [ ] On a Ljubljana spring daylight-saving transition date, try a nonexistent local time such as 02:30; it is rejected. On the autumn transition date, the repeated 02:30 time uses the earlier occurrence; the same local start time cannot be added twice.

## Cancellation, rejection and appointment disposition

- [ ] Open the Reject dialog for the only active reservation on a slot. Verify the service, reference, date/time range, participant count, payment status and two radio options, with release selected by default. Close the dialog once and check that nothing changed. Confirm rejection with release selected, then verify the original appointment is available exactly once, the reservation is in history and no outstanding payment is counted.
- [ ] Reject a different pending reservation with Remove selected. Verify the appointment disappears from Appointments, public booking and Calendar while the reservation stays in history. Create a new appointment at the removed time; it is accepted when no other appointment overlaps.
- [ ] Confirm a pay-at-appointment reservation, then cancel it with release selected. Verify the appointment returns, the unpaid payment becomes Cancelled and the outstanding balance falls to zero. Cancel another booked appointment with Remove selected and verify it disappears without deleting the reservation or payment history.
- [ ] Book a paid card appointment and cancel it. Verify the dialog displays the full simulated refund amount. Confirm with either disposition and check that the reservation is Cancelled, the payment is Refunded, received and refunded amounts are preserved, and revenue decreases once. Try a repeated cancellation or refund; neither is possible. Repeat the other disposition with a fresh card booking.
- [ ] Cancel an ongoing appointment with release selected. Its start is in the past, so the slot is not restored. Verify the feedback and history. After a successful release, delete that appointment (cancel the deletion once, then confirm). The historical reservation remains and its slot does not return.
- [ ] Create a service with just one future appointment and book it. Increase the service duration while preserving the original occupied interval, then add an adjacent future appointment at the original end (choose a different service). If releasing the original would overlap using the new duration, verify cancellation or rejection preserves history but leaves the conflicting source appointment unavailable.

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
- [ ] Verify the method filter offers card and payment at the appointment, and the status filter includes
  Pending, Paid, Unpaid, Refunded and Cancelled. Check that Clear filters restores all records.
  Filters affect the list only. The six totals always describe the entire appointment ledger.
- [ ] In Settings, disable each method separately and check the effect using **Open booking preview**
  in the same tab and language. Confirm that settings has only the two method toggles.
- [ ] Enter sample cancellation and refund policy text in both languages and verify that it appears
  in the booking review. Confirm there are no amount, percentage, or payment-plan settings.
- [ ] Turn off all methods and verify a priced booking stops at the payment step with an explanation. Restore defaults to reset settings. Refresh to also reset the example payment records.
- [ ] On a phone, check that the payment cards and detail dialog fit on screen. Tab through methods and admin controls on a desktop and try closing the payment dialog with Escape.

### Appointment payment lifecycle

Use the same tab and locale for each sequence. Refresh to restore the seed data between independent
checks. All actions are simulated. The initial 17 payments should show €420 net received, €215
outstanding, €90 refunded, seven paid, five unpaid and one pending card payment. Two refunded and
two cancelled payments remain in the ledger. Unpaid on-site bookings awaiting approval contribute
to outstanding balances, but collection requires confirmation of the linked reservation.

1. [ ] Open H in Payments. Verify the prompt to confirm the reservation first and no collection button.
   Follow **Open reservations**, confirm H and return. Choose **Mark as paid** and confirm €40. Expect Paid,
   €40 received, €0 outstanding, a new timestamp and no change to the confirmed reservation or occupancy.
2. [ ] Open L, choose **Mark as paid**, then Cancel. Repeat with Escape. Check status, amounts,
   history and totals remain unchanged. Keyboard focus should return to the action.
3. [ ] Confirm receipt on L with rapid clicks. Only one €60 receipt and one Paid history entry can appear.
   Reopen L and verify the collection action is gone.
4. [ ] Inspect paid A. Check the green read-only badge and success message. There is no status dropdown,
   Save status button, way to revert to Unpaid or second collection action.
5. [ ] Open F, a completed paid visit. Start a refund, cancel once and check nothing changed. Confirm a
   €60 refund. Check €60 received, €60 refunded, €0 outstanding and unchanged reservation history.
   Repeat with standalone DEMO-1001. Neither offers reservation cancellation or invented booking details.
6. [ ] For active G, refund the payment only. Confirm the explanation and amount. Check G is still
   confirmed, 9/10 places remain occupied and no new balance or unpaid record appears.
7. [ ] From paid A, choose **Cancel reservation and refund payment**. Try backing out, then confirm
   with release selected. Check one full refund, a cancelled reservation and one available slot.
   After a reset, repeat with removal selected and verify that the slot disappears.
8. [ ] Open E and DEMO-1005. Check full receipt and refund amounts, zero balance and no modification
   buttons. Try rapid confirmation of another refund and verify only one refund entry and one deduction.
9. [ ] Confirm B without collecting payment, then cancel the reservation. Verify a €45 Cancelled
   payment with the original Unpaid entry, zero received, zero refunded and zero outstanding.
10. [ ] Reject H while pending. Verify payment history changes from Unpaid to Cancelled, two places
    are released and no refund occurs. Seeded rejected D should already follow the same rule.
11. [ ] Inspect D, DEMO-1006 and a newly cancelled unpaid reservation. Check the grey cancellation
    message and absence of collection, refund or reopen actions.
12. [ ] Open DEMO-1002. Verify the amber waiting-for-card message, no collection or status controls
    and no outstanding amount. A new successful simulated card booking still creates one Paid payment
    and one Confirmed reservation. Production card status will depend on verified Stripe events.
13. [ ] Expand history for E and for a newly collected and refunded payment. Check chronological receipt
    and refund times, their own CET/CEST labels, and agreement with payment history in Reservation details.
14. [ ] Inspect G. Expect three participants, €20 each, €60 total and a single payment. Check its
    reference, original service name, date, time range, payment method and reservation status.
15. [ ] Inspect C. Verify nine participants and €50 for the whole booking. The amount must stay €50
    regardless of the number of participants.
16. [ ] With fresh data, refund G only. Net received should fall from €420 to €360 and total refunded
    should rise from €90 to €150. The paid count falls by one. Outstanding stays at €215.
17. [ ] Reset and cancel B after confirming its reservation without collecting. Outstanding should fall
    from €215 to €170 and unpaid count from five to four. Revenue, refunds and pending card count stay fixed.
18. [ ] Verify K has no payment record. Book and confirm another free group reservation. Check that
    all six metrics and the payment list are unchanged. Meditation purchases also leave these totals alone.
19. [ ] Cancel G and refund from Payments. The dialog explains why removal is unavailable. Verify
    6/10 places remain occupied, H and I retain their statuses and amounts, and only G is refunded.
20. [ ] Repeat in Slovenian and English. Check titles, amount formatting, status badges, confirmation
    questions, success messages, history and the simulation notice.
21. [ ] On a narrow phone, inspect payment details and both confirmation dialogs. Verify wrapping,
    touch targets and scrolling. On desktop use Tab, Shift+Tab, Enter and Escape. Check focus returns
    appropriately when a changed payment disappears from a filtered list.
22. [ ] Edit the children's workshop price, name and pricing mode. Reopen G and check its original
    €20 unit price, €60 total and original name. Its full refund must still be €60.
23. [ ] Open L, a confirmed visit from yesterday. Collect the original €60 and verify the reservation
    stays in history. A refund is available after collection, but reservation cancellation is unavailable.
24. [ ] Refund G only, then cancel G in Reservations. Check the already-refunded notice, exactly one
    refund in history, no second revenue deduction and a single release of three places.

## Project checks

```bash
npm run typecheck
npm run lint
npm run build
```

The same build can be used for a Vercel preview without adding any environment variables.
