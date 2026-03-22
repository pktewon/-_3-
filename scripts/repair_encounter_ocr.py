import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE_TEXT_PATH = ROOT / "source" / "로그라이크 인카운터 모음.txt"
SPLIT_IMAGE_ROOT = ROOT / "source" / "인카운터-분활"
RAW_OCR_PATH = ROOT / "raw" / "encounter_ocr.raw.json"
OUTPUT_PATH = ROOT / "encounter_ocr.json"


def normalize_block(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in text.split("\n")]
    joined = "\n".join(lines)
    joined = re.sub(r"\n{3,}", "\n\n", joined)
    return joined.strip()


def split_main_sections(text: str) -> tuple[dict[int, str], str]:
    matches = list(re.finditer(r"(?m)^(?P<num>\d+)\.\s*.+$", text))
    sections: dict[int, str] = {}
    tail = ""

    for index, match in enumerate(matches):
        num = int(match.group("num"))
        start = match.start()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        block = text[start:end].strip()

        if num == 50:
            tail_marker = block.find("cf)")
            if tail_marker == -1:
                tail_marker = block.find("일반작전과 긴급작전")
            if tail_marker != -1:
                tail = block[tail_marker:].strip()
                block = block[:tail_marker].strip()

        sections[num] = normalize_block(block)

    return sections, normalize_block(tail)


def split_reference_sections(tail: str) -> dict[int, str]:
    if not tail:
        return {}

    tail = re.sub(r"^cf\)\s*", "", tail).strip()
    normal_marker = "일반작전과 긴급작전"
    cann_marker = "캔낫과 할인"

    normal_start = tail.find(normal_marker)
    cann_start = tail.find(cann_marker)
    if normal_start == -1 or cann_start == -1 or cann_start <= normal_start:
        raise ValueError("참고 섹션(51, 52)을 분리하지 못했습니다.")

    return {
        51: normalize_block(tail[normal_start:cann_start]),
        52: normalize_block(tail[cann_start:]),
    }


def section_units(section_text: str) -> list[str]:
    units = [part.strip() for part in re.split(r"\n{2,}", section_text) if part.strip()]
    if units:
        return units
    return [line.strip() for line in section_text.splitlines() if line.strip()]


def split_for_page_count(section_text: str, page_count: int) -> list[str]:
    if page_count <= 0:
        return []

    units = section_units(section_text)
    if len(units) < page_count:
        units = [line.strip() for line in section_text.splitlines() if line.strip()]
    if len(units) < page_count:
        units = units + [""] * (page_count - len(units))

    base, remainder = divmod(len(units), page_count)
    chunks: list[str] = []
    cursor = 0
    for index in range(page_count):
        size = base + (1 if index < remainder else 0)
        if size == 0:
            chunks.append("")
            continue
        chunk = "\n\n".join(unit for unit in units[cursor : cursor + size] if unit)
        chunks.append(chunk.strip())
        cursor += size
    return chunks


def encounter_number(encounter_key: str) -> int:
    match = re.search(r"(\d+)", encounter_key)
    if not match:
        raise ValueError(f"인카운터 번호를 해석하지 못했습니다: {encounter_key}")
    return int(match.group(1))


def split_image_files() -> dict[str, list[str]]:
    result: dict[str, list[str]] = {}
    for encounter_dir in sorted(SPLIT_IMAGE_ROOT.iterdir(), key=lambda item: item.name):
        if not encounter_dir.is_dir():
            continue
        result[encounter_dir.name] = [
            file.name
            for file in sorted(encounter_dir.iterdir(), key=lambda item: item.name)
            if file.is_file() and file.suffix.lower() in {".webp", ".png", ".jpg", ".jpeg"}
        ]
    return result


def build_clean_ocr() -> dict[str, list[dict[str, str]]]:
    source_text = SOURCE_TEXT_PATH.read_text(encoding="utf-8")
    main_sections, tail = split_main_sections(source_text)
    reference_sections = split_reference_sections(tail)
    all_sections = {**main_sections, **reference_sections}

    raw_ocr = json.loads(RAW_OCR_PATH.read_text(encoding="utf-8"))
    image_files = split_image_files()

    clean: dict[str, list[dict[str, str]]] = {}
    for encounter_key in sorted(raw_ocr.keys(), key=encounter_number):
        number = encounter_number(encounter_key)
        section_text = all_sections.get(number, "")
        if not section_text:
            raise ValueError(f"정제 원문이 없는 인카운터입니다: {encounter_key}")

        raw_items = raw_ocr[encounter_key]
        expected_files = [item.get("file", "") for item in raw_items]
        discovered_files = image_files.get(encounter_key, expected_files)
        chunks = split_for_page_count(section_text, len(raw_items))

        clean[encounter_key] = []
        for index, raw_item in enumerate(raw_items):
            clean[encounter_key].append(
                {
                    "file": discovered_files[index] if index < len(discovered_files) else raw_item.get("file", ""),
                    "text": chunks[index] if index < len(chunks) else "",
                }
            )

    return clean


def main() -> None:
    clean = build_clean_ocr()
    OUTPUT_PATH.write_text(json.dumps(clean, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
