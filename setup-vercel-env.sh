#!/bin/bash
# Vercel Environment Variables Setup Script
# This script sets all required environment variables for production

echo "🚀 Setting up Vercel Environment Variables..."
echo ""
echo "⚠️  Make sure you're logged in to Vercel CLI first!"
echo "Run: vercel login"
echo ""
read -p "Press Enter to continue or Ctrl+C to cancel..."

# Set environment for Production, Preview, and Development
ENV_SCOPE="production,preview,development"

echo ""
echo "Setting DATABASE_URL..."
echo "postgresql://neondb_owner:npg_GLBYgi9yt2rS@ep-holy-pine-at5uymor-pooler.c-9.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require" | vercel env add DATABASE_URL $ENV_SCOPE

echo ""
echo "Setting NEXTAUTH_URL..."
echo "https://global-link-enterprise.vercel.app" | vercel env add NEXTAUTH_URL production
echo "https://global-link-enterprise.vercel.app" | vercel env add NEXTAUTH_URL preview

echo ""
echo "Setting NEXTAUTH_SECRET..."
echo "global-link-enterprise-secret-2026-production-ready" | vercel env add NEXTAUTH_SECRET $ENV_SCOPE

echo ""
echo "Setting NEXT_PUBLIC_APP_NAME..."
echo "Global Link Enterprise" | vercel env add NEXT_PUBLIC_APP_NAME $ENV_SCOPE

echo ""
echo "Setting NEXT_PUBLIC_APP_URL..."
echo "https://global-link-enterprise.vercel.app" | vercel env add NEXT_PUBLIC_APP_URL production
echo "https://global-link-enterprise.vercel.app" | vercel env add NEXT_PUBLIC_APP_URL preview

echo ""
echo "Setting ORIGIN_ADMIN_EMAIL..."
echo "admin@globallink.com" | vercel env add ORIGIN_ADMIN_EMAIL $ENV_SCOPE

echo ""
echo "Setting ORIGIN_ADMIN_PASSWORD..."
echo "AdminSecure123!" | vercel env add ORIGIN_ADMIN_PASSWORD $ENV_SCOPE

echo ""
echo "Setting ORIGIN_ADMIN_NAME..."
echo "System Administrator" | vercel env add ORIGIN_ADMIN_NAME $ENV_SCOPE

echo ""
echo "Setting RESEND_API_KEY..."
echo "Enter the Resend API key when prompted:"
vercel env add RESEND_API_KEY $ENV_SCOPE

echo ""
echo "Setting RESEND_FROM_EMAIL..."
echo "Enter a verified Resend sender or domain address when prompted:"
vercel env add RESEND_FROM_EMAIL $ENV_SCOPE

echo ""
echo "✅ All environment variables set!"
echo ""
echo "📝 Next steps:"
echo "1. Go to https://vercel.com/dashboard"
echo "2. Select your project"
echo "3. Go to Settings > Environment Variables"
echo "4. Verify all variables are set correctly"
echo "5. Redeploy your application"
echo ""
echo "🔄 To redeploy, run: vercel --prod"
