# Vercel Environment Variables Setup

## Required Environment Variables for Production

Update these environment variables in your Vercel dashboard:

### 1. Database Configuration
```
DATABASE_URL=<set securely in Vercel from your database provider>
```

### 2. NextAuth Configuration
```
NEXTAUTH_URL=https://www.globallinkenterprise.online
NEXTAUTH_SECRET=<generate a unique 32+ character secret in Vercel>
```

### 3. App Configuration
```
NEXT_PUBLIC_APP_NAME=Global Link Enterprise
NEXT_PUBLIC_APP_URL=https://www.globallinkenterprise.online
```

### 4. Email Configuration (Optional - for email verification)
```
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=sender@verified-domain.com
```

### 5. Admin Account Configuration
```
ORIGIN_ADMIN_EMAIL=<your administrator email>
ORIGIN_ADMIN_PASSWORD=<set a unique strong password in Vercel>
ORIGIN_ADMIN_NAME=System Administrator
```

---

## How to Update Vercel Environment Variables

### Method 1: Vercel Dashboard (Recommended)

1. Go to https://vercel.com/dashboard
2. Select your project: **global-link-enterprise**
3. Click **Settings** tab
4. Under **Domains**, add both `globallinkenterprise.online` and
   `www.globallinkenterprise.online`; configure DNS using Vercel's records and
   make the `www` domain primary.
5. Click **Environment Variables** in the left sidebar
6. For each variable:
   - Click **Add New**
   - Enter the **Key** (e.g., `DATABASE_URL`)
   - Enter the value from the relevant provider or a newly generated secret;
     replace all placeholders and never use placeholder text as credentials.
   - Select the environments appropriate for each value; use the production
     domain for production and the matching preview/local URL elsewhere.
   - Click **Save**

### Method 2: Using Vercel CLI (Alternative)

If you want to use the CLI, first install it:

```bash
npm install -g vercel
```

Then login and set variables:

```bash
vercel login
vercel env add DATABASE_URL production
# Paste the value when prompted
```

---

## Environment Variable Checklist

- [ ] DATABASE_URL (PostgreSQL connection string)
- [ ] NEXTAUTH_URL (https://www.globallinkenterprise.online)
- [ ] NEXTAUTH_SECRET (Authentication secret)
- [ ] NEXT_PUBLIC_APP_NAME
- [ ] NEXT_PUBLIC_APP_URL (https://www.globallinkenterprise.online)
- [ ] RESEND_API_KEY (Resend API key)
- [ ] RESEND_FROM_EMAIL (Verified Resend sender or domain address)
- [ ] ORIGIN_ADMIN_EMAIL
- [ ] ORIGIN_ADMIN_PASSWORD
- [ ] ORIGIN_ADMIN_NAME

---

## Important Notes

### Production vs Development URLs

**Local Development:**
- NEXTAUTH_URL=http://localhost:3000
- NEXT_PUBLIC_APP_URL=http://localhost:3000

**Production (Vercel):**
- NEXTAUTH_URL=https://www.globallinkenterprise.online
- NEXT_PUBLIC_APP_URL=https://www.globallinkenterprise.online

### Security Best Practices

1. **Never commit `.env` or `.env.local` files to Git** (already in .gitignore)
2. **Use different passwords for production** if needed
3. **Rotate secrets regularly**
4. **Enable Vercel's "Encrypted" option** for sensitive values

### After Updating Variables

1. Go to **Deployments** tab
2. Click the **three dots** on the latest deployment
3. Click **Redeploy**
4. Wait for deployment to complete
5. Test admin initialization at: https://www.globallinkenterprise.online/admin/setup

---

## Troubleshooting

### Admin initialization fails
- Check that `DATABASE_URL` is correct
- Verify `ORIGIN_ADMIN_*` variables are set
- Check Vercel function logs for errors

### Authentication not working
- Ensure `NEXTAUTH_URL` matches your Vercel URL
- Verify `NEXTAUTH_SECRET` is set
- Check that URL doesn't have trailing slash

### Database connection errors
- Verify Neon database is active (not paused)
- Check connection string format
- Ensure `sslmode=require` is included
