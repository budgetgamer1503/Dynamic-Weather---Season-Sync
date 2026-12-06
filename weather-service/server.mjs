import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { Encryption } from "socket-be";
import { WebSocket, WebSocketServer } from "ws";
import { BedrockConnection } from "../weather-helper/bedrock-connection.mjs";
import { formatWeatherCommand, getCity, getWeather, searchCities } from "../weather-helper/weather-data.mjs";

const PORT = Number(process.env.PORT ?? 8788);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error("PORT must be a valid port number.");
const publicUrl = new URL(process.env.PUBLIC_BASE_URL ?? "http://127.0.0.1:" + PORT);
if (publicUrl.href !== publicUrl.origin + "/" || (process.env.PUBLIC_BASE_URL && publicUrl.protocol !== "https:")) {
  throw new Error("PUBLIC_BASE_URL must be the HTTPS origin of the service, without a path.");
}
const socketOrigin = publicUrl.origin.replace(/^http/, "ws");
const allowedOrigins = new Set([publicUrl.origin, "http://localhost:" + PORT, "http://127.0.0.1:" + PORT]);
if (process.env.PAGES_ORIGIN) allowedOrigins.add(new URL(process.env.PAGES_ORIGIN).origin);

const MINUTE = 60_000;
const PAIRING_TTL = 10 * MINUTE;
const WEATHER_INTERVAL = 5 * MINUTE;
const sessions = new Map();
const tokens = new Map();
const forecasts = new Map();
const searches = new Map();
let upstreamCalls = 0;

const files = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/styles.css", ["styles.css", "text/css; charset=utf-8"]],
  ["/config.js", ["config.js", "text/javascript; charset=utf-8"]],
  ["/app.js", ["app.js", "text/javascript; charset=utf-8"]],
  ["/assets/overworld.webp", ["assets/overworld.webp", "image/webp"]],
  ["/assets/favicon.png", ["assets/favicon.png", "image/png"]],
]);

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function upstream(load) {
  if (upstreamCalls >= 12) throw new RequestError(503, "The weather service is busy. Try again in a moment.");
  upstreamCalls++;
  try {
    return await load();
  } finally {
    upstreamCalls--;
  }
}

async function cached(cache, key, ttl, load) {
  const existing = cache.get(key);
  if (existing?.expiresAt > Date.now()) return existing.value;
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  const entry = { expiresAt: Date.now() + ttl, value: upstream(load) };
  cache.set(key, entry);
  try {
    return await entry.value;
  } catch (error) {
    if (cache.get(key) === entry) cache.delete(key);
    throw error;
  }
}

function citySummary(city) {
  return {
    id: city.id,
    name: city.name,
    region: Array.from(new Set([city.admin1, city.country].filter(Boolean))).filter((item) => item !== city.name).join(", "),
  };
}

function monthFormatter(zone, fallback) {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone || fallback || "UTC", month: "numeric" });
  } catch {
    return new Intl.DateTimeFormat("en-US", { timeZone: fallback || "UTC", month: "numeric" });
  }
}

function pruneSessions() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expiresAt > now || session.socket) continue;
    tokens.delete(session.token);
    sessions.delete(id);
  }
}

function sessionInfo(session) {
  return {
    id: session.id,
    place: session.place,
    state: session.state,
    condition: session.condition,
    pairingExpiresAt: session.pairingExpiresAt,
  };
}

function sendJson(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(data));
}

async function readBody(request) {
  let body = "";
  request.setEncoding("utf8");
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 2048) throw new RequestError(413, "The request is too large.");
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new RequestError(400, "Invalid request.");
  }
}

async function handleApi(request, response, url) {
  const origin = request.headers.origin;
  response.setHeader("Vary", "Origin");
  if (origin && !allowedOrigins.has(origin)) throw new RequestError(403, "This site is not configured to use the weather service.");
  if (origin) response.setHeader("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
    });
    response.end();
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/cities") {
    const query = (url.searchParams.get("q") ?? "").trim();
    if (query.length < 2 || query.length > 80) throw new RequestError(400, "Enter a city name between 2 and 80 characters.");
    const cities = await cached(searches, query.toLowerCase(), 10 * MINUTE, () => searchCities(query));
    sendJson(response, 200, { cities: cities.filter((city) => Number.isSafeInteger(city.id)).map(citySummary) });
    return;
  }

  if (request.method === "POST" && ["/api/sessions", "/api/weather-command"].includes(url.pathname)) {
    const data = await readBody(request);
    if (!Number.isSafeInteger(data?.cityId) || data.cityId < 1 ||
        (data.timeZone != null && (typeof data.timeZone !== "string" || data.timeZone.length > 80))) {
      throw new RequestError(400, "Choose a city from the search results.");
    }
    const location = await cached(searches, data.cityId, 10 * MINUTE, () => getCity(data.cityId));
    if (location.id !== data.cityId || !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude)) {
      throw new RequestError(400, "That city is unavailable. Choose another result.");
    }
    const place = citySummary(location);
    const month = monthFormatter(data.timeZone, location.timezone);
    if (url.pathname === "/api/weather-command") {
      const condition = await cached(forecasts, location.id, 3 * MINUTE, () => getWeather(location));
      const command = "/" + formatWeatherCommand(condition, location.latitude, Number(month.format(new Date())));
      sendJson(response, 200, { place, state: "snapshot", condition, command });
      return;
    }

    pruneSessions();
    if (sessions.size >= 256) throw new RequestError(503, "Connection slots are full. Try again shortly.");
    const id = randomBytes(16).toString("hex");
    const token = randomBytes(16).toString("hex");
    const pairingExpiresAt = Date.now() + PAIRING_TTL;
    const session = {
      id, token, location, pairingExpiresAt,
      expiresAt: pairingExpiresAt,
      place,
      month,
      state: "waiting",
      condition: null,
      socket: null,
    };
    sessions.set(id, session);
    tokens.set(token, session);
    sendJson(response, 201, {
      ...sessionInfo(session),
      command: "/wsserver " + socketOrigin + "/connect/" + token,
    });
    return;
  }

  const id = /^\/api\/sessions\/([a-f0-9]{32})$/.exec(url.pathname)?.[1];
  if (request.method === "GET" && id) {
    pruneSessions();
    const session = sessions.get(id);
    if (!session) throw new RequestError(404, "This command has expired. Generate a new one.");
    sendJson(response, 200, sessionInfo(session));
    return;
  }

  throw new RequestError(404, "Page not found.");
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, publicUrl);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(request, response, url);
      return;
    }
    if (request.method === "GET" && url.pathname === "/healthz") {
      sendJson(response, 200, { status: "ok" });
      return;
    }

    const cityFile = /^\/assets\/cities\/(?:[0-8]\d|9[0-5])\.json$/.test(url.pathname);
    const file = files.get(url.pathname) ?? (cityFile ? [url.pathname.slice(1), "application/json; charset=utf-8"] : undefined);
    if (!file || request.method !== "GET") throw new RequestError(404, "Page not found.");
    const [name, type] = file;
    const body = await readFile(new URL("../docs/" + name, import.meta.url));
    response.writeHead(200, { "Content-Type": type, "X-Content-Type-Options": "nosniff" });
    response.end(body);
  } catch (error) {
    if (error instanceof RequestError) sendJson(response, error.status, { error: error.message });
    else {
      console.error("Weather service request failed:", error.message);
      sendJson(response, 502, { error: "Weather data is temporarily unavailable. Try again shortly." });
    }
  }
});

const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
server.on("upgrade", (request, socket, head) => {
  const token = /^\/connect\/([a-f0-9]{32})$/.exec(request.url)?.[1];
  const session = tokens.get(token);
  const browserOrigin = /^https?:/i.test(request.headers.origin ?? "");
  if (!session || session.pairingExpiresAt <= Date.now() || browserOrigin) {
    socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    return;
  }
  tokens.delete(token);
  sockets.handleUpgrade(request, socket, head, (ws) => sockets.emit("connection", ws, session));
});

sockets.on("connection", async (socket, session) => {
  session.state = "connecting";
  session.socket = socket;
  socket.isAlive = true;
  socket.on("pong", () => { socket.isAlive = true; });
  socket.on("error", () => socket.terminate());
  let timer;
  socket.on("close", () => {
    clearTimeout(timer);
    if (session.state !== "needs_pack") session.state = "disconnected";
    session.socket = null;
    session.expiresAt = Date.now() + PAIRING_TTL;
  });

  const connection = new BedrockConnection(socket, new Encryption());
  try {
    await connection.connect();
  } catch {
    socket.close(1002, "Bedrock encryption failed");
    return;
  }

  const update = async () => {
    let delay = WEATHER_INTERVAL;
    try {
      const { location } = session;
      const condition = await cached(forecasts, location.id, 3 * MINUTE, () => getWeather(location));
      if (socket.readyState !== WebSocket.OPEN) return;
      const month = Number(session.month.format(new Date()));
      await connection.sync(formatWeatherCommand(condition, location.latitude, month));
      session.state = "live";
      session.condition = condition;
    } catch (error) {
      if (socket.readyState !== WebSocket.OPEN) return;
      if (/unexpected.*dwss:weather|unknown command.*dwss:weather/i.test(error.message)) {
        session.state = "needs_pack";
        socket.close(1008, "Enable the weather add-on");
        return;
      }
      session.state = "retrying";
      delay = MINUTE;
    }
    if (socket.readyState === WebSocket.OPEN) timer = setTimeout(update, delay);
  };
  await update();
});

setInterval(() => {
  pruneSessions();
  for (const socket of sockets.clients) {
    if (!socket.isAlive) {
      socket.terminate();
      continue;
    }
    socket.isAlive = false;
    socket.ping();
  }
}, 30_000).unref();

server.listen(PORT, process.env.PUBLIC_BASE_URL ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("Season Sync weather service ready at " + publicUrl.origin);
});
