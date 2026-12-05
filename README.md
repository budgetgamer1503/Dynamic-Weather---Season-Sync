# Dynamic Weather & Season Sync

Sync live weather in your Minecraft for Windows world with a city you choose. The add-on displays your season and weather in the sidebar and can show falling snow in warm Overworld biomes when your city gets snow.

## Connect your world

1. Download the add-on and activate both its behavior pack and resource pack in your local world. [BedrockBuddy download](https://bedrockbuddy.com/addons/dynamic-weather-season-sync)
2. Open the published Season Sync website, search for your city, and copy the generated connection command.
3. Turn on **Enable WebSockets** in Minecraft settings and keep encryption enabled. With **Activate Cheats** enabled in your world, paste the command into chat. Enabling cheats disables achievements for that world. [Minecraft connection command](https://learn.microsoft.com/en-us/minecraft/creator/commands/commands/wsserver?view=minecraft-bedrock-stable)
4. Look for **Live** on the site and **(live)** next to the weather in Minecraft. Generate a new command when you reopen the world. Run `/closewebsocket` in chat to disconnect.

Your world stays on your PC. The service uses your browser's time zone for seasonal timing and checks Open-Meteo for the selected city's weather every five minutes. [Open-Meteo](https://open-meteo.com/)

## Preview the website

Run this from the repository folder with Node.js 22 or later:

```powershell
npm ci --prefix weather-service
npm start --prefix weather-service
```

Open [the local preview](http://127.0.0.1:8788/). It serves the website and the weather service together.

## Repository layout

| Folder | Contents |
| --- | --- |
| `BP/` and `RP/` | Minecraft behavior and resource packs |
| `docs/` | GitHub Pages website and public settings |
| `weather-service/` | Node.js weather and Minecraft connection service |
| `weather-helper/` | Windows companion and shared weather and connection code |

## Publish and enable ads

Follow the guide to publish at `https://budgetgamer1503.github.io/`, host the weather service, and set up the single AdSense banner. [Publishing and AdSense guide](WEBSITE.md)
