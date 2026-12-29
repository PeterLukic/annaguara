# Supabase staff access for AnnaGuara QA

The login pages are [English](https://annaguara-git-qa-kjc8.vercel.app/en/admin/login) and [Slovenian](https://annaguara-git-qa-kjc8.vercel.app/sl/admin/login). Use them after deploying the Phase B revision. Staff sign in with email and password. Access requires a Supabase-verified session and an active matching row in `public.admin_profiles`. Ordinary bookings remain anonymous and all business records remain in demo mode.

## 1. Configure the QA project and Preview

1. Select **annaguara-qa** in the Supabase Dashboard. Compare the project ref shown in its project URL with the URL assigned to the `qa` Preview in Vercel. Perform the following steps only in that project.
2. Under **Authentication → Sign In / Providers**, enable email/password and turn off **Allow new users to sign up**. Keep anonymous sign-ins and social providers disabled. Dashboard administrators can still provision a user. Auth email has separate settings from the website's contact transport. Use QA-only mail capture before exercising any email-based Auth flows. [Supabase Auth configuration](https://supabase.com/docs/guides/auth/general-configuration)
3. Under **Authentication → URL Configuration**, set Site URL to `https://annaguara-git-qa-kjc8.vercel.app`. Allowlist the two exact localized QA login URLs above if using them as return destinations. For approved local development using this QA project, add the corresponding `http://localhost:3000/en/admin/login` and `/sl/admin/login` URLs. Password sign-in currently returns to an allowlisted **section** on the same origin. Email callbacks are a later feature. Keep unrelated Preview origins out of the list. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
4. In Vercel verify that the existing `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` belong to **annaguara-qa**, with a publishable key beginning `sb_publishable_`. Scope them to Preview branch `qa`. Use `APP_ENV=qa`, `DATA_MODE=demo`, `EMAIL_MODE=capture` and the QA site origin from the [environment guide](./qa-setup.md). The staff clients use only the URL and publishable key. Release and rebuild the reviewed branch when ready so both public values are embedded for that target.

## 2. Apply the migration manually

1. Open the following versioned migration in the repository. In **annaguara-qa → SQL Editor**, confirm the target project and run the entire file as one transaction. If the table already exists, stop and compare its schema and migration history before proceeding. [Admin profiles migration](../supabase/migrations/20261229000100_admin_profiles.sql)
2. Record version `20261229000100`, project ref and execution result in your QA release record. If later adopting a CLI migration ledger, reconcile this manually applied version before issuing a database push.
3. Confirm `public.admin_profiles` has the Auth-user UUID primary/foreign key, constrained role, inactive default, timestamps, update trigger and enabled RLS. Authenticated API users have SELECT with a policy limited to their own active row. Client roles have no INSERT, UPDATE or DELETE grants or policies. Empty table is the expected initial state. The migration neither creates users nor assigns privileges based on registration order or user-editable metadata. [Supabase API access control](https://supabase.com/docs/guides/api/securing-your-api)

## 3. Provision and verify the first owner

1. Independently confirm the designated owner with the business owner. In **Authentication → Users → Add user → Create user**, choose the QA staff email, a unique strong password and the dashboard's option to confirm the user. Use **Create user** for administrator provisioning. An email invitation initiates a different flow. Transfer credentials through your approved private channel.
2. Open that user in the QA Dashboard. Copy the **User UID** and compare the email with the identity you verified. In the QA SQL Editor, replace the placeholder UUID and run this lookup. Check the returned ID, address and confirmation timestamp before granting access.

   ```sql
   select id, email, email_confirmed_at
   from auth.users
   where id = '<verified-qa-user-uuid>'::uuid;
   ```

3. Replace the same UUID and the display name in the following statement. Run it as a trusted QA database administrator. Exactly one returned active owner row is expected. Zero rows indicates an unconfirmed or missing user. A duplicate-key error means a profile already exists and should be reviewed separately.

   ```sql
   insert into public.admin_profiles (id, display_name, role, is_active)
   select id, '<approved display name>', 'owner', true
   from auth.users
   where id = '<verified-qa-user-uuid>'::uuid
     and email_confirmed_at is not null
   returning id, display_name, role, is_active;
   ```

4. Provision additional staff manually by the same verified-UUID procedure with `role = 'admin'`. Both roles can use the current demo administration. Profile creation and role changes are operator tasks even for an application owner. No service-role key belongs in Vercel or the browser for this feature.

## 4. QA acceptance checks

Use separate browser sessions for the following checks and fictional data for demo operations. Record the deployment commit, locale and result. Do not copy passwords, cookies or access tokens into the record.

| Case | Expected observation |
|---|---|
| Signed out | Open `/en/admin/bookings` directly and `/sl/admin` separately. Each opens its own language's login page, without admin content. Open public services, booking and contact independently. |
| Owner/admin | Use an active staff account. Submit the password form and observe the requested section, or dashboard for a direct login. Visit another section, reload and switch locale. Repeat with the other staff role. |
| Invalid credentials | Check localized email/password validation, visibility control, pending state and generic credential error. No public registration is offered. Verify signup is disabled in the project configuration as well. |
| Auth user without a profile | A correctly authenticated QA non-staff user gets an access-denied message and cannot read admin content. Confirm a direct request to a protected section also denies access. |
| Disabled profile / revoked while open | Use a separate test admin and set its `is_active` to false as the database operator. Refresh a protected page, then try saving from an already-open admin tab. Both should require sign-in or show denied access. Preserve at least one active owner. |
| Session refresh | Keep a staff session past access-token expiry, then load another admin route. Verify access continues after refresh with fresh cookies, the language stays selected and the response is private/no-store. A revoked or expired session must return to login. |
| RLS and grants | From a QA test client using the publishable key, anonymous reads must fail. An authenticated user can see at most their own active row. Verify direct attempts to insert a profile or change its role/activation are denied. Dashboard SQL Editor normally runs with elevated privileges and is unsuitable for these user-role checks. |
| Logout | Use **Sign out / Odjava** from the staff header. Reopen an admin URL and refresh it. The former session cannot render it. Public pages remain available. |
| Unavailable configuration | In an isolated local configuration with either public Supabase value missing, both login pages explain unavailability and protected requests stay closed. A database or Auth service error must never grant access. |

The proxy refreshes cookies before next-intl creates its forwarded request. Each protected entry page and each staff demo mutation checks the user and active profile on the server. The demo mutations themselves still change only browser memory. A future database write must repeat authorization at the actual write boundary and enforce corresponding grants/RLS. [Supabase SSR clients](https://supabase.com/docs/guides/auth/server-side/creating-a-client) · [Verified user lookup](https://supabase.com/docs/reference/javascript/auth-getuser)

## 5. Rollback, recovery and pending work

- For a broken release, restrict the QA deployment or block both localized admin paths at ingress while reverting to a compatible **protected** revision. An earlier prototype revision exposed admin publicly. Keep the table, RLS and audit timestamps through application rollback. Removing the public configuration disables staff access on the next build.
- To revoke access, a trusted QA operator sets `is_active = false` for the verified UUID and revokes Auth sessions if necessary. To recover a locked-out owner, verify identity outside the application, compare the Auth UID, and have a trusted operator restore the correct active row or provision a replacement deliberately. Never promote a user based on order, an email supplied by the browser or editable metadata.
- Password recovery pages, recovery token exchange/expiry and bilingual recovery email are pending. Until implemented, handle staff password issues through the verified project administrator and the approved QA-only channel. MFA enrollment, challenge, recovery codes and enforcement for staff remain a separate production prerequisite. Production project configuration and live checks require a separate release decision.
