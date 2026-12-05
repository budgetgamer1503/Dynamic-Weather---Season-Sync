import { system, world, WeatherType } from "@minecraft/server";
import { ENABLED_KEY, HEMISPHERE_KEY, OVERWORLD, seasonForMonth } from "./SeasonConfig.js";

const WEATHER_TYPES = Object.freeze({
  clear: WeatherType.Clear,
  rain: WeatherType.Rain,
  thunder: WeatherType.Thunder,
  snow: WeatherType.Clear,
});
const WEATHER_LABELS = Object.freeze({
  clear: "§eClear",
  rain: "§9Rain",
  thunder: "§8Thunder",
  snow: "§bSnow",
});
export const WEATHER_CHOICES = Object.keys(WEATHER_TYPES);
const REPORT_LIFETIME_MS = 12 * 60 * 1000;
const WEATHER_DURATION_TICKS = 1200;
const MOUNTAIN_SNOW_Y = 112;

export class WeatherManager {
  constructor() {
    this.report = null;
    this.lastAppliedTick = -Infinity;
    this.sky = null;
    this.dimension = null;
  }

  get enabled() {
    return world.getDynamicProperty(ENABLED_KEY) !== false;
  }

  set enabled(value) {
    world.setDynamicProperty(ENABLED_KEY, value);
    this.lastAppliedTick = -Infinity;
  }

  get hemisphere() {
    return world.getDynamicProperty(HEMISPHERE_KEY) ?? "north";
  }

  set hemisphere(value) {
    world.setDynamicProperty(HEMISPHERE_KEY, value);
  }

  get season() {
    const month = this.getCurrentReport()?.month ?? new Date().getMonth() + 1;
    return seasonForMonth(month, this.hemisphere);
  }

  getCurrentReport() {
    const age = Date.now() - (this.report?.receivedAt ?? -Infinity);
    return age >= 0 && age < REPORT_LIFETIME_MS ? this.report : null;
  }

  receive(condition, hemisphere, month) {
    this.hemisphere = hemisphere;
    this.report = { condition, month, receivedAt: Date.now() };
    this.lastAppliedTick = -Infinity;
    this.updateWeather();
  }

  updateWeather() {
    const report = this.enabled && this.getCurrentReport();
    if (!report || system.currentTick - this.lastAppliedTick < 800) return;

    this.dimension ??= world.getDimension("overworld");
    const sky = WEATHER_TYPES[report.condition];
    this.dimension.setWeather(sky, WEATHER_DURATION_TICKS);
    this.sky = sky;
    this.lastAppliedTick = system.currentTick;
  }

  weatherChanged({ dimension, newWeather }) {
    if (dimension !== OVERWORLD && dimension !== "overworld") return;
    this.sky = newWeather;
    const report = this.enabled && this.getCurrentReport();
    if (report && newWeather !== WEATHER_TYPES[report.condition]) {
      this.lastAppliedTick = -Infinity;
    }
  }

  getWeatherLabel() {
    const report = this.enabled && this.getCurrentReport();
    if (report) return WEATHER_LABELS[report.condition] + " §7(live)";
    return this.sky ? WEATHER_LABELS[this.sky.toLowerCase()] + " §7(Minecraft)" : "§7Minecraft weather";
  }

  updateSnow() {
    if (!this.enabled) return;

    const liveSnow = this.getCurrentReport()?.condition === "snow";
    const mountainSnow = this.season.name === "Winter" && this.sky && this.sky !== WeatherType.Clear;
    if (!liveSnow && !mountainSnow) return;

    for (const player of world.getPlayers()) {
      if (player.dimension.id !== OVERWORLD) continue;
      const { x, y, z } = player.location;
      if (!liveSnow && y < MOUNTAIN_SNOW_Y - 18) continue;

      for (let sample = 0; sample < 6; sample++) {
        const flakeX = x + (Math.random() - 0.5) * 24;
        const flakeZ = z + (Math.random() - 0.5) * 24;
        try {
          const surface = player.dimension.getTopmostBlock({ x: Math.floor(flakeX), z: Math.floor(flakeZ) });
          if (!surface || (!liveSnow && surface.y < MOUNTAIN_SNOW_Y)) continue;

          const flakeY = Math.max(y + 7, surface.y + 3);
          if (flakeY > y + 17 || flakeY >= player.dimension.heightRange.max) continue;
          player.spawnParticle("dwss:falling_snow", { x: flakeX, y: flakeY, z: flakeZ });
        } catch {
          // A chunk can unload while a player moves.
        }
      }
    }
  }
}
