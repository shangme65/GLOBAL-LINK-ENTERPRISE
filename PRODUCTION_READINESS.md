# Production Readiness

## Required Configuration

Configure these values in the production environment:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `NEXT_PUBLIC_APP_URL`
- `CARRIER_WEBHOOK_SECRET`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `TWILIO_ACCOUNT_SID`
- `TWILIO_AUTH_TOKEN`
- `TWILIO_FROM_NUMBER`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT`
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `EMAIL_USER`
- `EMAIL_PASSWORD`
- `ORIGIN_ADMIN_EMAIL`
- `ORIGIN_ADMIN_PASSWORD`

Use the credential-source comments in the root `.env` file. Never commit real credentials.

## Validation Commands

```powershell
npm run check:env
npm run lint
npm test
npm run build
```

`npm run check:env` validates production credentials and fails on missing or malformed values.

## Deployment

1. Set all variables in the Vercel project.
2. Use the production database connection string.
3. Run `npx prisma db push` only for an intentionally unmanaged development database.
4. For a migration-managed production database, create and apply a Prisma migration before deployment.
5. Deploy from the `main` branch.
6. Confirm `/api/health` returns `200` and `status: "ready"`.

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
