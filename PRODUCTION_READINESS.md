# Production Readiness

## Required Configuration

Configure these values in the production environment:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `NEXT_PUBLIC_APP_URL`
- `CARRIER_WEBHOOK_SECRET`
- `CARRIER_API_BASE_URL`
- `CARRIER_API_TOKEN`
- Carrier API must expose `POST /quotes` and `GET /services`
- `ADDRESS_VALIDATION_API_BASE_URL`
- `ADDRESS_VALIDATION_API_TOKEN`
- `CUSTOMS_TAX_API_BASE_URL`
- `CUSTOMS_TAX_API_TOKEN`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `ORIGIN_ADMIN_EMAIL`
- `ORIGIN_ADMIN_PASSWORD`

Use the credential-source comments in the root `.env` file. Never commit real credentials.

## Validation Commands

```powershell
npm run check:env
npm run lint
npm test
npm run build
npm run preflight
```

`npm run check:env` validates production credentials and fails on missing or malformed values.

`npm run preflight` validates production environment shape and database
connectivity. Set `PREFLIGHT_STRIPE_CHECK=true` only when an intentional,
read-only Stripe API connectivity check is approved; it performs no checkout or
payment mutation.

## Deployment

1. Set all variables in the Vercel project.
2. Add both `globallinkenterprise.online` and `www.globallinkenterprise.online`
   in the Vercel project's Domains settings, configure DNS with Vercel's
   records, and make `www` primary.
3. Set `NEXTAUTH_URL` and `NEXT_PUBLIC_APP_URL` to
   `https://www.globallinkenterprise.online`.
4. Use the production database connection string.
5. Run `npx prisma db push` only for an intentionally unmanaged development database.
6. For a migration-managed production database, create and apply a Prisma migration before deployment.
7. Deploy from the `main` branch.
8. Confirm `/api/health` returns `200` and `status: "ready"`.

## Smoke Test

Start the production server or point `SMOKE_BASE_URL` to a deployed environment:

```powershell
$env:SMOKE_BASE_URL="https://your-production-domain"
npm run smoke
```

The smoke test verifies:

- Health and database readiness
- Unknown tracking-number handling
- Public API-key protection

## Launch Checklist

- [ ] Production environment validation passes
- [ ] Database is reachable from the deployed environment
- [ ] Stripe checkout and webhook processing are tested
- [ ] Carrier webhook signatures are tested
- [ ] Label, cancellation, and pickup flows are tested
- [ ] Payment receipts and refunds are tested
- [ ] Claims and admin role permissions are tested
- [ ] API keys and signed webhooks are tested
- [ ] Error monitoring and alerts are configured
- [ ] Database backup and restore procedures are verified
- [ ] Mobile/PWA installation is tested
- [ ] A complete customer shipment flow passes

Use [LAUNCH_RUNBOOK.md](LAUNCH_RUNBOOK.md) for go/no-go gates, monitoring,
backup/restore, live provider tests, and the end-to-end customer launch flow.
