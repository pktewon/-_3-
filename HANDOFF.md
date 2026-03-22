# 인카운터 전용 프로젝트 인수인계

## 목적

이 작업물은 로그라이크 비전투 인카운터만 따로 분리해 새 프로젝트에서 재사용하기 위한 패키지입니다.
기존 마스터 시나리오, 맵 라우팅, 프론트엔드 UI 코드는 이 폴더의 필수 전제조건이 아닙니다.

## 새 프로젝트에 바로 가져갈 기준 파일

- `output/is3_noncombat_events_v27.json`
  - 가장 신뢰할 수 있는 최종 기준 데이터입니다.
  - 72개 룸, 181개 선택지, `allowed_floors`, `required_flags`, `granted_flags`, `source_image_primary`가 반영되어 있습니다.
- `output/encounter_image_manifest.json`
  - 인카운터 폴더와 실제 이미지 파일의 대응표입니다.
- `encounter_ocr.json`
  - OCR 원문을 정리한 참조용 데이터입니다.
- `source/로그라이크 인카운터 모음.txt`
  - 룰상 진실로 간주한 원문 텍스트입니다.
- `source/인카운터-분활/`
  - 분할 이미지 원본입니다.

## 권장 이관 단위

새 프로젝트에 최소한 아래 항목은 같이 옮기는 편이 안전합니다.

- `output/`
- `source/`
- `encounter_ocr.json`
- `scripts/`
- `HANDOFF.md`
- `README.md`

`raw/encounter_ocr.raw.json`은 보존 가치가 있지만, 새 프로젝트를 가볍게 시작할 목적이면 선택 항목입니다.

## 현재 데이터 상태

- 최종 비전투 이벤트: 72개
- 전체 선택지: 181개
- 이미지가 연결된 룸: 72개
- OCR 키 수: 52개
- 이미지 폴더 수: 52개
- 실제 이미지 파일 수: 277개
- 빈 이미지 폴더: `인카운터_49`

## 중요한 예외

- `인카운터_51(일반작전과긴급작전)`과 `인카운터_52(캔낫과 할인)`은 참고용 설명 자료입니다.
- 위 두 항목은 최종 72개 비전투 이벤트 배열에 포함하지 않았습니다.
- 플래그 진입 조건이 있는 룸은 아래 3개입니다.
  - `is3_event_24_steadfast_knight` -> `FLAG_KNIGHT_START`
  - `is3_event_26_heart_of_caerula` -> `FLAG_ISLA_PHASE1`
  - `is3_event_27_hymn` -> `FLAG_ISLA_PHASE1`, `FLAG_ISLA_LOCKED`
- 플래그를 부여하는 선택지는 아래 4개입니다.
  - `is3_event_23_madmans_obsession::rage` -> `FLAG_KNIGHT_START`
  - `is3_event_23_madmans_obsession::shout` -> `FLAG_KNIGHT_START`
  - `is3_event_25_gathering_storm::infiltrate` -> `FLAG_ISLA_PHASE1`
  - `is3_event_26_heart_of_caerula::garden` -> `FLAG_ISLA_LOCKED`

## 이미지 경로 주의사항

- 현재 `source_image_primary`와 `source_image_refs`는 `source/인카운터-분활/...` 형식의 상대 경로를 사용합니다.
- 새 프로젝트에서 이미지를 그대로 쓰려면 동일한 상대 경로 구조를 유지해야 합니다.
- 다른 정적 자산 경로를 쓸 경우, JSON 안의 이미지 경로를 일괄 변환하는 후처리 단계가 필요합니다.

## 재생성 순서

1. `python scripts/repair_encounter_ocr.py`
2. `python scripts/build_noncombat_events_from_text.py`
3. `python scripts/attach_encounter_images.py`
4. `node scripts/validate_noncombat_event_chains.mjs`

현재 기준으로 가장 안정적인 산출물은 이미 생성되어 있는 `output/is3_noncombat_events_v27.json`입니다.
스크립트는 재생성용 참고 자산으로 보되, 새 프로젝트에 맞게 경로나 후처리만 조금 다듬어 쓰는 방식이 안전합니다.

## 새 프로젝트 시작 체크리스트

1. `output/is3_noncombat_events_v27.json`을 새 프로젝트의 기준 데이터로 채택합니다.
2. 런타임 상태에 `player.flags: string[]`를 둡니다.
3. 선택지 클릭 시 `choice.granted_flags`를 플레이어 상태에 누적합니다.
4. 선택지 렌더 전 `choice.required_flags`를 검사합니다.
5. 룸 렌더 시 `source_image_primary`가 있으면 텍스트 패널 상단에 이미지를 노출합니다.
6. 맵 시스템이 있다면 `allowed_floors`를 기준으로 층별 이벤트 풀을 구성합니다.
7. 기사 루트와 믈라 루트는 플래그 조건이 충족된 뒤에만 노출되게 분기합니다.

## 권장 정리 방향

- 새 프로젝트에서는 기존 본 프로젝트의 마스터 시나리오 병합 코드나 MAP 라우팅 코드를 그대로 가져오지 않는 편이 낫습니다.
- 먼저 인카운터 데이터 로더, 플래그 상태 엔진, 이미지 렌더링만 붙인 뒤 맵 생성기를 별도로 설계하는 편이 구조가 깔끔합니다.
- `output/is3_noncombat_events_v27_compact.min.json`은 배포용 후보이고, 유지보수 기준 파일은 사람이 읽기 쉬운 `output/is3_noncombat_events_v27.json`입니다.
