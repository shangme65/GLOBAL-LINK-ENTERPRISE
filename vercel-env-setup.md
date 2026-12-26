# Vercel Environment Variables Setup

## Required Environment Variables for Production

Update these environment variables in your Vercel dashboard:

### 1. Database Configuration
```
DATABASE_URL=postgresql://neondb_owner:npg_GLBYgi9yt2rS@ep-holy-pine-at5uymor-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

### 2. NextAuth Configuration
```
NEXTAUTH_URL=https://global-link-enterprise.vercel.app
NEXTAUTH_SECRET=global-link-enterprise-secret-2026-production-ready
```

### 3. App Configuration
```
NEXT_PUBLIC_APP_NAME=Global Link Enterprise
NEXT_PUBLIC_APP_URL=https://global-link-enterprise.vercel.app
```

### 4. Email Configuration (Optional - for email verification)
```
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=sender@verified-domain.com
```

### 5. Admin Account Configuration
```
ORIGIN_ADMIN_EMAIL=admin@globallink.com
ORIGIN_ADMIN_PASSWORD=AdminSecure123!
ORIGIN_ADMIN_NAME=System Administrator
```

---

## How to Update Vercel Environment Variables

### Method 1: Vercel Dashboard (Recommended)

1. Go to https://vercel.com/dashboard
2. Select your project: **global-link-enterprise**
3. Click **Settings** tab
4. Click **Environment Variables** in the left sidebar
5. For each variable:
   - Click **Add New**
   - Enter the **Key** (e.g., `DATABASE_URL`)
   - Enter the **Value** (copy from above)
   - Select environments: **Production**, **Preview**, **Development** (all three)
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
- [ ] NEXTAUTH_URL (Your Vercel app URL: https://global-link-enterprise.vercel.app)
- [ ] NEXTAUTH_SECRET (Authentication secret)
- [ ] NEXT_PUBLIC_APP_NAME
- [ ] NEXT_PUBLIC_APP_URL (Your Vercel app URL)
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
- NEXTAUTH_URL=https://global-link-enterprise.vercel.app
- NEXT_PUBLIC_APP_URL=https://global-link-enterprise.vercel.app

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
5. Test admin initialization at: https://global-link-enterprise.vercel.app/admin/setup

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
