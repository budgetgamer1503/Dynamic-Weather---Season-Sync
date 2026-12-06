# Dynamic Weather & Season Sync

Bring your city's weather into a Minecraft Bedrock world. The add-on shows the current season and weather in the sidebar and can show falling snow in any Overworld biome when your city gets snow.

## Supported platforms and worlds

| Platform or world type | Weather support |
| --- | --- |
| Minecraft for Windows, local world | Automatic updates through the website or a one-time command |
| Windows world opened to friends | The host connects and everyone in the world shares the weather |
| Bedrock Dedicated Server on Windows or Linux | Automatic updates through the server helper |
| Minecraft Realms | The owner or an operator can use one-time commands in a Realm with both packs active |
| Android, iPhone, and iPad | One-time commands in a world with both packs active, or shared weather when joining a synced world |
| Xbox, PlayStation, and Nintendo Switch | Shared weather when joining a compatible Bedrock world or Realm with both packs active |
| Minecraft Java Edition | Unsupported. This is a Bedrock add-on. |

## What you need

- Minecraft Bedrock and a world that can load the add-on
- Both the behavior pack and resource pack from the latest add-on download
- An internet connection for live weather

[Download the add-on on BedrockBuddy](https://bedrockbuddy.com/addons/dynamic-weather-season-sync)

## Set up automatic weather on Windows

1. Open the downloaded `.mcaddon` in Minecraft. In your world settings, activate both the **Dynamic Weather & Season Sync** behavior pack and its resource pack.
2. Turn on **Enable WebSockets** in Minecraft settings. Keep **Require Encrypted Websockets** enabled.
3. Open the Season Sync website, choose **Automatic**, search for your city, and copy the connection command. [Season Sync website](https://budgetgamer1503.github.io/#connect)
4. With **Activate Cheats** enabled in your world, paste the command into Minecraft chat within 10 minutes. Enabling cheats disables achievements for that world. [Minecraft connection command](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/wsserver?view=minecraft-bedrock-stable)
5. Look for **Live** on the website and **(live)** next to the weather in Minecraft. Generate a fresh command when you reopen your world.

Season Sync uses your browser's time zone for seasonal timing and checks your chosen city's weather every five minutes. Winter precipitation can also show falling snow above high terrain. [Weather data by Open-Meteo](https://open-meteo.com/)

## Apply a one-time weather update

Select your city on the website. For a public forecast, review the MET Norway terms and choose **Accept terms and get forecast**. In a Bedrock world with both packs active and cheats enabled, paste the `/dwss:weather` command into chat as an operator. The command applies the selected city's forecast for up to 12 minutes. [Get a weather command](https://budgetgamer1503.github.io/#connect) · [MET Norway API terms](https://docs.api.met.no/doc/TermsOfService)

## Run on Bedrock Dedicated Server

Activate both packs in your server's world, enable cheats, and install Node.js 22 or later on the server host. Stop any running server before starting it with the helper. Run these commands from this repository's folder, replacing the example city and server folder with your own.

```sh
node weather-helper/sync-server.mjs --search "London"
node weather-helper/sync-server.mjs "/path/to/bedrock-server" 2643743
```

Use the city ID shown by the search. The helper starts the server, applies weather after startup, and refreshes it every five minutes. Enter `stop` in the console to shut down the server. [Bedrock Dedicated Server download](https://www.minecraft.net/en-us/download/server/bedrock)

## Troubleshooting

- **Minecraft can't find `/dwss:status`.** Activate both packs in the world settings and reopen the world. Run `/dwss:status` to confirm the add-on loaded.
- **The website is waiting for Minecraft.** Check that WebSockets and cheats are enabled. Generate a fresh command and paste the full line into Minecraft chat.
- **The website shows “Manual update.”** Select a city and the weather you want to apply, then copy the command to Minecraft. Automatic updates become available when the hosted weather service is connected.
- **Want to switch cities?** Run `/closewebsocket` in Minecraft, then select another city on the website and paste the new command.

The website's built-in city list is a condensed index of the GeoNames Cities 15000 dataset. [GeoNames data](https://www.geonames.org/export/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
