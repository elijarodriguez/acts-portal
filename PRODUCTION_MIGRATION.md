# Production migration status

The application currently runs on native Node.js and SQLite for local development. Production migration is isolated on the `production-migration` branch.

## Adapter boundary

- `config.js` centralizes production environment variables.
- `storage.js` is the local storage implementation.
- Supabase uses `SUPABASE_SECRET_KEY` for server-only operations; the older `SUPABASE_SERVICE_ROLE_KEY` remains supported as a compatibility fallback.
- Never expose `SUPABASE_SECRET_KEY` to browser code or commit it to Git.
- Future Supabase Storage code must implement the same storage contract before the routes are switched.
- The current local video routes remain unchanged until the cloud adapter is tested.

## Next migration steps

1. Introduce a database repository layer so routes no longer call SQLite directly.
2. Implement the Supabase/Postgres repository against `supabase/schema.sql`.
3. Implement private Supabase Storage signed playback and download URLs.
4. Add a data export/import validation command.
5. Add Resend as a separate notification service.
6. Run local and production-adapter tests before switching deployment traffic.

## Render deployment

- `render.yaml` defines the initial Node.js web service and required secret names.
- Add the actual values in Render’s environment settings; never commit secrets.
- Configure `PUBLIC_URL` with the final HTTPS domain before generating QR codes.
- The current SQLite implementation is not the final production database. Complete the Postgres repository migration before public launch.
