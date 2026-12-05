import { ModalFormData } from "@minecraft/server-ui";

export class UIManager {
  constructor(weather, scoreboard) {
    this.weather = weather;
    this.scoreboard = scoreboard;
  }

  async open(player) {
    if ((player.commandPermissionLevel ?? 0) < 1) {
      player.sendMessage("§cYou need operator permission to change Season Sync settings.");
      return;
    }

    const { color, name } = this.weather.season;
    const response = await new ModalFormData()
      .title("§l§bSeason Sync")
      .label("§fSeason: " + color + name + "\n§fWeather: " + this.weather.getWeatherLabel())
      .toggle("Weather Sync and Seasonal Snowfall", { defaultValue: this.weather.enabled })
      .toggle("Scoreboard HUD", { defaultValue: this.scoreboard.enabled })
      .dropdown("Hemisphere when the weather helper is disconnected", ["Northern", "Southern"], {
        defaultValueIndex: Number(this.weather.hemisphere === "south"),
      })
      .show(player);
    if (response.canceled) return;

    const values = response.formValues;
    const [enabled, hud, hemisphere] = values.slice(-3);
    this.weather.enabled = Boolean(enabled);
    if (!this.weather.getCurrentReport()) {
      this.weather.hemisphere = hemisphere === 1 ? "south" : "north";
    }
    this.weather.updateWeather();
    this.scoreboard.enabled = Boolean(hud);
    player.sendMessage("§aWeather and season settings saved.");
  }
}
