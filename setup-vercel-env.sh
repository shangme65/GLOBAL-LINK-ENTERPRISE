#!/bin/bash
# Vercel Environment Variables Setup Script
# Prompts for every value. Never write credentials into this file.
set -euo pipefail

echo "Setting up Vercel environment variables for production."
echo "Log in first with: vercel login"
echo ""
read -r -p "Press Enter to continue or Ctrl+C to cancel..."

add_variable() {
  echo ""
  echo "$1: $2"
  vercel env add "$1" production
}

add_variable DATABASE_URL "PostgreSQL connection string"
add_variable NEXTAUTH_URL "https://www.globallinkenterprise.online"
add_variable NEXTAUTH_SECRET "a new random value, e.g. from: openssl rand -base64 32"
add_variable NEXT_PUBLIC_APP_NAME "Global Link Enterprise"
add_variable NEXT_PUBLIC_APP_URL "https://www.globallinkenterprise.online"
add_variable ORIGIN_ADMIN_EMAIL "owner email address, not already registered on the site"
add_variable ORIGIN_ADMIN_PASSWORD "a unique, strong password"
add_variable ORIGIN_ADMIN_NAME "owner display name"
add_variable RESEND_API_KEY "Resend API key"
add_variable RESEND_FROM_EMAIL "verified Resend sender address"

echo ""
echo "All environment variables set. Redeploy with: vercel --prod"
