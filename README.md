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
