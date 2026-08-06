# ChiaBill Tournaments

Standalone tournament brackets, standings, and match scoreboards for billiard clubs.

## Development

```bash
npm install
npm run dev
```

Set `PUBLIC_APP_URL` when the app is deployed behind a custom domain. It is used for copied public, admin, and match links; internal navigation remains relative.

## Verification

```bash
npm run build
npm test
npm run lint
```

## Deployment

The app is configured for Cloudflare Pages and uses the existing `chiabill-tournaments` D1 database through the `TOURNAMENT_DB` binding.
