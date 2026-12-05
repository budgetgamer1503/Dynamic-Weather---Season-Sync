import {
  world,
  system,
  CustomCommandParamType,
  CommandPermissionLevel,
  CustomCommandStatus,
} from "@minecraft/server";
import { ADMIN_ITEM } from "./SeasonConfig.js";
import { WeatherManager, WEATHER_CHOICES } from "./WeatherManager.js";
import { ScoreboardManager } from "./ScoreboardManager.js";
import { UIManager } from "./UIManager.js";

const weather = new WeatherManager();
const scoreboard = new ScoreboardManager(weather);
const ui = new UIManager(weather, scoreboard);
const WEATHER_ENUM = "dwss:condition";
const HEMISPHERE_ENUM = "dwss:hemisphere";
let lastSeason;

world.afterEvents.weatherChange.subscribe((event) => weather.weatherChanged(event));
world.afterEvents.itemUse.subscribe(({ source, itemStack }) => {
  if (itemStack?.typeId === ADMIN_ITEM.typeId && itemStack.nameTag === ADMIN_ITEM.nameTag) {
    system.run(() => ui.open(source));
  }
});

system.runInterval(() => weather.updateSnow(), 10);
system.runInterval(() => {
  weather.updateWeather();
  scoreboard.update();

  const { color, name } = weather.season;
  if (lastSeason && lastSeason !== name) {
    for (const player of world.getPlayers()) {
      player.onScreenDisplay.setActionBar(color + "§l» " + name + " has arrived «");
    }
  }
  lastSeason = name;
}, 40);

system.beforeEvents.startup.subscribe(({ customCommandRegistry: registry }) => {
  registry.registerEnum(WEATHER_ENUM, WEATHER_CHOICES);
  registry.registerEnum(HEMISPHERE_ENUM, ["north", "south"]);

  registry.registerCommand({
    name: "dwss:menu",
    description: "Open the Season Sync settings.",
    permissionLevel: CommandPermissionLevel.Admin,
  }, ({ sourceEntity }) => {
    if (sourceEntity?.typeId !== "minecraft:player") {
      return { status: CustomCommandStatus.Failure, message: "Run this as a player." };
    }
    system.run(() => ui.open(sourceEntity));
    return { status: CustomCommandStatus.Success };
  });

  registry.registerCommand({
    name: "dwss:status",
    description: "Show the current season and weather source.",
    permissionLevel: CommandPermissionLevel.Admin,
  }, () => {
    const { name, color } = weather.season;
    return {
      status: CustomCommandStatus.Success,
      message: color + name + " §f— " + weather.getWeatherLabel(),
    };
  });

  registry.registerCommand({
    name: "dwss:hud",
    description: "Toggle the season and weather HUD.",
    permissionLevel: CommandPermissionLevel.Admin,
  }, () => {
    system.run(() => { scoreboard.enabled = !scoreboard.enabled; });
    return { status: CustomCommandStatus.Success };
  });

  registry.registerCommand({
    name: "dwss:weather",
    description: "Accept a weather report from the Windows weather helper.",
    permissionLevel: CommandPermissionLevel.Admin,
    mandatoryParameters: [
      { name: WEATHER_ENUM, type: CustomCommandParamType.Enum },
      { name: HEMISPHERE_ENUM, type: CustomCommandParamType.Enum },
      { name: "hostMonth", type: CustomCommandParamType.Integer },
    ],
  }, (_, condition, hemisphere, hostMonth) => {
    if (!Number.isInteger(hostMonth) || hostMonth < 1 || hostMonth > 12) {
      return { status: CustomCommandStatus.Failure, message: "Host month must be 1–12." };
    }

    system.run(() => {
      weather.receive(condition, hemisphere, hostMonth);
      scoreboard.update();
    });
    return { status: CustomCommandStatus.Success, message: "Weather report accepted." };
  });
});
