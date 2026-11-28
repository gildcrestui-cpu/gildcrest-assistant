# Gildcrest Assistant

Official Discord bot for [Gildcrest UI](https://www.curseforge.com/wow/addons/gildcrest-ui), a World of Warcraft Forever addon. Hosted on Cloudflare Workers.

## Features
- Ten informational slash commands, verified Discord HTTP interactions, and official-server restriction.
- Optional local preview/apply utility for missing Discord roles, channels and commands.
- CurseForge Core API release metadata monitoring every 15 minutes for project 1818147. Stable releases only; first poll establishes a baseline, later polls announce new releases in the configured Discord channel. No mod file downloads or redistribution.
- Cloudflare KV stores the last synchronized release; recent Discord history and nonces reduce duplicate announcements. Exact-once delivery is not guaranteed.

## Setup
Requires Node.js 22+ and an authorized Discord bot in the official guild. The public configuration is a template: set the release channel ID locally and create or reuse a KV namespace with binding RELEASE_STATE. Do not commit local credentials or deploy before configuring the binding. See [starter setup](STARTER-SETUP.md) for Discord interaction registration and channel setup.

Use Wrangler secrets for DISCORD_PUBLIC_KEY, DISCORD_BOT_TOKEN and CURSEFORGE_API_KEY. Obtain the Core API key via the [official documentation](https://docs.curseforge.com/rest-api/). Never publish credentials. The Worker verifies the bot identity and destination guild/channel before announcing releases.

Run local checks:
```sh
node test.mjs
node release-test.mjs
```
After configuring secrets and KV, deploy with `npx wrangler deploy --config wrangler.toml` (Windows PowerShell: use npx.cmd). Check /ping in Discord and scheduled execution logs. API approval and live release monitoring verification are pending. During outages slash commands may display the cached release or configured fallback. The public /health endpoint only checks basic HTTP availability.

The bot is intended as a free community service. It retrieves release metadata and links users to official CurseForge downloads; it does not redistribute addon files.

## Interactive support
New commands: /bug-report (public forum post), /ticket (private channel), /ticket-close (preserves history). The original /bug and /support commands remain informational. Configure the DISCORD_BOT_TOKEN Worker secret; CurseForge authorization and KV are not required for support. If API key or KV is absent the scheduled release monitor skips its poll. The official server must contain exactly one bug-reports forum and one non-managed Support Team role. Assign that role only to trusted staff. Optionally create a category named Support Tickets; ticket channels have explicit overwrites and are not synced to the category. Administrators can see tickets. Do not include credentials or sensitive information. The bot requires Manage Channels, Manage Roles, View Channels, Send Messages, Read Message History, Embed Links, Attach Files and permission to create forum posts. Register missing commands with node setup.mjs --commands-only --apply. Review with a regular member and support staff account before enabling publicly. One-open-ticket lookup is best effort and simultaneous requests may race; staff should monitor spam and manually clean up empty or duplicate tickets. Closed tickets retain history; no auto-deletion.

## Notification preferences
Use /notifications to subscribe or unsubscribe from Release Notifications, Beta Notifications, and Development Notifications. This does not grant beta or staff access. The bot will only assign unique, unmanaged notification roles with zero server permissions and no channel permission grants. Keep these roles separate from access-control roles, and keep them below the bot role. Manage Roles permission and the Discord bot token are required. The current release monitor can optionally ping the Release Notifications role when RELEASE_NOTIFICATION_ROLE_ID is set to that exact role's ID, and the role is still safe and mentionable. Leave it unset for silent releases; beta/development notification announcements are manual for now. Do not make staff roles mentionable or grant broad mention permissions to the bot. Making the release role mentionable allows other members to ping it; use moderation if enabling it. Run node notification-test.mjs and review permissions with a regular member before deployment.

## Onboarding and beta access
Use /welcome for the getting-started guide. For automatic join messages, configure Discord's native system messages channel to #welcome and enable member join messages; use Community Onboarding and Server Guide for the welcome text and tasks. This HTTP-only Worker does not maintain a Discord Gateway session and does not send custom automatic messages on member joins. No additional privileged intents are needed for these commands.

Use /beta-request for instructions to open a private support ticket titled Beta access request. Review tickets manually, then an administrator can use /beta-access member:USER action:Grant or Revoke. Configure BETA_ROLE_ID and BETA_CATEGORY_ID as local Worker variables; never assign this role automatically from subscriptions. Beta Tester must have zero guild-level permissions and may grant View Channel only in the designated Beta Testing category and the four expected beta channels. The beta-downloads channel and category must explicitly allow View Channel for the role. Review @everyone visibility and role hierarchy separately: the bot cannot guarantee channel privacy just by granting or revoking this role, because other roles and administrator permissions can provide access. Run node onboarding-test.mjs along with the four existing suites. Register missing commands with node setup.mjs --commands-only --apply after deployment. Live Discord verification is required.

## Administrator dashboard
Use /staff view:Overview, Tickets, Bugs or Diagnostics for private administrator responses. Ticket counts include recognized Gildcrest ticket channels; links show up to 15 open tickets. Bug counts include active forum threads visible to the bot, not archived reports. Diagnostics indicate configuration presence and cached release availability, not successful API authorization or live permissions. No credential values are displayed. Use /bug-status inside an active #bug-reports forum post to replace its workflow status while retaining category and severity tags. Status values: Confirmed, Investigating, In Development, Fixed, Needs Information, Duplicate. The bot requires Manage Threads on the bug forum; existing tags must be configured. The update refuses changes outside the configured guild/forum, archived reports and invalid tags; concurrent tag edits may race. Use existing /ticket-close and /beta-access for administrative actions. Release publishing remains scheduled only, with no manual bypass. Run node staff-test.mjs plus the existing five local test suites before deployment. Validate administrator permissions and live API behavior before enabling publicly.
