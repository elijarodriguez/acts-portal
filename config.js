'use strict';

const fs = require('fs'), path = require('path');
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([^#=]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match && !process.env[match[1].trim()]) process.env[match[1].trim()] = match[2];
  }
}

const env = name => (process.env[name] || '').trim();

module.exports = {
  isProduction: env('NODE_ENV') === 'production',
  publicUrl: env('PUBLIC_URL'),
  port: Number(env('PORT') || 3000),
  databaseUrl: env('DATABASE_URL'),
  supabaseUrl: env('SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL'),
  supabasePublishableKey: env('SUPABASE_PUBLISHABLE_KEY') || env('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'),
  supabaseSecretKey: env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY'),
  supabaseJwksUrl: env('SUPABASE_JWKS_URL'),
  supabaseVideoBucket: env('SUPABASE_VIDEO_BUCKET') || 'course-videos',
  resendApiKey: env('RESEND_API_KEY'),
  resendFromEmail: env('RESEND_FROM_EMAIL')
};
