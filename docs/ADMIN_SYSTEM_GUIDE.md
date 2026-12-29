# Admin System Guide

## Roles

Roles are defined in `src/lib/roles.ts`.

| Ability | Staff | Moderator | Owner (`ADMIN`) |
|---|---|---|---|
| Shipments, claims, reports, webhooks, reconciliation, view pricing | yes | yes | yes |
| Edit pricing, view all payments, audit logs | no | yes | yes |
| Open `/staffs`, switch members between Member and Staff | no | yes | yes |
| Appoint or remove moderators | no | no | yes |
| Issue refunds | no | no | yes |
| Permanently delete a member | no | no | yes |

- `ADMIN` cannot be assigned from the site.
- The original owner (`isInitialAdmin`) cannot be demoted or deleted, and nobody
  can change their own role.
- API routes read the current role from the database, so role changes and
  deletions apply to sessions that are already open.

## Create the owner account

1. Set `ORIGIN_ADMIN_EMAIL`, `ORIGIN_ADMIN_PASSWORD` (at least 8 characters) and
   optionally `ORIGIN_ADMIN_NAME` in the environment. Use an email address that
   is not already registered on the site.
2. Open `/setup-admin` and press **Initialize Admin**.
3. Press **Login as Admin** and sign in with those credentials.

Once an admin exists, the page only offers the login button. It never shows
configuration details; if setup fails, the reason is in the server logs.

## Add staff

1. The person registers a normal account.
2. The owner or a moderator opens `/staffs`, finds them under **Registered
   members**, and selects a role.

Deleting a member also deletes their shipments, payments, claims and audit
entries. This cannot be undone.

## Pages

- `/setup-admin`: first-time owner setup (public)
- `/staffs`: staff management (owner and moderators)
- `/admin/dashboard`: staff dashboard (all staff)

`/admin/setup` and `/admin/users` redirect to their replacements.

## Database migration for the new roles

`20261229120000_staff_and_moderator_roles` converts `OPERATIONS` and `SUPPORT`
users to `STAFF`. Back up the database first, and apply the migration right
around the deploy, because older code cannot read the new roles.

If the database uses Prisma migration history:

```bash
npx prisma migrate deploy
```

If it was created with `prisma db push`, `migrate deploy` stops with error
P3005. Run the SQL directly instead:

```bash
npx prisma db execute --schema prisma/schema.prisma --file prisma/migrations/20261229120000_staff_and_moderator_roles/migration.sql
```

Do not use `prisma db push` for this change. It does not convert existing roles.
