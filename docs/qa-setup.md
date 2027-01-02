# AnnaGuara environment setup

The application branch `qa` feeds the QA Vercel Preview. Use the branch deployment [AnnaGuara QA](https://annaguara-git-qa-kjc8.vercel.app). The owner reports that the branch, Preview and Supabase project `annaguara-qa` exist. Confirm deployment protection, branch scopes and the deployed revision in Vercel before running hosted checks.

| Setting | Local development | Preview, branch `qa` | Production, branch `main` |
|---|---|---|---|
| `APP_ENV` | `local` (default) | `qa` | `production` |
| `DATA_MODE` | `demo` (default) | `demo` | `demo` in this release |
| `SERVICES_DATA_MODE` | `demo` (default) | `supabase` after the Phase C migrations and seed | `demo` pending release approval |
| `APPOINTMENTS_DATA_MODE`, `RESERVATIONS_DATA_MODE` | `demo` (default) | `supabase` after the D2 and E2 setup | `demo` pending release approval |
| `NOTIFICATIONS_DATABASE_URL`, `CRON_SECRET` | Unset | In step 7 of the [email rollout](./transactional-email-setup.md#roll-out-in-qa), with the login `annaguara_mailer_v2` | Unset pending release approval |
| `EMAIL_MODE` | `capture` (default) | `capture` | `live` for explicitly enabled contact delivery |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://annaguara-git-qa-kjc8.vercel.app` | Approved canonical HTTPS origin |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Local or approved QA project when exercising staff login | Existing public URL and publishable key of `annaguara-qa` | Separate production project if/when staff auth is approved |
| `QA_CAPTURE_KEY` | Optional private random key of at least 32 characters | Optional private key shared only with the trusted verification runner | Unset |
| `QA_EMAIL_SINK` | Unset | Only for `EMAIL_MODE=test-sink`, e.g. `inbox@qa.invalid` | Unset |
| `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL` | Unset | Unset | Private Resend sending key, verified sender and approved operational mailbox |

### Configure the Preview

1. In Vercel project settings, confirm that Git Production Branch is `main`. Keep `qa` as a Preview branch. Protect both branches in GitHub as agreed with the owner.
2. In Environment Variables select **Preview**, scope the QA values above specifically to **qa**, and check for inherited Preview-wide credentials. QA email is capture-only. Keep `RESEND_API_KEY`, `EMAIL_FROM`, `ADMIN_EMAIL` and any Resend webhook secret out of Preview, along with all privileged database keys. Configure the Preview's access protection for staff/test runners.
3. Keep Vercel's system environment variables enabled. Contact checks `VERCEL=1`, `VERCEL_ENV=preview` and `VERCEL_GIT_COMMIT_REF=qa`. If supplied, `VERCEL_TARGET_ENV` must match the Vercel environment. On Production the allowed combination is `production`, `main`, and the production Node runtime. Let Vercel supply this metadata. Missing or inconsistent hosted configuration causes contact POSTs to return 503.
4. Redeploy `qa` after updating values, especially public values embedded at build time. Confirm the deployment's branch, commit and alias. Configure the staff project using the [Supabase admin setup](./supabase-admin-setup.md). For the shared QA service catalog, follow the [service catalog setup](./supabase-services-setup.md). Persistent bookings and payments follow the [public booking setup](./supabase-public-booking-setup.md) and booking notices the [transactional email setup](./transactional-email-setup.md). Meditations and their sales continue to use browser demo data.

For local development, run `npm run dev` and open `/sl` or `/en`. The contact defaults capture even when an existing local file has Resend credentials. No provider keys are needed for capture. Keep secret environment files ignored. For a future production cutover, configure the Production column independently, review both public contact addresses and the operational recipient with the owner, and deploy only the approved revision. [Vercel environment variables](https://vercel.com/docs/environment-variables) · [Vercel system metadata](https://vercel.com/docs/environment-variables/system-environment-variables)

### Verify email isolation

This section covers the contact form. Booking notices are captured in the QA database as described in the [email setup](./transactional-email-setup.md). Both offline modes render the contact notification inside the request. Capture sets From, To and Reply-To to `contact@capture.invalid`. The QA test-sink uses the configured `.invalid` mailbox for all three. Neither mode calls Resend. The message expires at the end of the request. There is no public inbox, message log or cross-instance capture store. Throttling is five attempts per 15 minutes per client on each warm process. Local requests share a bucket. Cold starts and multiple workers limit the effectiveness of this in-memory throttle.

For a future hosted check, first verify the QA deployment scope and capture mode. Use only a fictional fixture. A trusted runner can set a fresh UUID in the request header `X-AnnaGuara-Capture-Nonce` and POST the contact form JSON to `/api/contact`. Include first/last name, email, optional phone, subject, message (at least 10 characters), `consent: true`, `website: ""` and `locale`. A successful capture returns the existing JSON `{"success":true}`. When the private key is configured, verify the `X-AnnaGuara-Capture-Receipt` response header against this calculation in the runner:

```js
const from = "contact@capture.invalid"; // use the configured sink for test-sink
const subject = `AnnaGuara Contact: ${fixture.subject}`;
const body = [
  `Name: ${fixture.firstName} ${fixture.lastName}`, `Email: ${fixture.email}`,
  `Phone: ${fixture.phone || "Not provided"}`, `Subject: ${fixture.subject}`,
  "", "Message:", fixture.message
].join("\n");
const expected = createHmac("sha256", process.env.QA_CAPTURE_KEY)
  .update(JSON.stringify([nonce, from, [from], from, subject, body])).digest("hex");
```

Import `createHmac` from `node:crypto` in the runner. Use trimmed fixture fields as in the form. Keep the key out of the browser and the request. A filled honeypot yields the same success body with no receipt. Invalid fields return 400, malformed JSON preserves the current 500, and throttling returns 429 with `Retry-After`. Test provider rejection (502), transport exceptions (500) and allowed production delivery using a mock fetch only.

### Rollback

Disable access to a faulty QA Preview or redeploy the last known **capture-safe** QA revision. A pre-isolation revision can send mail when it has credentials. Keep all provider credentials out of Preview regardless of revision. Older deployments stay reachable at their direct URLs with their original variables. For booking notices, follow the [email rollback](./transactional-email-setup.md#pause-and-roll-back). For production, restore the previous approved contact deployment with its own scoped configuration. For staff auth regressions, keep admin access closed and follow the recovery instructions in the Supabase guide.

### Copy awaiting owner review

The Slovenian contact introduction, both privacy pages and the demo settings/walkthrough still describe contact as disabled. English and Slovenian display different public email addresses. Confirm intended wording and addresses separately from the private Resend recipient.
