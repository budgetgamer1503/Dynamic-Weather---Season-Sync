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

## Publish at budgetgamer1503.github.io

1. Create an empty **public** repository named exactly `budgetgamer1503.github.io` under your GitHub account. This name gives the site its root address. [New GitHub repository](https://github.com/new) · [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart)
2. Run these commands from the Season Sync repository folder to commit the README and send your current `main` branch to both repositories.

   ```powershell
   git add README.md
   git commit -m "Document Season Sync publishing and AdSense"
   git push origin main
   git remote add pages-root https://github.com/budgetgamer1503/budgetgamer1503.github.io.git
   git push pages-root main
   ```

3. In the new repository, open **Settings → Pages**. Select **Deploy from a branch → main → /docs** and save. Open the root URL after the Pages deployment succeeds. [Season Sync root website](https://budgetgamer1503.github.io/)

After setup, use `git push pages-root main` to publish new commits to the root site.

### Enable live weather on the published site

Deploy the repository to a Node.js 22 or later host that supports HTTPS and WebSockets. Set the build command to `npm ci --prefix weather-service --omit=dev`, the start command to `npm start --prefix weather-service`, and the health check path to `/healthz`. Use a single service instance.

Set `PUBLIC_BASE_URL` on the host to the weather service's HTTPS origin and set `PAGES_ORIGIN` to `https://budgetgamer1503.github.io`. Set `window.DWSS_SERVICE_URL` to the same service origin in [docs/config.js](docs/config.js). Commit and push that change to `pages-root`, then test the generated `/wsserver` command in Minecraft.

## Connect Google AdSense

1. After the root site is public, open AdSense and go to **Sites → New site**. Enter `budgetgamer1503.github.io` and choose **AdSense code snippet** for ownership verification. Your publisher's snippet is already in the `<head>` of [docs/index.html](docs/index.html). [AdSense site setup](https://support.google.com/adsense/answer/12169212?hl=en)
2. In AdSense, verify the site and request review. If Google gives you an `ads.txt` entry, save the exact line as `docs/ads.txt`, then commit and push it to `pages-root`. Pages publishes that file at `https://budgetgamer1503.github.io/ads.txt`. [AdSense ads.txt guide](https://support.google.com/adsense/answer/7532444?hl=en)
3. Once approved, open **Ads → By ad unit → Display ads** and create one ad unit. Copy its `data-ad-slot` into `window.DWSS_AD.slot` in [docs/config.js](docs/config.js). The publisher ID is already set. Keep **Auto ads** off to use the single small banner beneath the city picker. Commit and push the change to `pages-root`. [AdSense code setup](https://support.google.com/adsense/answer/9274019?hl=en)

Set up privacy disclosures and the consent flow required for the regions where ads are shown. [Google's consent requirements](https://support.google.com/adsense/answer/13554116?hl=en)

The current weather service uses Open-Meteo's non-commercial API. Use an API plan with commercial rights before running live weather on an ad-supported site. Open-Meteo's commercial plan supplies a customer endpoint and a key for the server. [Open-Meteo pricing and licensing](https://open-meteo.com/en/pricing)
