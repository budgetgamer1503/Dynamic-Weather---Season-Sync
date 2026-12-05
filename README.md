# Dynamic Weather & Season Sync

Bring your city's weather into a local Minecraft for Windows world. The add-on shows the current season and weather in the sidebar and can show falling snow in any Overworld biome when your city gets snow.

## Supported platforms and worlds

| Platform or world type | Live weather support |
| --- | --- |
| Minecraft for Windows (Bedrock Edition), single-player | Supported in local worlds |
| Minecraft for Windows, local world opened to friends | The Windows host connects and everyone in the world shares the weather |
| Bedrock Dedicated Server | Outside this release's supported setup |
| Minecraft Realms | Outside this release's supported setup |
| Android, iPhone, and iPad | Unsupported in this release |
| Xbox, PlayStation, and Nintendo Switch | Unsupported in this release |
| Minecraft Java Edition | Unsupported. This is a Bedrock add-on. |

## What you need

- Minecraft for Windows (Bedrock Edition) and a local world
- Both the behavior pack and resource pack from the latest add-on download
- An internet connection for live weather

[Download the add-on on BedrockBuddy](https://bedrockbuddy.com/addons/dynamic-weather-season-sync)

## Set up live weather

1. Open the downloaded `.mcaddon` in Minecraft. In your world settings, activate both the **Dynamic Weather & Season Sync** behavior pack and its resource pack.
2. Turn on **Enable WebSockets** in Minecraft settings. Keep **Require Encrypted Websockets** enabled.
3. Open the Season Sync website, search for your city, and copy the connection command. [Season Sync website](https://budgetgamer1503.github.io/#connect)
4. With **Activate Cheats** enabled in your world, paste the command into Minecraft chat within 10 minutes. Enabling cheats disables achievements for that world. [Minecraft connection command](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/wsserver?view=minecraft-bedrock-stable)
5. Look for **Live** on the website and **(live)** next to the weather in Minecraft. Generate a fresh command when you reopen your world.

Your world stays on your PC. Season Sync uses your browser's time zone for seasonal timing and checks your chosen city's weather every five minutes. Winter precipitation can also show falling snow above high terrain. [Weather data by Open-Meteo](https://open-meteo.com/)

## Troubleshooting

- **Minecraft can't find `/dwss:status`.** Activate both packs in the world settings and reopen the world. Run `/dwss:status` to confirm the add-on loaded.
- **The website is waiting for Minecraft.** Check that WebSockets and cheats are enabled. Generate a fresh command and paste the full line into Minecraft chat.
- **The website says “The weather service is being configured.”** Online pairing is pending. You can play with automatic seasons and Minecraft's own weather in the meantime.
- **Want to switch cities?** Run `/closewebsocket` in Minecraft, then select another city on the website and paste the new command.
