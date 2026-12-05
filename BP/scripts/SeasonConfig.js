export const HEMISPHERE_KEY = "dwss:hemisphere";
export const HUD_KEY = "dwss:scoreboard";
export const ENABLED_KEY = "dwss:enabled";
export const OVERWORLD = "minecraft:overworld";

export const ADMIN_ITEM = Object.freeze({
  typeId: "minecraft:clock",
  nameTag: "§bSeason Sync Remote",
});

const SEASONS = [
  { name: "Winter", color: "§b" },
  { name: "Spring", color: "§a" },
  { name: "Summer", color: "§e" },
  { name: "Autumn", color: "§6" },
];

export function seasonForMonth(month, hemisphere) {
  const northernMonth = hemisphere === "south" ? month + 6 : month;
  return SEASONS[Math.floor((northernMonth % 12) / 3)];
}
