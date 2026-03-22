# 인카운터-재구축

이 폴더는 기존 본 프로젝트에서 분리한 "비전투 인카운터 전용" 작업 루트입니다.
새 프로젝트를 시작할 때는 이 폴더만 옮겨도 기준 데이터와 재생성 스크립트를 같이 가져갈 수 있게 정리했습니다.

## Start Here

- 최종 기준 데이터: `output/is3_noncombat_events_v27.json`
- 경량 배포본: `output/is3_noncombat_events_v27_compact.min.json`
- OCR 정제 참조본: `encounter_ocr.json`
- 이미지 매핑: `output/encounter_image_manifest.json`
- 원본 텍스트: `source/로그라이크 인카운터 모음.txt`
- 분할 이미지: `source/인카운터-분활/`
- 인수인계 문서: `HANDOFF.md`

## 현재 상태

- 비전투 이벤트 룸: 72개
- 전체 선택지: 181개
- 모든 룸에 `allowed_floors` 적용 완료
- 플래그 진입 조건이 있는 룸: 3개
- 플래그를 부여하는 선택지: 4개
- `source_image_primary`가 붙은 룸: 72개

## 폴더 개요

- `source/`: 원본 텍스트와 분할 이미지
- `raw/`: OCR 원본 보존본
- `output/`: 새 프로젝트에서 바로 사용할 JSON 산출물
- `scripts/`: OCR 정제, 이벤트 생성, 이미지 매핑 스크립트

## 재생성 스크립트

- `python scripts/repair_encounter_ocr.py`
- `python scripts/build_noncombat_events_from_text.py`
- `python scripts/attach_encounter_images.py`
- `node scripts/validate_noncombat_event_chains.mjs`

`build_noncombat_events_from_text.py`는 이제 현재 폴더의 `output/is3_noncombat_events_v27.json`을 직접 갱신합니다.
