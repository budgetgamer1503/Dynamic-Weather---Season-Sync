import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { Encryption } from "socket-be";
import { WebSocket, WebSocketServer } from "ws";
import { BedrockConnection } from "./bedrock-connection.mjs";
import { formatWeatherCommand, getWeather, searchCities } from "./weather-data.mjs";

const ADDRESS = "127.0.0.1";
const PORT = 29146;
const POLL_MS = 5 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const LOCATION_FILE = new URL("./location.json", import.meta.url);

async function loadLocation() {
  if (!process.argv.includes("--change-location")) {
    try {
      const saved = JSON.parse(await readFile(LOCATION_FILE, "utf8"));
      if (Number.isFinite(saved.latitude) && Math.abs(saved.latitude) <= 90 &&
          Number.isFinite(saved.longitude) && Math.abs(saved.longitude) <= 180) {
        return saved;
      }
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
  }

  const consoleInput = createInterface({ input: process.stdin, output: process.stdout });
  try {
    while (true) {
      const city = (await consoleInput.question("Enter your city or nearest town (or press Enter to quit): ")).trim();
      if (!city) return null;
      const results = await searchCities(city);
      if (!results.length) {
        console.log("No matches. Try a nearby city.");
        continue;
      }

      const labels = results.map(({ name, admin1, country }) =>
        Array.from(new Set([name, admin1, country].filter(Boolean))).join(", ")
      );
      labels.forEach((label, index) => console.log((index + 1) + ". " + label));
      const pick = Number(await consoleInput.question("Choose a number (0 to search again): ")) - 1;
      if (!Number.isInteger(pick) || !results[pick]) continue;

      const { latitude, longitude } = results[pick];
      const location = { name: labels[pick], latitude, longitude };
      await writeFile(LOCATION_FILE, JSON.stringify(location, null, 2) + "\n", "utf8");
      return location;
    }
  } finally {
    consoleInput.close();
  }
}

async function weatherCommand(location) {
  const condition = await getWeather(location);
  const command = formatWeatherCommand(condition, location.latitude, new Date().getMonth() + 1);
  return { condition, command };
}

async function serve(location) {
  const server = new WebSocketServer({
    host: ADDRESS,
    port: PORT,
    maxPayload: 64 * 1024,
    verifyClient: ({ origin }) => !/^https?:/i.test(origin ?? ""),
  });

  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  console.log("Weather region: " + location.name);
  console.log("Host time zone: " + Intl.DateTimeFormat().resolvedOptions().timeZone);
  console.log("In your Minecraft world, run /wsserver " + ADDRESS + ":" + PORT);

  server.on("connection", async (socket) => {
    socket.on("error", (error) => console.error("Minecraft connection: " + error.message));
    const connection = new BedrockConnection(socket, new Encryption());
    try {
      await connection.connect();
    } catch (error) {
      console.error("Minecraft connection failed: " + error.message);
      socket.close();
      return;
    }

    let retry;
    socket.on("close", () => {
      clearTimeout(retry);
      console.log("Minecraft disconnected. Run /wsserver again after reopening the world.");
    });

    const update = async () => {
      let delay = POLL_MS;
      try {
        const weather = await weatherCommand(location);
        if (socket.readyState !== WebSocket.OPEN) return;
        await connection.sync(weather.command);
        console.log(new Date().toLocaleTimeString() + "  Synced " + weather.condition + ".");
      } catch (error) {
        console.error("Weather sync: " + error.message);
        delay = RETRY_MS;
      }
      if (socket.readyState === WebSocket.OPEN) retry = setTimeout(update, delay);
    };
    await update();
  });
}

try {
  if (process.platform !== "win32") throw new Error("This weather helper is for Minecraft for Windows.");
  const location = await loadLocation();
  if (location && process.argv.includes("--once")) {
    const { command } = await weatherCommand(location);
    console.log("Run this in Minecraft to apply the latest weather:");
    console.log("/" + command);
  } else if (location) {
    await serve(location);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
