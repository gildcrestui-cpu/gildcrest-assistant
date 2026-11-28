# Community deployment and release validation

## Working source
Gildcrest Assistant has 22 registered slash commands. The development branch includes the Cloudflare network compatibility fixes and the corrected CurseForge changelog renderer. The last recorded local regression gate passed 13/13 suites. The deployed configuration and credentials are not stored in this repository. This documentation update does not deploy code.

## Safe deployment
Use Node.js 22 or newer. Run `node run-tests.mjs`. Preserve the existing local Wrangler file, including release KV binding, cron schedule, beta IDs, optional notification role ID and Worker secrets. The checked-in configuration is a template, not a replacement for the live configuration. Dry-run with `npx.cmd wrangler deploy --dry-run --config wrangler.community.toml` and inspect the target and bindings before deploying. No command re-registration is needed for the current fixes.

## Confirmed live validation
- Staff diagnostics and Discord network response handling.
- Support ticket creation and closure with message history retained.
- Bug report creation and status change.
- Release notification unsubscribe.
- Addon minimal diagnostics and XIVL1 layout sharing.
- Beta role grant; the owner subsequently acknowledged successful testing.
- CurseForge API key, KV binding and 15-minute trigger configured; first cached release confirmed (file 9856939).
- Actual changelog retrieval and corrected bullet/heading formatting confirmed in Discord.

## Regular-member security validation — passed (owner-confirmed, 2026-11-27)
The server owner explicitly confirmed all eight regular-member checks:
- [x] Staff-only channels are hidden.
- [x] Other members' private tickets are hidden.
- [x] Beta channels are hidden without Beta Tester.
- [x] Administrator-only commands are restricted.
- [x] Members can create their own support tickets.
- [x] Members cannot send messages in their closed tickets.
- [x] Notification subscriptions work correctly.
- [x] Beta channel access is removed when the role is revoked.

These are owner-reported live checks, not an independent audit. Recheck permissions after role or channel changes.

## Automatic changelog deployment
The owner reported 13 passing regression suites and supplied live diagnostics confirming the updated Worker, release channel, changelog channel and notification role configuration. The release cache is available (file 9856939); the changelog cursor was unavailable immediately after deployment. Confirm cursor initialization after a scheduled poll. Separate delivery state supports independent retry; recovery uses recent history and Discord nonces, not an exactly-once guarantee. No historical backfill. Changelog catch-up covers the recent API file set (50 files plus latest project files), at most five per poll. Longer notes link to the complete release. The live source patch is synchronized in this branch; credentials and live configuration remain private.

## Remaining release gate
- [ ] Confirm onboarding enabled and native welcome behavior on a new join.
- [x] Release notification role configuration confirmed in live diagnostics.
- [ ] Confirm changelog cursor initialization and actual posting permissions.
- [ ] On the next new stable CurseForge release, verify one release announcement with the official release link and intended opt-in ping in #latest-release, and one formatted changelog in #changelog without a ping. Check the following poll for no duplicate. The initial baseline is intentionally silent.

Use an ordinary account for permission checks; administrators bypass channel restrictions. Never disclose tokens or API keys. Do not publish a dummy addon release merely to trigger the bot.

The first community release remains a candidate pending verification. No version tag or official GitHub release has been published.
