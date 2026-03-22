import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE_IMAGE_ROOT = ROOT / "source" / "인카운터-분활"
OUTPUT_ROOT = ROOT / "output"
MANIFEST_PATH = OUTPUT_ROOT / "encounter_image_manifest.json"

TARGET_JSONS = [
    OUTPUT_ROOT / "is3_noncombat_events_v27.json",
    OUTPUT_ROOT / "is3_noncombat_events_v27_compact.json",
    OUTPUT_ROOT / "is3_noncombat_events_v27_compact.min.json",
    OUTPUT_ROOT / "is3_noncombat_events_v27_ultra.min.json",
]


def relpath(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def parse_encounter_number(value: str) -> int | None:
    match = re.search(r"(\d+)", value)
    if not match:
        return None
    return int(match.group(1))


def parse_room_event_number(room_id: str) -> int | None:
    match = re.search(r"(?:^|_)event_(\d+)", room_id)
    if match:
        return int(match.group(1))
    return parse_encounter_number(room_id)


def normalize_lookup_text(value: str) -> str:
    return re.sub(r"[\s\.\-_:()]+", "", value).strip().lower()


def build_encounter_aliases(name: str) -> list[str]:
    aliases = {normalize_lookup_text(name)}
    stripped = re.sub(r"^인카운터_\d+", "", name).strip()
    if stripped:
        aliases.add(normalize_lookup_text(stripped))
    paren_match = re.search(r"\(([^)]+)\)", name)
    if paren_match:
        aliases.add(normalize_lookup_text(paren_match.group(1)))
    return sorted(alias for alias in aliases if alias)


def encounter_sort_key(name: str) -> tuple[int, str]:
    return (parse_encounter_number(name) or 10**9, name)


def build_encounter_manifest() -> dict[str, dict[str, object]]:
    manifest: dict[str, dict[str, object]] = {}

    for encounter_dir in sorted(SOURCE_IMAGE_ROOT.iterdir(), key=lambda item: encounter_sort_key(item.name)):
        if not encounter_dir.is_dir():
            continue

        image_paths = [
            relpath(path)
            for path in sorted(encounter_dir.iterdir(), key=lambda item: item.name)
            if path.is_file() and path.suffix.lower() in {".webp", ".png", ".jpg", ".jpeg"}
        ]
        if not image_paths:
            continue

        manifest[encounter_dir.name] = {
            "encounter_number": parse_encounter_number(encounter_dir.name),
            "aliases": build_encounter_aliases(encounter_dir.name),
            "primary_image": image_paths[0],
            "image_refs": image_paths,
        }

    return manifest


def get_room_encounter_key(room: dict, encounter_keys_by_number: dict[int, str]) -> str | None:
    if isinstance(room.get("source_encounter_key"), str):
        return room["source_encounter_key"]

    source_ref = room.get("source_ref")
    if isinstance(source_ref, str):
        number = parse_encounter_number(source_ref)
        if number is not None:
            return encounter_keys_by_number.get(number)

    room_id = room.get("room_id")
    if isinstance(room_id, str):
        number = parse_room_event_number(room_id)
        if number is not None:
            return encounter_keys_by_number.get(number)

    return None


def attach_images_to_rooms(
    rooms: list[dict],
    manifest: dict[str, dict[str, object]],
    room_encounter_key_by_id: dict[str, str] | None = None,
) -> tuple[list[dict], dict[str, str]]:
    encounter_keys_by_number = {
        data["encounter_number"]: key
        for key, data in manifest.items()
        if isinstance(data.get("encounter_number"), int)
    }
    encounter_keys_by_alias = {
        alias: key
        for key, data in manifest.items()
        for alias in data.get("aliases", [])
        if isinstance(alias, str)
    }
    next_room_encounter_key_by_id = dict(room_encounter_key_by_id or {})

    for room in rooms:
        room_id = room.get("room_id")
        if not isinstance(room_id, str):
            continue

        encounter_key = next_room_encounter_key_by_id.get(room_id)
        if not encounter_key:
            source_ref = room.get("source_ref")
            if isinstance(source_ref, str):
                encounter_key = encounter_keys_by_alias.get(normalize_lookup_text(source_ref))
        if not encounter_key:
            encounter_key = get_room_encounter_key(
                room,
                encounter_keys_by_number,
            )
        if not encounter_key:
            display_name = room.get("display_name")
            if isinstance(display_name, str):
                encounter_key = encounter_keys_by_alias.get(normalize_lookup_text(display_name))
        if not encounter_key or encounter_key not in manifest:
            continue

        next_room_encounter_key_by_id[room_id] = encounter_key
        image_meta = manifest[encounter_key]
        room["source_encounter_key"] = encounter_key
        room["source_image_primary"] = image_meta["primary_image"]
        room["source_image_refs"] = image_meta["image_refs"]

    return rooms, next_room_encounter_key_by_id


def load_rooms(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))


def write_rooms(path: Path, rooms: list[dict]) -> None:
    if path.name.endswith(".min.json"):
        path.write_text(json.dumps(rooms, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        return

    path.write_text(json.dumps(rooms, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    manifest = build_encounter_manifest()
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    room_encounter_key_by_id: dict[str, str] = {}
    for path in TARGET_JSONS:
        if not path.exists():
            continue
        rooms = load_rooms(path)
        rooms, room_encounter_key_by_id = attach_images_to_rooms(rooms, manifest, room_encounter_key_by_id)
        write_rooms(path, rooms)
        print(f"updated {path}")

    print(f"wrote {MANIFEST_PATH}")


if __name__ == "__main__":
    main()
