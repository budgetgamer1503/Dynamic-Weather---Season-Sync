const cityForm = document.querySelector("#city-form");
const cityInput = document.querySelector("#city");
const searchButton = document.querySelector("#search-button");
const updateMode = document.querySelector("#update-mode");
const results = document.querySelector("#city-results");
const message = document.querySelector("#form-message");
const pairing = document.querySelector("#pairing");
const command = document.querySelector("#command");
const commandRow = document.querySelector("#command-row");
const manualWeather = document.querySelector("#manual-weather");
const weatherCondition = document.querySelector("#weather-condition");
const manualHemisphere = document.querySelector("#manual-hemisphere");
const forecastPrompt = document.querySelector("#forecast-prompt");
const forecastButton = document.querySelector("#get-forecast");
const copyButton = document.querySelector("#copy");
const renewButton = document.querySelector("#renew");
const status = document.querySelector("#pairing-status");
const statusText = document.querySelector("#status-text");
const instructions = document.querySelector("#pairing-instructions");
const detail = document.querySelector("#pairing-detail");
const cityName = document.querySelector("#pairing-city");

const loopback = ["localhost", "127.0.0.1"].includes(location.hostname);
const service = loopback ? location.origin : window.DWSS_SERVICE_URL;
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const states = {
  waiting: ["Waiting for Minecraft", "Run this command in your Minecraft world.", "Use the command within 10 minutes."],
  snapshot: ["One-time report", "Run this weather command as an operator in your world.", "Applies the current report for up to 12 minutes. Get a new report to update again."],
  connecting: ["Connecting", "Minecraft is opening an encrypted connection.", "Leave the world open while the first report loads."],
  live: ["Live", "Your world is receiving weather updates.", "The service checks the weather every five minutes."],
  retrying: ["Retrying", "The latest report could not be delivered.", "The service will try again automatically."],
  needs_pack: ["Add-on required", "Enable both version 2.0.0 packs and reopen the world.", "Check /dwss:status in Minecraft, then get a new command."],
  disconnected: ["Disconnected", "The connection to Minecraft ended.", "Open your world and get a new command to reconnect."],
  expired: ["Expired", "The connection command has expired.", "Get a new command to connect."],
};
let selectedCity;
let activeSession;
let watchTimer;
let requestVersion = 0;
const cityIndexes = new Map();
const forecasts = new Map();
const CITY_BUCKET_COUNT = 96;
let forecastAccepted = false;
let forecastRetryAt = 0;

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
  message.hidden = !text;
}

async function api(path, options) {
  let response;
  try {
    response = await fetch(new URL(path, service), { cache: "no-store", ...options });
  } catch {
    throw new Error("The weather service is unreachable. Try again shortly.");
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || "The weather service returned an error. Try again shortly.");
    error.status = response.status;
    throw error;
  }
  return body;
}

function normalizeCityName(value) {
  return value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

async function findCities(query) {
  if (service) {
    try {
      const { cities } = await api("/api/cities?q=" + encodeURIComponent(query));
      if (Array.isArray(cities)) return cities;
    } catch {
      // The Pages city index also works when the weather service is unavailable.
    }
  }

  const [nameQuery, regionQuery] = query.split(",", 2).map(normalizeCityName);
  const [first, second] = Array.from(nameQuery);
  if (!second) return [];
  const index = (first.codePointAt(0) * 31 + second.codePointAt(0)) % CITY_BUCKET_COUNT;
  const bucket = String(index).padStart(2, "0");
  if (!cityIndexes.has(bucket)) {
    const request = fetch(new URL("assets/cities/" + bucket + ".json", location.href))
      .then(async (response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .catch(() => {
        cityIndexes.delete(bucket);
        throw new Error("The city list could not load. Try again shortly.");
      });
    cityIndexes.set(bucket, request);
  }

  const { cities, regions } = await cityIndexes.get(bucket);
  const countries = new Intl.DisplayNames(["en"], { type: "region" });
  const matches = [[], [], []];
  for (const [id, name, code, latitude, longitude, aliases = []] of cities) {
    const names = [name, ...aliases].map(normalizeCityName);
    const rank = names.includes(nameQuery) ? 0
      : names.some((alias) => alias.startsWith(nameQuery)) ? 1
      : names.some((alias) => alias.includes(nameQuery)) ? 2 : -1;
    if (rank === -1 || matches[rank].length >= 8) continue;

    const countryCode = code.split(".")[0];
    const region = [regions[code], countries.of(countryCode)].filter(Boolean).join(", ");
    if (regionQuery && ![region, countryCode].some((value) => normalizeCityName(value).includes(regionQuery))) continue;
    matches[rank].push({ id, name, region, latitude, longitude });
    if (matches[0].length === 8) break;
  }
  return matches.flat().slice(0, 8);
}

function clearPairing() {
  clearTimeout(watchTimer);
  activeSession = undefined;
  pairing.hidden = true;
  commandRow.hidden = false;
  manualWeather.hidden = true;
  forecastPrompt.hidden = true;
}

function cityWeatherCommand(condition, hemisphere) {
  return "/dwss:weather " + condition + " " + hemisphere + " " + (new Date().getMonth() + 1);
}

async function forecastCondition(city) {
  const cached = forecasts.get(city.id);
  if (cached?.expiresAt > Date.now()) return cached.condition;
  if (forecastRetryAt > Date.now()) throw new Error("The forecast service is busy.");
  const url = new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");
  url.search = new URLSearchParams({ lat: city.latitude.toFixed(4), lon: city.longitude.toFixed(4) });

  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "strict-origin-when-cross-origin",
    signal: AbortSignal.timeout?.(12000),
  });
  if (response.status === 429) {
    const wait = Number(response.headers.get("Retry-After"));
    forecastRetryAt = Date.now() + (wait > 0 ? wait * 1000 : 60000);
  }
  if (!response.ok) throw new Error("The forecast could not load.");

  const { properties } = await response.json();
  const periods = properties?.timeseries ?? [];
  const current = periods.findLast((period) => Date.parse(period.time) <= Date.now()) ?? periods[0];
  const symbol = current?.data?.next_1_hours?.summary?.symbol_code ?? current?.data?.next_6_hours?.summary?.symbol_code;
  if (!symbol) throw new Error("The forecast is unavailable for this city.");
  const condition = symbol.includes("snow") ? "snow" : symbol.includes("thunder") ? "thunder"
    : /rain|sleet/.test(symbol) ? "rain" : "clear";
  const expiry = Date.parse(response.headers.get("Expires"));
  forecasts.set(city.id, { condition, expiresAt: Number.isFinite(expiry) ? expiry : Date.now() + 15 * 60000 });
  return condition;
}

async function showCityForecast(city, version) {
  results.hidden = true;
  cityName.textContent = [city.name, city.region].filter(Boolean).join(" · ");
  if (!forecastAccepted) {
    statusText.textContent = "One-time forecast";
    status.dataset.state = "snapshot";
    instructions.textContent = "Get a free weather command for this city.";
    detail.textContent = "";
    renewButton.hidden = true;
    commandRow.hidden = true;
    forecastPrompt.hidden = false;
    pairing.hidden = false;
    showMessage("");
    forecastButton.focus();
    return;
  }
  showMessage("Fetching the forecast for " + city.name + "…");
  try {
    const condition = await forecastCondition(city);
    if (version !== requestVersion) return;
    command.textContent = cityWeatherCommand(condition, city.latitude < 0 ? "south" : "north");
    copyButton.textContent = "Copy";
    pairing.hidden = false;
    renderState({ state: "snapshot", condition });
    detail.textContent = "Forecast by MET Norway. Use the command to apply this report for up to 12 minutes.";
    showMessage("");
    copyButton.focus();
  } catch {
    if (version !== requestVersion) return;
    showManualWeather(city);
    showMessage("The forecast could not load. You can choose a weather condition below.", true);
  }
}

function showManualWeather(city) {
  results.hidden = true;
  cityName.textContent = [city.name, city.region].filter(Boolean).join(" · ");
  statusText.textContent = "Manual update";
  status.dataset.state = "manual";
  instructions.textContent = "Choose the weather you want to apply in Minecraft.";
  detail.textContent = "Paste the command in chat as an operator with cheats enabled. It applies for up to 12 minutes.";
  weatherCondition.value = "";
  manualHemisphere.value = city.latitude < 0 ? "south" : "north";
  command.textContent = "";
  copyButton.textContent = "Copy";
  copyButton.disabled = true;
  commandRow.hidden = true;
  renewButton.hidden = true;
  manualWeather.hidden = false;
  pairing.hidden = false;
  showMessage("Automatic updates need a hosted weather service.");
  weatherCondition.focus();
}

function renderState(session) {
  const state = session.state;
  const [label, guidance, note] = states[state];
  const report = session.condition
    ? label + " · " + session.condition[0].toUpperCase() + session.condition.slice(1)
    : label;
  if (statusText.textContent !== report) statusText.textContent = report;
  status.dataset.state = state;
  instructions.textContent = guidance;
  detail.textContent = note;
  copyButton.disabled = !["waiting", "snapshot"].includes(state);
  renewButton.hidden = !["snapshot", "expired", "needs_pack", "disconnected"].includes(state);
  renewButton.textContent = state === "snapshot" ? "Get a new report" : "Get a new command";
}

async function checkSession(id) {
  if (activeSession !== id) return;
  try {
    const session = await api("/api/sessions/" + id);
    if (activeSession !== id) return;
    renderState(session);
    showMessage("");
    if (!renewButton.hidden) return;
  } catch (error) {
    if (activeSession !== id) return;
    if (error.status === 404) {
      renderState({ state: "expired" });
      return;
    }
    showMessage(error.message, true);
  }
  watchTimer = setTimeout(() => checkSession(id), status.dataset.state === "live" ? 8_000 : 2_500);
}

async function startPairing(city) {
  const version = ++requestVersion;
  const snapshot = updateMode.value === "snapshot";
  selectedCity = city;
  clearPairing();
  if (!service) {
    if (Number.isFinite(city.latitude) && Number.isFinite(city.longitude)) {
      await showCityForecast(city, version);
    } else {
      showManualWeather(city);
    }
    return;
  }
  results.hidden = true;
  showMessage(snapshot ? "Fetching your weather…" : "Preparing your connection…");
  try {
    const session = await api(snapshot ? "/api/weather-command" : "/api/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cityId: city.id, timeZone }),
    });
    if (version !== requestVersion) return;
    activeSession = session.id;
    cityName.textContent = session.place.name + (session.place.region ? " · " + session.place.region : "");
    command.textContent = session.command;
    copyButton.textContent = "Copy";
    pairing.hidden = false;
    renderState(session);
    showMessage("");
    copyButton.focus();
    if (!snapshot) watchTimer = setTimeout(() => checkSession(session.id), 2_500);
  } catch (error) {
    if (version !== requestVersion) return;
    results.hidden = false;
    showMessage(error.message, true);
  }
}

function renderCities(cities) {
  results.replaceChildren(...cities.map((city) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const name = document.createElement("strong");
    const region = document.createElement("small");
    const label = document.createElement("span");
    const arrow = document.createElement("span");
    button.type = "button";
    button.className = "city-result";
    name.textContent = city.name;
    region.textContent = city.region;
    arrow.className = "city-result-arrow";
    arrow.textContent = "→";
    arrow.setAttribute("aria-hidden", "true");
    label.append(name, region);
    button.append(label, arrow);
    button.addEventListener("click", () => startPairing(city));
    item.append(button);
    return item;
  }));
  results.hidden = cities.length === 0;
}

cityForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const query = cityInput.value.trim();
  if (query.length < 2) {
    showMessage("Enter at least two characters.", true);
    return;
  }
  const version = ++requestVersion;
  selectedCity = undefined;
  clearPairing();
  results.hidden = true;
  searchButton.disabled = true;
  showMessage("Searching…");
  try {
    const cities = await findCities(query);
    if (version !== requestVersion) return;
    renderCities(cities);
    showMessage(cities.length ? "" : "No results. Try a nearby city.");
    results.querySelector("button")?.focus();
  } catch (error) {
    if (version === requestVersion) showMessage(error.message, true);
  } finally {
    searchButton.disabled = false;
  }
});

copyButton.addEventListener("click", async () => {
  const value = command.textContent;
  try {
    await navigator.clipboard.writeText(value);
    if (command.textContent === value) copyButton.textContent = "Copied";
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(command);
    selection.removeAllRanges();
    selection.addRange(range);
    showMessage("Select and copy the command above.");
  }
});
renewButton.addEventListener("click", () => startPairing(selectedCity));
function updateManualCommand() {
  const condition = weatherCondition.value;
  if (!selectedCity || !["clear", "rain", "thunder", "snow"].includes(condition)) {
    commandRow.hidden = true;
    return;
  }
  const hemisphere = manualHemisphere.value === "south" ? "south" : "north";
  command.textContent = cityWeatherCommand(condition, hemisphere);
  copyButton.textContent = "Copy";
  copyButton.disabled = false;
  commandRow.hidden = false;
}
weatherCondition.addEventListener("change", updateManualCommand);
manualHemisphere.addEventListener("change", updateManualCommand);
forecastButton.addEventListener("click", () => {
  forecastAccepted = true;
  if (selectedCity) return startPairing(selectedCity);
});
updateMode.addEventListener("change", () => {
  if (selectedCity) startPairing(selectedCity);
});

if (!service) {
  updateMode.closest(".update-mode").hidden = true;
  showMessage("Select a city for a free one-time weather forecast.");
}

const { client, slot } = window.DWSS_AD ?? {};
if (location.protocol === "https:" && /^ca-pub-\d{16}$/.test(client) && /^\d{1,20}$/.test(slot)) {
  const area = document.querySelector("#site-ad");
  const ad = area.querySelector("ins");
  ad.dataset.adClient = client;
  ad.dataset.adSlot = slot;
  const narrow = window.matchMedia("(max-width: 354px)").matches;
  ad.style.width = narrow ? "234px" : "320px";
  ad.style.height = narrow ? "60px" : "50px";

  area.hidden = false;
  try {
    (window.adsbygoogle ??= []).push({});
  } catch {
    area.hidden = true;
  }
}
