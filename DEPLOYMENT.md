# Community deployment and validation

## Working source
The current community deployment uses the network-compatibility fix, with 22 registered slash commands. All 22 JavaScript source and test files in the network-fix package are tracked in this branch. Local regression gate: 11/11 suites passed. This is source synchronization, not a new Cloudflare deployment.

## Safe deployment
Use Node.js 22 or newer. Run `node run-tests.mjs`. Retain the existing locally configured Wrangler file, including beta role/category IDs, and retain the existing Worker secrets. The checked-in community TOML is a template with no beta IDs or secrets. Do not overwrite the live configuration with a template. Dry-run using `npx.cmd wrangler deploy --dry-run --config wrangler.community.toml`; deploy only after inspecting the target, bindings and test results. No command re-registration is required for the transport-only fixes. For fresh installs, see STARTER-SETUP.md.

## Verification
Confirmed during live community testing: private staff diagnostics, support ticket creation and closure with history retained, bug report forum creation and status updates, notification unsubscribe, addon minimal diagnostics, XIVL1 layout validation/sharing and beta role grant. Beta role revoke was acknowledged by the server owner in conversation, not independently observed. The live configuration and actual credentials are not part of the repository.

Still required: verify subscription grant/removal and private ticket visibility/closed-ticket write restrictions with an ordinary member; verify beta-channel visibility with and without the role; configure native Discord welcome messages; obtain and configure CurseForge API access and KV storage and test actual scheduled release polling. Do not treat a successful admin test as proof of ordinary-member privacy. Release notification mentions remain opt-in. Keep automatic announcements disabled until their configuration is verified.

The source remains a development candidate pending these checks. No new version tag or public release has been published.
