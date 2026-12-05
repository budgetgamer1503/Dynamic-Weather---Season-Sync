import { world, DisplaySlotId, ObjectiveSortOrder } from "@minecraft/server";
import { HUD_KEY } from "./SeasonConfig.js";

const OBJECTIVE = "dwss_hud";

export class ScoreboardManager {
  constructor(weather) {
    this.weather = weather;
    this.lastRender = "";
  }

  get enabled() {
    return world.getDynamicProperty(HUD_KEY) !== false;
  }

  set enabled(value) {
    world.setDynamicProperty(HUD_KEY, value);
    this.update();
  }

  update() {
    if (!this.enabled) {
      const current = world.scoreboard.getObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
      if (current?.objective.id === OBJECTIVE) {
        world.scoreboard.clearObjectiveAtDisplaySlot(DisplaySlotId.Sidebar);
      }
      this.lastRender = "";
      return;
    }

    const { name, color } = this.weather.season;
    const lines = [
      "§fSeason: " + color + name,
      "§fWeather: " + this.weather.getWeatherLabel(),
    ];
    const signature = lines.join("|");
    if (signature === this.lastRender) return;

    const scoreboard = world.scoreboard;
    const objective = scoreboard.getObjective(OBJECTIVE) ?? scoreboard.addObjective(OBJECTIVE, "§l§b» Season Sync «");
    for (const participant of objective.getParticipants()) objective.removeParticipant(participant);
    lines.forEach((line, index) => objective.setScore(line, lines.length - index));
    scoreboard.setObjectiveAtDisplaySlot(DisplaySlotId.Sidebar, {
      objective,
      sortOrder: ObjectiveSortOrder.Descending,
    });
    this.lastRender = signature;
  }
}
