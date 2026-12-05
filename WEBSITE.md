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
| `PAGES_ORIGIN` | `https://budgetgamer1503.github.io` |

Use the origin of the public website for `PAGES_ORIGIN`. A project Pages URL can include a repository path in the browser, while its origin consists of the scheme and hostname. Use the custom domain's origin if the site uses one.

The host can supply `PORT`. The service uses port 8788 by default. The same service instance keeps track of open connections, so deploy it as a single instance.

## Publish at budgetgamer1503.github.io

1. Create an empty **public** repository named exactly `budgetgamer1503.github.io` under your GitHub account. GitHub Pages uses this name for your account's root website. [New repository](https://github.com/new) · [GitHub Pages quickstart](https://docs.github.com/en/pages/quickstart)
2. If your weather service is already hosted, put its HTTPS origin in `window.DWSS_SERVICE_URL` in [docs/config.js](docs/config.js). You can publish the site first and enter the service address when it is ready.
3. From the current Season Sync repository folder, commit the publishing docs and push `main` to the root-site repository.

   ```powershell
   git add -A -- README.md WEBSITE.md docs
   git commit -m "Document Season Sync publishing and connect AdSense"
   git push origin main
   git remote add pages-root https://github.com/budgetgamer1503/budgetgamer1503.github.io.git
   git push pages-root main
   ```

4. Open **Settings → Pages** in the new repository. Select **Deploy from a branch → main → /docs** and save. Open the root site after the deployment succeeds. [Root website](https://budgetgamer1503.github.io/)
5. Once the weather service is connected, generate a command on the published site and test it in Minecraft for Windows. The command should begin with `/wsserver wss://` followed by your service's hostname.

After the first setup, publish each new commit to the root site with `git push pages-root main`.

## Connect Google AdSense

1. Sign in to AdSense and go to **Sites → New site**. Enter `budgetgamer1503.github.io`. Start this step after the root page is public. [AdSense site setup](https://support.google.com/adsense/answer/12169212?hl=en)
2. Choose **AdSense code snippet** in the ownership check. The snippet for your publisher account is already in the `<head>` of [docs/index.html](docs/index.html). If AdSense gives you an `ads.txt` entry, save the exact line as `docs/ads.txt`. Publishing `/docs` makes it accessible at `https://budgetgamer1503.github.io/ads.txt`. [AdSense ads.txt guide](https://support.google.com/adsense/answer/7532444?hl=en)
3. Publish the snippet to `pages-root`. Once Pages deploys it, return to AdSense to verify the site and request review.
4. Once the site is approved, open **Ads → By ad unit → Display ads** and create one ad unit. Copy its `data-ad-slot` value into `window.DWSS_AD.slot` in [docs/config.js](docs/config.js). The publisher ID is already set.
5. Keep **Auto ads** off and push again to `pages-root`. The site has one small banner beneath the city picker. It loads on HTTPS when both IDs are present. [AdSense code setup](https://support.google.com/adsense/answer/9274019?hl=en)

Set up your privacy disclosures and the consent flow required for the regions where you serve ads. [Google's consent requirements](https://support.google.com/adsense/answer/13554116?hl=en)

The current weather service calls Open-Meteo's free API, which is licensed for non-commercial use. Use a weather API plan with commercial rights before running live weather on an ad-supported site. Open-Meteo's commercial plan supplies a customer endpoint and a key for the server. [Open-Meteo pricing and licensing](https://open-meteo.com/en/pricing)
