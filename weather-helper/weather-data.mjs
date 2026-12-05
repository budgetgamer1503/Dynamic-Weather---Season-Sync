const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
const THUNDER_CODES = new Set([95, 96, 99]);

async function requestJson(endpoint, params) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error("The weather service returned HTTP " + response.status + ".");
  return response.json();
}

function conditionFromReport(current) {
  if (!Number.isInteger(current?.weather_code)) throw new Error("The weather service sent an incomplete report.");
  if (current.snowfall > 0 || SNOW_CODES.has(current.weather_code)) return "snow";
  if (THUNDER_CODES.has(current.weather_code)) return "thunder";
  if (RAIN_CODES.has(current.weather_code)) return "rain";
  return "clear";
}

export async function getWeather(location) {
  const { current } = await requestJson("https://api.open-meteo.com/v1/forecast", {
    latitude: location.latitude,
    longitude: location.longitude,
    current: "weather_code,snowfall",
  });
  return conditionFromReport(current);
}

export function formatWeatherCommand(condition, latitude, month) {
  const hemisphere = latitude < 0 ? "south" : "north";
  return "dwss:weather " + condition + " " + hemisphere + " " + month;
}

export async function searchCities(query) {
  const { results = [] } = await requestJson("https://geocoding-api.open-meteo.com/v1/search", {
    name: query,
    count: 8,
    language: "en",
  });
  return results;
}

export function getCity(id) {
  return requestJson("https://geocoding-api.open-meteo.com/v1/get", { id, language: "en" });
}
