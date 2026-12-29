# QA service catalog

The `qa` Preview can use a shared Supabase catalog while appointments, reservations, payments and meditations continue to use their existing demo stores. The application uses the existing staff session and publishable key. Apply the following steps to **annaguara-qa**.

## Install in QA

1. Confirm the QA project reference matches the project URL assigned to the Vercel Preview for branch `qa`. Record the app revision and migration versions. The existing [admin profiles migration](../supabase/migrations/20261229000100_admin_profiles.sql), version `20261229000100`, is a prerequisite. The owner reports it is already installed. Leave it in place.
2. Keep `SERVICES_DATA_MODE=demo` during installation. In the QA SQL Editor run the entire [services migration](../supabase/migrations/20261229000200_services.sql), version `20261229000200`. It creates the tables, publication policies, public projection and staff commands. Keep `annaguara_catalog` outside the Data API's exposed schemas.
3. Run the entire [service image migration](../supabase/migrations/20261229000300_service_images.sql), version `20261229000300`. It creates the public `service-images` bucket with a 5 MiB limit, JPEG/PNG/WebP MIME allowlist and staff-only insert policy. If that bucket name already exists, stop and review its contents and policies before reconciling the migration. Confirm the project's global Storage limit permits 5 MiB and that any pre-existing broad object policies do not grant writes to this bucket. Keep the migration versions in the same release ledger as Phase B.
4. Run the [QA seed](../supabase/qa/seed_services.sql) as a separate transaction. It inserts only missing slugs and their two translations. On an empty catalog it preserves positions 1–5. On a populated catalog it appends missing entries in source order. Re-running it preserves UUIDs, translations, status, order and administrator edits, including archived entries.
5. Check the records below before enabling the feature. Set these values in Vercel **Preview → branch qa** and redeploy the reviewed revision. Reuse the two existing public Supabase values. [QA environment guide](./qa-setup.md)

| Variable | QA value |
|---|---|
| `SERVICES_DATA_MODE` | `supabase` |
| `DATA_MODE` | `demo` |
| `APP_ENV` | `qa` |
| `EMAIL_MODE` | `capture` |
| `NEXT_PUBLIC_SUPABASE_URL` | Existing URL for `annaguara-qa` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Existing publishable key for the same project |
| `NEXT_PUBLIC_SITE_URL` | `https://annaguara-git-qa-kjc8.vercel.app` |

For local demo development leave the service flag unset or use `demo`. For an isolated local database, supply its own URL and publishable key, apply the migrations and seed there, and start the app with `SERVICES_DATA_MODE=supabase`. Restart after changing mode. In Supabase mode failed public reads show a localized unavailable message. A successful empty catalog shows the existing empty state.

## Verify the import

Run these read-only queries in the QA SQL Editor. The expected rows apply immediately after a clean seed.

```sql
select s.position, s.slug, s.unit_cents, s.duration_min, s.default_capacity,
       s.pricing_mode, s.participant_term, s.image_path, s.active, s.archived_at,
       array_agg(t.locale order by t.locale) as locales
from public.services s join public.service_translations t on t.service_id = s.id
group by s.id order by s.position;

select s.slug, t.locale, t.name, t.short_description, t.full_description
from public.service_translations t join public.services s on s.id = t.service_id
order by s.position, t.locale;

select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'service-images';
```

| Position | Slug | Cents | Minutes | Capacity | Pricing |
|---:|---|---:|---:|---:|---|
| 1 | individual | 6000 | 60 | 1 | perBooking |
| 2 | children | 2000 | 75 | 10 | perParticipant |
| 3 | growth | 5000 | 90 | 15 | perBooking |
| 4 | harmony | 4500 | 45 | 1 | perBooking |
| 5 | group-meditation | 0 | 45 | 12 | perParticipant |

Expect five active, unarchived rows and ten translation rows, one English and one Slovenian per service. Compare the returned copy and static image paths with the [approved source collection](../lib/demo/services.ts). Individual and Harmony have type `individual`. Only Children uses the participant term `children`.

## Verify access and the editor

- Use the publishable key in a signed-out QA test client. Read `public_services` or call `published_service_catalog()`. Only complete, active, unarchived entries should appear. Verify the projection omits revision and archive timestamps. Direct reads of a private base-table column, direct table writes, calls to the staff catalog or mutation command and uploads must be denied. SQL Editor's default privileged session can bypass RLS. For a read-only role check, run the following in a fresh transaction. [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
- Repeat direct API checks with an ordinary authenticated user and a disabled test staff account. Both get public reads only. An active admin and the owner can read the staff catalog and call the controlled writes. Direct base-table updates/deletes stay closed. Use an expendable QA administrator for revocation checks. [Staff setup](./supabase-admin-setup.md)
- In `/en/admin/services` add a fictional bilingual service priced at zero. Open its details on both localized services pages and follow its booking link. Without a slot its deep link has no times. Change its price and position, deactivate/reactivate it, and reload the public page in a second browser. Save competing edits from two staff windows. After the first save, the stale editor must ask its user to reopen the item. Archive the unused test entry using the existing confirmation. Verify its retained database row has `archived_at` set and that it disappears from the public projection.
- Exercise a newly uploaded JPEG, PNG or WebP including one at the 5 MiB boundary. A larger file and unsupported MIME type should be rejected. Check an existing static image and the replacement on both public locales. Only public service artwork belongs in this bucket. Public object URLs remain retrievable after a service is hidden or archived. The browser uploads an immutable object directly with the staff session, then the service transaction stores its path. A cancelled/failed save or a replacement can leave an unreferenced object. A QA operator may remove it through the Storage API after checking active **and archived** references and outstanding edits. [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Storage access policies](https://supabase.com/docs/guides/storage/security/access-control)

```sql
begin;
set local role anon;
select id, name, "priceCents", "order" from public.public_services order by "order";
select has_column_privilege(current_user, 'public.services', 'archived_at', 'SELECT') as can_read_archive,
       has_table_privilege(current_user, 'public.services', 'DELETE') as can_delete,
       has_function_privilege(current_user, 'public.admin_service_catalog()', 'EXECUTE') as can_read_staff;
rollback;
```

All three privilege flags should be false. Existing open tabs can reload for a fresh catalog. Successful application writes invalidate the localized layouts. Catalog writes and renumbering share a transaction and a database lock. Edits carry the last observed service version. A failed translation rolls back the entire change.

## Booking fixtures and safe reset

The stable slug is the public query value and the demo slot's service ID. Database UUIDs join translations and remain internal to catalog writes. The five seeded slugs retain the original date-relative fixtures, including the two Harmony times on Ljubljana day +10. New services acquire availability only when a staff member creates a demo slot in that tab. Keep the five original slugs, prices, durations and default capacities at their approved values when exercising the existing booking scenarios.

The editor checks that tab's slots and active reservations before archiving or changing a service type, and checks duration conflicts. The server also checks duration changes against the standard demo schedule. The database protects the five seeded slugs from archive and type changes because every new tab recreates those fixtures. Other tabs' custom demo slots and reservations are invisible to the database. Reloading a tab clears its booking edits. Persistent cross-session booking protections depend on the later appointment and reservation migrations.

Use an expendable QA catalog entry for write checks, then archive it. Re-run the additive seed only to import missing originals. To recover edited originals, compare against the approved copy and restore reviewed fields through the editor. Keep the existing UUIDs and the owner's other changes.

For future automated resets, follow section 7 of the [roadmap](./production-roadmap.md). The protected runner needs an independently configured QA project ref, deployment marker, allowed branch/origin and schema version, and a QA-only maintenance role. Acquire an exclusive run lease, fix the Ljubljana anchor date, verify fixture membership and reset only allowlisted fixtures in a transaction. Preserve non-fixture data, staff, schema and Storage. Record slugs, amounts and eventual slot IDs in the manifest and verify two runs at the same anchor. The runner, its credentials and durable slot fixtures are pending. The seed contains no reset or truncation command.

## Rollback

Switch the branch-scoped `SERVICES_DATA_MODE` to `demo` and redeploy QA. Reload both locales and verify the five demo cards and the Harmony selection. Staff authentication and contact capture keep their existing settings. Keep catalog tables, translations and Storage intact so accepted QA changes survive the switch. If database API writes must also be frozen, a QA operator can temporarily revoke execute on `public.manage_service(text,text,timestamptz,jsonb)` from `authenticated` and suspend the bucket insert policy. Restore the reviewed grant and policy before resuming writes. After reconciliation, switch the flag back to `supabase` and redeploy.
