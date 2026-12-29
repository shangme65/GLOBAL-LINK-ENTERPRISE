# Launch Runbook

This runbook is for a controlled production launch. It complements
`PRODUCTION_READINESS.md`; it does not replace live provider or database
validation.

## Go/no-go gates

Do not launch when any of these are unresolved:

- `/api/health` is not `200` with `status: "ready"` and a connected database.
- Production environment validation fails.
- Database migration state is unknown or schema drift is unverified.
- NOWPayments checkout or webhook processing has not been tested in the target
  environment.
- Carrier webhook signatures and duplicate-event handling have not been tested.
- Backup and restore procedures have not been executed successfully.
- Monitoring and alerts do not reach the on-call owner.

## Pre-deployment

1. Run `npm run check:env`, `npm test`, `npm run lint`, and `npm run build`.
2. Verify the deployed environment and database schema match the approved
   migration/release state.
3. Configure secrets in the deployment platform; never place live secrets in
   source files or logs.
4. Confirm NOWPayments and carrier webhook endpoint URLs and signing secrets.
5. Verify the application domain, `NEXTAUTH_URL`, and
   `NEXT_PUBLIC_APP_URL` match exactly.
   Production URLs should use `https://www.globallinkenterprise.online`; confirm
   both apex and `www` are verified and HTTPS is active in Vercel.
6. Confirm database backup retention and restore ownership are documented.

## Monitoring and alerting

Configure alerts for:

- `/api/health` degraded/unreachable for the agreed threshold.
- Elevated 5xx/API error rate.
- Payment webhook and NOWPayments checkout failures.
- Carrier webhook failures or signature rejection spikes.
- Database connection and latency failures.
- Job/webhook retry exhaustion.

Every alert should identify the owner and response procedure. Captured logs
must not contain secrets, full payment credentials, or sensitive customer data.

## Database backup and restore

1. Verify the database provider has scheduled backups and a documented retention
   period.
2. Record the backup owner and restore target.
3. Perform a restore in an isolated environment.
4. Run Prisma validation/schema checks and representative read/write smoke
   checks against the restored environment.
5. Record the restore timestamp, duration, outcome, and follow-up actions.

Do not claim recovery has been verified until the restore has completed and
application smoke checks have passed.

## Live provider tests

Use test/sandbox credentials and no real customer data unless the launch plan
explicitly requires production validation.

### NOWPayments

- Create an invoice and let it expire or cancel it.
- Process a successful payment webhook.
- Verify shipment/payment reconciliation.
- Test an underpaid payment, a receipt, and recording a refund.
- Replay a webhook event and verify duplicate-safe handling.

### Carrier and webhooks

- Verify carrier signature rejection and acceptance.
- Replay a signed carrier event and verify duplicate handling.
- Test tracking status transitions.
- Test label, cancellation, and pickup flows with the approved provider.

### Notifications

- Verify email status updates.
- Verify SMS/push configuration only when those channels are enabled.
- Confirm failures are observable and do not block core shipment updates.

## End-to-end customer flow

In a test customer account:

1. Register/login and verify email where required.
2. Create/save sender and recipient addresses.
3. Calculate a quote and create a shipment.
4. Pay for the shipment.
5. Download a label and receipt/invoice.
6. Track the shipment publicly and in the account.
7. Submit a claim or refund request where applicable.
8. Verify admin permissions, audit entries, and report output.

## Post-launch

- Review health, errors, payment failures, carrier failures, and latency.
- Confirm alerts reached their owners.
- Review logs for credential or sensitive-data exposure.
- Record known issues and owners.
- Schedule the first backup restoration test if not already complete.
