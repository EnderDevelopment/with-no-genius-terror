import { world, system, EntityDamageCause } from "@minecraft/server";

const ENTITY_ID = "torajo:with_no_genius";
const PARALYSIS_DURATION = 5;
const COOLDOWN = 20;
const FLASH_EVENT_INTERVAL = 45;

const APPEARANCE_LINES = [
  "It is standing behind you.",
  "You were never alone.",
  "The Genius is not here tonight.",
  "Do not turn around.",
  "He saw what you did.",
];

const PARALYSIS_LINES = [
  "Your legs stopped listening to you.",
  "You cannot run anymore.",
  "Stay still. He only watches.",
];

const AMBIENT_LINES = [
  "Something moved in the dark.",
  "Footsteps stopped right beside you.",
  "The air got heavier.",
];

const FLASH_EVENT_LINES = [
  "HE IS HERE",
  "WITH NO GENIUS",
  "LOOK BEHIND YOU",
];

const ACTIONBAR_TICK = "He is near...";

let lastEventTick = -COOLDOWN;
let lastFlashTick = -FLASH_EVENT_INTERVAL;
let paralysisTargets = new Map();

function sendPlayerMessage(player, text) {
  try {
    player.sendMessage("§4" + text + "§r");
  } catch (e) {}
}

function sendPlayerActionbar(player, text) {
  try {
    player.onScreenDisplay.setActionBar(text);
  } catch (e) {}
}

function sendPlayerTitle(player, title, subtitle, fadeIn, stay, fadeOut) {
  try {
    player.onScreenDisplay.setTitle(title, {
      subtitle: subtitle,
      fadeInDuration: fadeIn,
      stayDuration: stay,
      fadeOutDuration: fadeOut,
    });
  } catch (e) {}
}

function screenFlash(player) {
  // Red screen flash built from a full-screen title plus a quick blur.
  try {
    player.onScreenDisplay.setTitle("§l§4" + FLASH_EVENT_LINES[Math.floor(Math.random() * FLASH_EVENT_LINES.length)], {
      fadeInDuration: 0,
      stayDuration: 6,
      fadeOutDuration: 4,
    });
    player.runCommand("camerashake add @s 0.4 0.5 positional");
  } catch (e) {}
}

function applyParalysis(player) {
  try {
    player.runCommand(`effect @s slowness 5 5 true`);
    player.runCommand(`effect @s jump_boost 5 250 true`);
    player.runCommand(`effect @s mining_fatigue 5 4 true`);
    player.runCommand(`effect @s weakness 5 3 true`);
  } catch (e) {}
  paralysisTargets.set(player.id, system.currentTick + PARALYSIS_DURATION * 20);
  sendPlayerTitle(player, "", "§c" + PARALYSIS_LINES[Math.floor(Math.random() * PARALYSIS_LINES.length)], 0, 60, 10);
}

function pickRandomNearbyPlayer(center, maxDist) {
  const players = world.getPlayers();
  const near = [];
  for (const p of players) {
    try {
      if (p.dimension.id === center.dimension.id && p.location.distanceTo(center) <= maxDist) {
        near.push(p);
      }
    } catch (e) {}
  }
  if (near.length === 0) return undefined;
  return near[Math.floor(Math.random() * near.length)];
}

function updateParalysis() {
  const tick = system.currentTick;
  for (const [id, until] of paralysisTargets) {
    if (tick >= until) {
      paralysisTargets.delete(id);
    }
  }
}

function randomHorrorEvent(tick) {
  if (tick - lastEventTick < COOLDOWN) return;
  const players = world.getPlayers();
  if (players.length === 0) return;

  const roll = Math.random();
  const victim = players[Math.floor(Math.random() * players.length)];

  if (roll < 0.3) {
    // Sudden appearance: teleport a monster close behind the victim.
    try {
      const loc = victim.location;
      const angle = Math.random() * Math.PI * 2;
      const spawnLoc = {
        x: loc.x + Math.cos(angle) * 6,
        y: loc.y,
        z: loc.z + Math.sin(angle) * 6,
      };
      victim.dimension.spawnEntity(ENTITY_ID, spawnLoc);
      sendPlayerActionbar(victim, "§4" + ACTIONBAR_TICK);
      sendPlayerMessage(victim, APPEARANCE_LINES[Math.floor(Math.random() * APPEARANCE_LINES.length)]);
      screenFlash(victim);
    } catch (e) {}
  } else if (roll < 0.55) {
    // Player paralysis.
    applyParalysis(victim);
  } else if (roll < 0.8) {
    // Custom creepy text only.
    sendPlayerMessage(victim, AMBIENT_LINES[Math.floor(Math.random() * AMBIENT_LINES.length)]);
  } else {
    // Unpredictable: sudden screen flash without an entity.
    screenFlash(victim);
    sendPlayerMessage(victim, APPEARANCE_LINES[Math.floor(Math.random() * APPEARANCE_LINES.length)]);
  }
  lastEventTick = tick;
}

function randomFlashEvent(tick) {
  if (tick - lastFlashTick < FLASH_EVENT_INTERVAL) return;
  const players = world.getPlayers();
  for (const p of players) {
    if (Math.random() < 0.25) {
      screenFlash(p);
    }
  }
  lastFlashTick = tick;
}

system.runInterval(() => {
  updateParalysis();
  const tick = system.currentTick;
  randomHorrorEvent(tick);
  randomFlashEvent(tick);
}, 20);

world.afterEvents.entityHitEntity.subscribe((event) => {
  const { damagingEntity, hitEntity } = event;
  if (damagingEntity?.typeId === ENTITY_ID && hitEntity?.typeId === "minecraft:player") {
    applyParalysis(hitEntity);
    sendPlayerMessage(hitEntity, "He touched you.");
  }
});

world.afterEvents.entityDie.subscribe((event) => {
  const deadEntity = event.deadEntity;
  if (deadEntity?.typeId === ENTITY_ID) {
    const players = world.getPlayers();
    for (const p of players) {
      try {
        if (p.dimension.id === deadEntity.dimension.id) {
          sendPlayerMessage(p, "It went quiet again. For now.");
        }
      } catch (e) {}
    }
  }
});
