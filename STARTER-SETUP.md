# Discord starter setup

Use Node.js 22+ and authorize the private Discord bot in the official server. Set the Discord application public key using `npx.cmd wrangler secret put DISCORD_PUBLIC_KEY`. Configure the Discord Interactions Endpoint URL to the deployed Worker URL plus /interactions. The release-monitor build additionally requires the CurseForge and Discord bot secrets and KV binding described in README.md.

For the local additive server setup utility, use a temporary PowerShell environment variable:
```powershell
$secret = Read-Host 'Bot token' -AsSecureString
$env:DISCORD_BOT_TOKEN = [System.Net.NetworkCredential]::new('', $secret).Password
node setup.mjs
```
Review the preview. To create missing resources:
```powershell
node setup.mjs --apply
Remove-Item Env:DISCORD_BOT_TOKEN
Remove-Variable secret
```
For commands only, add --commands-only. The bot requires appropriate channel and role management permissions; do not grant Administrator. Existing channels and roles are not deleted or moved. Review staff/beta access, moderation, onboarding and channel permissions manually. Test /ping and /help. The bot can appear offline because it uses HTTP interactions instead of a gateway connection.
