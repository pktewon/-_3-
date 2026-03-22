export interface EncounterEffect {
  hpDelta: number;
  maxHpDelta: number;
  lightDelta: number;
  ingotsDelta: number;
  hopeDelta: number;
  shieldDelta: number;
  keysDelta: number;
  diceDelta: number;
  score: number;
}

export interface EncounterChoice {
  id: string;
  label: string;
  description: string;
  requiredFlags: string[];
  grantedFlags: string[];
  nextEvent: string;
  effect: EncounterEffect;
  isForcedCombat: boolean;
}

export interface EncounterEvent {
  id: string;
  title: string;
  description: string;
  sourceImagePrimary?: string;
  requiredFlags: string[];
  allowedFloors: number[];
  choices: EncounterChoice[];
  sourceEncounterKey?: string;
}

export interface EncounterChoiceState {
  choice: EncounterChoice;
  missingFlags: string[];
  isLocked: boolean;
  isBestChoice: boolean;
  isDisabledByRejection: boolean;
}

type UnknownRecord = Record<string, unknown>;

const EXIT_EVENT_ID = 'none';

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

const readNumber = (value: unknown, fallback = 0): number =>
  typeof value === 'number' ? value : fallback;

const readStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

const readNumberArray = (value: unknown): number[] =>
  Array.isArray(value)
    ? value.filter((item): item is number => typeof item === 'number')
    : [];

const uniqueStrings = (values: string[]): string[] => Array.from(new Set(values));
const uniqueNumbers = (values: number[]): number[] => Array.from(new Set(values));

const normalizeNextEvent = (value: string): string =>
  !value || value === '__EXIT__' ? EXIT_EVENT_ID : value;

const joinParagraphs = (values: Array<string | undefined>): string =>
  values
    .map((value) => value?.trim() ?? '')
    .filter(Boolean)
    .join('\n\n');

const formatSignedValue = (value: number): string => `${value > 0 ? '+' : ''}${value}`;

const summarizeDelta = (label: string, value: number): string | null =>
  value === 0 ? null : `${label} ${formatSignedValue(value)}`;

const summarizeFlags = (grantedFlags: string[]): string | null =>
  grantedFlags.length > 0 ? `플래그 획득: ${grantedFlags.join(', ')}` : null;

const buildChoiceEffect = (
  record: UnknownRecord,
  grantedFlags: string[],
): EncounterEffect => {
  const hpDelta = readNumber(record.hp_change);
  const maxHpDelta = readNumber(record.max_hp_change);
  const lightDelta = readNumber(record.lantern_change);
  const ingotsDelta = readNumber(record.ingots_change);
  const hopeDelta = readNumber(record.hope_change);
  const shieldDelta = readNumber(record.shield_change);
  const keysDelta = readNumber(record.keys_change);
  const diceDelta = readNumber(record.dice_echo_change);

  const score =
    grantedFlags.length * 4 +
    hpDelta * 1.8 +
    maxHpDelta * 2.4 +
    lightDelta * 1.4 +
    ingotsDelta * 0.6 +
    hopeDelta * 1.2 +
    shieldDelta * 0.9 +
    keysDelta * 1 +
    diceDelta * 1.1 +
    (record.source_forced_combat_ref ? -2 : 0) +
    (readNumber(record.required_hp_min) > 0 ? -0.5 : 0) +
    (readNumber(record.required_lantern_min) > 0 ? -0.25 : 0) +
    (readNumber(record.required_ingots_min) > 0 ? -0.25 : 0);

  return {
    hpDelta,
    maxHpDelta,
    lightDelta,
    ingotsDelta,
    hopeDelta,
    shieldDelta,
    keysDelta,
    diceDelta,
    score,
  };
};

const summarizeChoiceDescription = (
  record: UnknownRecord,
  grantedFlags: string[],
  effect: EncounterEffect,
): string => {
  const parts = uniqueStrings(
    [
      readString(record.description).trim(),
      readString(record.transition_text).trim(),
      summarizeFlags(grantedFlags),
      summarizeDelta('HP', effect.hpDelta),
      summarizeDelta('최대 HP', effect.maxHpDelta),
      summarizeDelta('등불', effect.lightDelta),
      summarizeDelta('희망', effect.hopeDelta),
      summarizeDelta('오리지늄각뿔', effect.ingotsDelta),
      summarizeDelta('실드', effect.shieldDelta),
      summarizeDelta('열쇠', effect.keysDelta),
      summarizeDelta('주사위', effect.diceDelta),
      readNumber(record.success_chance_percent) > 0
        ? `성공 확률 ${readNumber(record.success_chance_percent)}%`
        : null,
      record.source_forced_combat_ref ? '전투 분기로 이동합니다.' : null,
    ].filter((value): value is string => Boolean(value && value.trim())),
  );

  return parts.join(' / ') || '결과 정보가 데이터에 없습니다.';
};

const buildLegacyDescription = (entry: UnknownRecord): string => {
  const variants = Array.isArray(entry.narrative_variants)
    ? entry.narrative_variants
    : [];
  const firstVariant = variants[0];
  const text = isRecord(firstVariant) && isRecord(firstVariant.text) ? firstVariant.text : null;

  const description = text
    ? joinParagraphs([
        readString(text.environment),
        readString(text.psychology),
        readString(text.phenomenon),
      ])
    : '';

  return description || readString(entry.description, '설명 데이터가 없습니다.');
};

const parseModernChoice = (value: unknown, index: number): EncounterChoice => {
  if (!isRecord(value)) {
    throw new Error(`선택지 ${index + 1}의 형식이 올바르지 않습니다.`);
  }

  const grantedFlags = uniqueStrings(readStringArray(value.granted_flags));
  const effect = buildChoiceEffect(value, grantedFlags);

  return {
    id: readString(value.id, `choice-${index + 1}`),
    label: readString(value.label, `선택지 ${index + 1}`),
    description: readString(value.description) || summarizeChoiceDescription(value, grantedFlags, effect),
    grantedFlags,
    requiredFlags: uniqueStrings(readStringArray(value.required_flags)),
    nextEvent: normalizeNextEvent(readString(value.next_event, EXIT_EVENT_ID)),
    effect,
    isForcedCombat: false,
  };
};

const parseLegacyChoice = (value: unknown, index: number): EncounterChoice => {
  if (!isRecord(value)) {
    throw new Error(`레거시 선택지 ${index + 1}의 형식이 올바르지 않습니다.`);
  }

  const grantedFlags = uniqueStrings([
    ...readStringArray(value.granted_flags),
    ...readStringArray(value.add_tags),
  ]);
  const effect = buildChoiceEffect(value, grantedFlags);

  return {
    id: readString(value.choice_id, `choice-${index + 1}`),
    label: readString(value.text, `선택지 ${index + 1}`),
    description: summarizeChoiceDescription(value, grantedFlags, effect),
    grantedFlags,
    requiredFlags: uniqueStrings([
      ...readStringArray(value.required_flags),
      ...readStringArray(value.required_tags),
    ]),
    nextEvent: normalizeNextEvent(
      readString(value.next_event) || readString(value.next_room_id, EXIT_EVENT_ID),
    ),
    effect,
    isForcedCombat: Boolean(value.source_forced_combat_ref),
  };
};

const parseModernEvent = (value: UnknownRecord): EncounterEvent | null => {
  if (
    typeof value.id !== 'string' ||
    typeof value.title !== 'string' ||
    !Array.isArray(value.choices)
  ) {
    return null;
  }

  return {
    id: value.id,
    title: value.title,
    description: readString(value.description, '설명 데이터가 없습니다.'),
    sourceImagePrimary: readString(value.source_image_primary) || undefined,
    requiredFlags: uniqueStrings(readStringArray(value.required_flags)),
    allowedFloors: uniqueNumbers(readNumberArray(value.allowed_floors)),
    choices: value.choices.map((choice, index) => parseModernChoice(choice, index)),
  };
};

const parseLegacyEvent = (value: UnknownRecord): EncounterEvent | null => {
  if (
    typeof value.room_id !== 'string' ||
    typeof value.display_name !== 'string' ||
    !Array.isArray(value.choices)
  ) {
    return null;
  }

  const spawnConditions = isRecord(value.spawn_conditions) ? value.spawn_conditions : null;

  return {
    id: value.room_id,
    title: value.display_name,
    description: buildLegacyDescription(value),
    sourceImagePrimary: readString(value.source_image_primary) || undefined,
    requiredFlags: uniqueStrings(
      spawnConditions
        ? [
            ...readStringArray(spawnConditions.required_flags),
            ...readStringArray(spawnConditions.required_tags),
          ]
        : [],
    ),
    allowedFloors: uniqueNumbers(
      spawnConditions ? readNumberArray(spawnConditions.floors) : [],
    ),
    choices: value.choices.map((choice, index) => parseLegacyChoice(choice, index)),
    sourceEncounterKey: readString(value.source_encounter_key) || undefined,
  };
};

export const parseEncounterDataset = (rawEvents: unknown): EncounterEvent[] => {
  if (!Array.isArray(rawEvents)) {
    throw new Error('인카운터 데이터는 배열이어야 합니다.');
  }

  return rawEvents.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new Error(`이벤트 ${index + 1}의 형식이 올바르지 않습니다.`);
    }

    const modernEvent = parseModernEvent(entry);
    if (modernEvent) {
      return modernEvent;
    }

    const legacyEvent = parseLegacyEvent(entry);
    if (legacyEvent) {
      return legacyEvent;
    }

    throw new Error(`이벤트 ${index + 1}에서 지원하지 않는 스키마를 발견했습니다.`);
  });
};

export const hasRequiredFlags = (playerFlags: string[], requiredFlags: string[]): boolean =>
  requiredFlags.every((flag) => playerFlags.includes(flag));

export const getMissingFlags = (playerFlags: string[], requiredFlags: string[]): string[] =>
  requiredFlags.filter((flag) => !playerFlags.includes(flag));

export const canEnterEncounter = (
  encounter: EncounterEvent,
  currentFloor: number,
  playerFlags: string[],
): boolean => {
  const floorAllowed =
    encounter.allowedFloors.length === 0 || encounter.allowedFloors.includes(currentFloor);

  return floorAllowed && hasRequiredFlags(playerFlags, encounter.requiredFlags);
};

export const filterEncountersForFloor = (
  encounters: EncounterEvent[],
  currentFloor: number,
  playerFlags: string[],
  excludedIds: string[] = [],
): EncounterEvent[] => {
  const floorPool = encounters.filter((encounter) =>
    canEnterEncounter(encounter, currentFloor, playerFlags),
  );
  const unseenPool = floorPool.filter((encounter) => !excludedIds.includes(encounter.id));

  return unseenPool.length > 0 ? unseenPool : floorPool;
};

export const pickRandomEncounter = (
  encounters: EncounterEvent[],
  currentFloor: number,
  playerFlags: string[],
  excludedIds: string[] = [],
): EncounterEvent | null => {
  const pool = filterEncountersForFloor(
    encounters,
    currentFloor,
    playerFlags,
    excludedIds,
  );

  if (pool.length === 0) {
    return null;
  }

  return pool[Math.floor(Math.random() * pool.length)] ?? null;
};

export const getBestChoiceId = (choices: EncounterChoice[]): string | null => {
  if (choices.length === 0) {
    return null;
  }

  const bestChoice = choices.reduce((best, current) =>
    current.effect.score > best.effect.score ? current : best,
  );

  return bestChoice.effect.score > 0 ? bestChoice.id : null;
};

export const buildChoiceStates = (
  choices: EncounterChoice[],
  playerFlags: string[],
  isInRejection: boolean,
): EncounterChoiceState[] => {
  const unlockedChoices = choices.filter((choice) =>
    hasRequiredFlags(playerFlags, choice.requiredFlags),
  );
  const bestChoiceId = isInRejection ? getBestChoiceId(unlockedChoices) : null;

  return choices.map((choice) => {
    const missingFlags = getMissingFlags(playerFlags, choice.requiredFlags);
    const isLocked = missingFlags.length > 0;
    const isBestChoice = choice.id === bestChoiceId;
    const isDisabledByRejection = !isLocked && isInRejection && isBestChoice;

    return {
      choice,
      missingFlags,
      isLocked,
      isBestChoice,
      isDisabledByRejection,
    };
  });
};
