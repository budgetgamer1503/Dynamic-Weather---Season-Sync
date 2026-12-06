import { spawn } from "node:child_process";
import { access } from "node:fs/promises";
import { delimiter, resolve } from "node:path";
import { formatWeatherCommand, getCity, getWeather, searchCities } from "./weather-data.mjs";

const UPDATE_INTERVAL = 5 * 60_000;
const RETRY_INTERVAL = 60_000;
const [serverDirectory, locationArg] = process.argv.slice(2);

async function startServer(directory, location) {
  const windows = process.platform === "win32";
  const folder = resolve(directory);
  const executable = resolve(folder, windows ? "bedrock_server.exe" : "bedrock_server");
  await access(executable);
  const environment = { ...process.env };
  if (!windows) {
    environment.LD_LIBRARY_PATH = [folder, environment.LD_LIBRARY_PATH].filter(Boolean).join(delimiter);
  }
  const month = new Intl.DateTimeFormat("en-US", { timeZone: location.timezone ?? "UTC", month: "numeric" });
  const server = spawn(executable, [], { cwd: folder, env: environment });
  const closed = new Promise((resolve, reject) => {
    server.once("error", reject);
    server.once("close", resolve);
  });
  let ready = false;
  let stopping = false;
  let tail = "";
  let timer;

  async function refreshWeather() {
    let interval = UPDATE_INTERVAL;
    try {
      const condition = await getWeather(location);
      if (stopping || !server.stdin.writable) return;
      const command = formatWeatherCommand(condition, location.latitude, Number(month.format(new Date())));
      server.stdin.write(command + "\n");
      console.log("[Season Sync] Sent " + condition + " for " + location.name + ".");
    } catch (error) {
      console.error("[Season Sync] " + error.message);
      interval = RETRY_INTERVAL;
    }
    if (!stopping) timer = setTimeout(refreshWeather, interval);
  }

  function stop() {
    if (stopping) return;
    stopping = true;
    clearTimeout(timer);
    if (server.stdin.writable) server.stdin.write("stop\n");
  }

  server.stdin.on("error", () => {
    stopping = true;
    clearTimeout(timer);
  });
  server.stderr.pipe(process.stderr, { end: false });
  server.stdout.setEncoding("utf8");
  server.stdout.on("data", (chunk) => {
    process.stdout.write(chunk);
    if (ready || stopping) return;
    const startup = tail + chunk;
    if (/\bserver started\./i.test(startup)) {
      ready = true;
      refreshWeather();
    }
    tail = startup.slice(-120);
  });
  process.stdin.pipe(server.stdin, { end: false });
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    const code = await closed;
    process.exitCode = code ?? 1;
  } finally {
    stopping = true;
    clearTimeout(timer);
    process.stdin.unpipe(server.stdin);
    process.stdin.pause();
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
  }
}

try {
  if (serverDirectory === "--search" && locationArg) {
    const cities = await searchCities(locationArg);
    for (const city of cities) {
      console.log([city.id, city.name, city.admin1, city.country].filter(Boolean).join(" · "));
    }
    if (!cities.length) console.log("No matches. Try a nearby city.");
  } else {
    const cityId = Number(locationArg);
    if (!serverDirectory || !Number.isSafeInteger(cityId) || cityId < 1) {
      throw new Error("Usage: node weather-helper/sync-server.mjs <server folder> <city ID>\nFind your city ID with --search \"City name\".");
    }
    if (!["win32", "linux"].includes(process.platform)) {
      throw new Error("Use a Windows or Linux Bedrock Dedicated Server host.");
    }
    const location = await getCity(cityId);
    if (location.id !== cityId || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) {
      throw new Error("City unavailable. Run --search and choose another result.");
    }
    await startServer(serverDirectory, location);
  }
} catch (error) {
  console.error("[Season Sync] " + error.message);
  process.exitCode = 1;
}
