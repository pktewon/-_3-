#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

function readRooms(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("Encounter payload must be a room array.");
  }
  return parsed;
}

function getSourceOrderKey(sourceRef) {
  const match = String(sourceRef ?? "").match(/^(\d+)\./);
  if (!match) {
    return Number.MAX_SAFE_INTEGER;
  }

  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) ? parsed : Number.MAX_SAFE_INTEGER;
}

function formatOutcomeOverrides(choice) {
  const overrides = Array.isArray(choice?.outcome_next_room_overrides)
    ? choice.outcome_next_room_overrides
        .filter((entry) => entry && typeof entry === "object")
        .map((entry) => `${entry.tag ?? "?"}->${entry.next_room_id ?? "?"}`)
        .filter(Boolean)
    : [];

  return overrides.length > 0 ? ` [outcome overrides: ${overrides.join(", ")}]` : "";
}

function main() {
  const inputPath = path.resolve(process.argv[2] ?? "output/is3_noncombat_events_v27.json");
  const rooms = readRooms(inputPath);
  const roomById = new Map(rooms.map((room) => [room.room_id, room]));
  const grouped = new Map();
  const missingTargets = [];
  let internalLinkCount = 0;

  for (const room of rooms) {
    for (const choice of room.choices ?? []) {
      const nextRoomId = String(choice?.next_room_id ?? "");
      if (!nextRoomId || nextRoomId === "__EXIT__" || nextRoomId.startsWith("combat_")) {
        continue;
      }

      if (!roomById.has(nextRoomId)) {
        missingTargets.push(`${room.room_id}:${choice.choice_id}->${nextRoomId}`);
        continue;
      }

      internalLinkCount += 1;

      const key = room.source_ref ?? room.display_name ?? room.room_id;
      const current = grouped.get(key) ?? {
        source_ref: room.source_ref ?? room.room_id,
        display_name: room.display_name ?? room.room_id,
        source_subtitle: room.source_subtitle ?? "",
        links: [],
      };

      current.links.push(
        `${room.room_id}.${choice.choice_id} -> ${nextRoomId}${formatOutcomeOverrides(choice)}`,
      );
      grouped.set(key, current);
    }
  }

  const groups = [...grouped.values()].sort((left, right) => {
    const orderDelta = getSourceOrderKey(left.source_ref) - getSourceOrderKey(right.source_ref);
    if (orderDelta !== 0) {
      return orderDelta;
    }

    return String(left.source_ref).localeCompare(String(right.source_ref), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  });

  console.log(`[validate_noncombat_event_chains] file: ${inputPath}`);
  console.log(`[validate_noncombat_event_chains] rooms: ${rooms.length}`);
  console.log(`[validate_noncombat_event_chains] internal next_room_id handoffs: ${internalLinkCount}`);

  for (const group of groups) {
    const title = [group.source_ref, group.source_subtitle].filter(Boolean).join(" / ");
    console.log("");
    console.log(title || group.display_name);
    for (const link of group.links) {
      console.log(`- ${link}`);
    }
  }

  if (missingTargets.length > 0) {
    console.log("");
    console.log("[missing next_room_id targets]");
    for (const link of missingTargets) {
      console.log(`- ${link}`);
    }
    process.exitCode = 1;
    return;
  }

  if (internalLinkCount === 0) {
    process.exitCode = 1;
  }
}

main();
