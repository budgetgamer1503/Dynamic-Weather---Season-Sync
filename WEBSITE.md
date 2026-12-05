# Publish the Season Sync website

The website lets players select a city and generate a one-time Minecraft connection command. The weather service uses the browser's time zone to choose the season and the selected city's weather to update the world. Players keep their Minecraft saves on their PCs.

## Preview on your PC

From the project folder with Node.js 22 or later installed, run:

```powershell
npm ci --prefix weather-service
npm start --prefix weather-service
```

Open **http://127.0.0.1:8788**. The preview serves the website and weather service together. Search for a city, pick a result, and copy the generated command.

In Minecraft for Windows, enable both packs from the site download in your local world. Turn on **Enable WebSockets** and keep encryption enabled. With **Activate Cheats** enabled in the world, paste the command into chat. Reconnect with a fresh command after reopening the world. The website and the in-game sidebar both show when live weather is active.

## Deploy the weather service

Deploy this repository to a Node.js host with HTTPS and WebSocket support. Run the following commands from the repository root so the service can load the shared weather and connection code:

| Setting | Value |
| --- | --- |
| Build command | `npm ci --prefix weather-service --omit=dev` |
| Start command | `npm start --prefix weather-service` |
| Health check | `/healthz` |
| Runtime | Node.js 22 or later |
| `PUBLIC_BASE_URL` | The service's HTTPS origin, for example `https://weather.example.com` |
| `PAGES_ORIGIN` | The GitHub Pages HTTPS origin, for example `https://YOUR-NAME.github.io` |

Use the origin of the public website for `PAGES_ORIGIN`. A project Pages URL can include a repository path in the browser, while its origin consists of the scheme and hostname. Use the custom domain's origin if the site uses one.

The host can supply `PORT`. The service uses port 8788 by default. The same service instance keeps track of open connections, so deploy it as a single instance.

## Publish the website on GitHub Pages

1. In `docs/config.js`, set `window.DWSS_SERVICE_URL` to your service's HTTPS origin.
2. Push the project files to your GitHub repository. The `docs/` folder includes the add-on download.
3. In **Settings → Pages**, choose **Deploy from a branch**, select your branch and the **/docs** folder, then save.
4. Open the published page, generate a new command, and test it in Minecraft. The deployed command should begin with `/wsserver wss://` and the hostname of your service.

GitHub Pages serves the website. The Node.js host holds the encrypted connections to Minecraft and refreshes the weather every five minutes. The public HTTPS connection should be tested in Minecraft for Windows before sharing the URL with players.
