# Dynamic Weather & Season Sync for Windows

Built for local worlds in **Minecraft for Windows (Bedrock Edition)**.

1. Import the updated `.mcaddon` in Minecraft for Windows. Enable its behavior and resource packs in your local world.
2. Extract this ZIP and open **Start Weather Sync.cmd**. Choose your city or nearest town the first time. The helper uses Node.js 18 or later and retrieves current conditions from [Open-Meteo](https://open-meteo.com/).
3. In Minecraft settings, turn on **Enable WebSockets**. Keep **Require Encrypted Websockets** enabled.
4. With cheats enabled in your world, enter `/wsserver 127.0.0.1:29146`. Leave the helper open while playing. Run that command again after reopening or changing worlds.

The helper uses the PC's local time for the season and the chosen city for weather. It refreshes the report every five minutes. **Live** in the sidebar confirms the world received a report. Remote players share the host's season and weather.

A live snow report shows falling snow across Overworld biomes, including warm ones. When it rains during winter, outdoor terrain at Y 112 or higher can also show snowfall. The snowfall is visual.

Use `/dwss:menu` to toggle the scoreboard or weather sync and select a hemisphere for offline play. When the helper disconnects, the game returns to Minecraft weather after the last report expires.

Run `node sync.mjs --change-location` from the helper folder to choose another city. For a one-time update, run `node sync.mjs --once` and enter the printed command in Minecraft. This option works without WebSockets.
