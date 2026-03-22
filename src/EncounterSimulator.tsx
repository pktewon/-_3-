import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';

export interface EncounterChoice {
  id?: string;
  label: string;
  description: string;
  granted_flags: string[];
  required_flags: string[];
  next_event: string;
}

export interface EncounterEvent {
  id: string;
  title: string;
  description: string;
  source_image_primary?: string;
  required_flags: string[];
  allowed_floors: number[];
  choices: EncounterChoice[];
}

export interface EncounterHistoryEntry {
  eventId: string;
  eventTitle: string;
  choiceId?: string;
  choiceLabel: string;
  grantedFlags: string[];
  nextEventId: string;
  playerFlagsAfter: string[];
  timestamp: number;
}

export interface EncounterSimulatorProps {
  rawEvents: unknown;
  initialEventId?: string;
  initialFlags?: string[];
  initialFloor?: number;
  hideLockedChoices?: boolean;
  className?: string;
}

interface ChoiceViewModel extends EncounterChoice {
  missingFlags: string[];
  disabled: boolean;
}

type UnknownRecord = Record<string, unknown>;

const EXIT_EVENT_ID = 'none';
const DEFAULT_END_MESSAGE = '인카운터가 종료되었습니다.';

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readString = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : fallback;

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

const normalizeNextEvent = (value: string): string => {
  if (!value || value === '__EXIT__') {
    return EXIT_EVENT_ID;
  }

  return value;
};

const joinParagraphs = (values: Array<string | undefined>): string =>
  values
    .map((value) => value?.trim() ?? '')
    .filter(Boolean)
    .join('\n\n');

const formatSignedValue = (value: number): string => `${value > 0 ? '+' : ''}${value}`;

const summarizeDelta = (label: string, value: unknown): string | null => {
  if (typeof value === 'number') {
    return `${label} ${formatSignedValue(value)}`;
  }

  if (typeof value === 'string' && value.trim()) {
    return `${label} ${value}`;
  }

  return null;
};

const summarizeRequirement = (label: string, value: unknown): string | null => {
  if (typeof value === 'number') {
    return `${label} ${value} 이상 필요`;
  }

  return null;
};

const summarizeGrantedFlags = (record: UnknownRecord): string | null => {
  const grantedFlags = uniqueStrings([
    ...readStringArray(record.granted_flags),
    ...readStringArray(record.add_tags),
  ]);

  return grantedFlags.length > 0
    ? `플래그 획득: ${grantedFlags.join(', ')}`
    : null;
};

const summarizeChoiceDescription = (record: UnknownRecord): string => {
  const parts = uniqueStrings(
    [
      readString(record.description).trim(),
      readString(record.transition_text).trim(),
      summarizeGrantedFlags(record),
      summarizeRequirement('오리지늄각뿔', record.required_ingots_min),
      summarizeRequirement('HP', record.required_hp_min),
      summarizeRequirement('희망', record.required_hope_min),
      summarizeRequirement('열쇠', record.required_keys_min),
      summarizeRequirement('등불', record.required_lantern_min),
      summarizeDelta('오리지늄각뿔', record.ingots_change),
      summarizeDelta('HP', record.hp_change),
      summarizeDelta('최대 HP', record.max_hp_change),
      summarizeDelta('실드', record.shield_change),
      summarizeDelta('희망', record.hope_change),
      summarizeDelta('최대 희망', record.max_hope_change),
      summarizeDelta('주사위', record.dice_echo_change),
      summarizeDelta('열쇠', record.keys_change),
      summarizeDelta('등불', record.lantern_change),
      summarizeDelta('편성 인원', record.operator_capacity_change),
      summarizeDelta('거부 수치', record.operator_rejection_change),
      typeof record.success_chance_percent === 'number'
        ? `성공 확률 ${record.success_chance_percent}%`
        : null,
      record.repeat_last_selected_choice === true ? '직전 선택을 반복합니다.' : null,
      record.source_forced_combat_ref ? '전투 분기로 이동합니다.' : null,
    ].filter((item): item is string => Boolean(item && item.trim())),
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

  return {
    id: readString(value.id, `choice-${index + 1}`),
    label: readString(value.label, `선택지 ${index + 1}`),
    description: summarizeChoiceDescription(value),
    granted_flags: uniqueStrings(readStringArray(value.granted_flags)),
    required_flags: uniqueStrings(readStringArray(value.required_flags)),
    next_event: normalizeNextEvent(readString(value.next_event, EXIT_EVENT_ID)),
  };
};

const parseLegacyChoice = (value: unknown, index: number): EncounterChoice => {
  if (!isRecord(value)) {
    throw new Error(`레거시 선택지 ${index + 1}의 형식이 올바르지 않습니다.`);
  }

  return {
    id: readString(value.choice_id, `choice-${index + 1}`),
    label: readString(value.text, `선택지 ${index + 1}`),
    description: summarizeChoiceDescription(value),
    granted_flags: uniqueStrings([
      ...readStringArray(value.granted_flags),
      ...readStringArray(value.add_tags),
    ]),
    required_flags: uniqueStrings([
      ...readStringArray(value.required_flags),
      ...readStringArray(value.required_tags),
    ]),
    next_event: normalizeNextEvent(
      readString(value.next_event) || readString(value.next_room_id, EXIT_EVENT_ID),
    ),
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
    source_image_primary: readString(value.source_image_primary) || undefined,
    required_flags: uniqueStrings(readStringArray(value.required_flags)),
    allowed_floors: uniqueNumbers(readNumberArray(value.allowed_floors)),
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
    source_image_primary: readString(value.source_image_primary) || undefined,
    required_flags: uniqueStrings(
      spawnConditions
        ? [
            ...readStringArray(spawnConditions.required_flags),
            ...readStringArray(spawnConditions.required_tags),
          ]
        : [],
    ),
    allowed_floors: uniqueNumbers(
      spawnConditions ? readNumberArray(spawnConditions.floors) : [],
    ),
    choices: value.choices.map((choice, index) => parseLegacyChoice(choice, index)),
  };
};

export const parseEncounterEvents = (rawEvents: unknown): EncounterEvent[] => {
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

const safeParseEncounterEvents = (
  rawEvents: unknown,
): { events: EncounterEvent[]; error: string | null } => {
  try {
    return {
      events: parseEncounterEvents(rawEvents),
      error: null,
    };
  } catch (error) {
    return {
      events: [],
      error: error instanceof Error ? error.message : '인카운터 데이터 파싱에 실패했습니다.',
    };
  }
};

export const hasRequiredFlags = (
  playerFlags: string[],
  requiredFlags: string[],
): boolean => requiredFlags.every((flag) => playerFlags.includes(flag));

export const getMissingFlags = (
  playerFlags: string[],
  requiredFlags: string[],
): string[] => requiredFlags.filter((flag) => !playerFlags.includes(flag));

export const canEnterEvent = (
  event: EncounterEvent,
  playerFlags: string[],
  currentFloor?: number,
): boolean => {
  const floorAllowed =
    currentFloor === undefined ||
    event.allowed_floors.length === 0 ||
    event.allowed_floors.includes(currentFloor);

  return floorAllowed && hasRequiredFlags(playerFlags, event.required_flags);
};

export const mergeFlags = (
  currentFlags: string[],
  grantedFlags: string[],
): string[] => uniqueStrings([...currentFlags, ...grantedFlags]);

const resolveStartEventId = (
  events: EncounterEvent[],
  preferredEventId: string | undefined,
  playerFlags: string[],
  currentFloor: number,
): string | null => {
  if (preferredEventId) {
    const preferredEvent = events.find((event) => event.id === preferredEventId);
    if (preferredEvent && canEnterEvent(preferredEvent, playerFlags, currentFloor)) {
      return preferredEvent.id;
    }
  }

  const firstEvent = events.find((event) => canEnterEvent(event, playerFlags, currentFloor));
  return firstEvent?.id ?? null;
};

const buildChoiceViewModels = (
  choices: EncounterChoice[],
  playerFlags: string[],
): ChoiceViewModel[] =>
  choices.map((choice) => {
    const missingFlags = getMissingFlags(playerFlags, choice.required_flags);

    return {
      ...choice,
      missingFlags,
      disabled: missingFlags.length > 0,
    };
  });

export function EncounterSimulator({
  rawEvents,
  initialEventId,
  initialFlags = [],
  initialFloor = 1,
  hideLockedChoices = false,
  className,
}: EncounterSimulatorProps) {
  const normalizedInitialFlags = uniqueStrings(initialFlags);
  const { events, error } = safeParseEncounterEvents(rawEvents);
  const eventMap = new Map(events.map((event) => [event.id, event]));

  const [playerFlags, setPlayerFlags] = useState<string[]>(normalizedInitialFlags);
  const [currentFloor, setCurrentFloor] = useState<number>(initialFloor);
  const [eventHistory, setEventHistory] = useState<EncounterHistoryEntry[]>([]);
  const [currentEventId, setCurrentEventId] = useState<string | null>(() =>
    resolveStartEventId(events, initialEventId, normalizedInitialFlags, initialFloor),
  );
  const [isEnded, setIsEnded] = useState(false);
  const [endMessage, setEndMessage] = useState(DEFAULT_END_MESSAGE);
  const [imageFailed, setImageFailed] = useState(false);

  const currentEvent = currentEventId ? eventMap.get(currentEventId) ?? null : null;
  const currentEventBlocked = currentEvent
    ? !canEnterEvent(currentEvent, playerFlags, currentFloor)
    : false;
  const currentEventMissingFlags = currentEvent
    ? getMissingFlags(playerFlags, currentEvent.required_flags)
    : [];
  const choiceViewModels = currentEvent
    ? buildChoiceViewModels(currentEvent.choices, playerFlags)
    : [];

  useEffect(() => {
    setImageFailed(false);
  }, [currentEvent?.source_image_primary]);

  const handleChoiceSelect = (choice: EncounterChoice) => {
    if (!currentEvent) {
      return;
    }

    const missingFlags = getMissingFlags(playerFlags, choice.required_flags);
    if (missingFlags.length > 0) {
      return;
    }

    const mergedFlags = mergeFlags(playerFlags, choice.granted_flags);
    const nextEventId = normalizeNextEvent(choice.next_event);

    setPlayerFlags(mergedFlags);
    setEventHistory((history) => [
      ...history,
      {
        eventId: currentEvent.id,
        eventTitle: currentEvent.title,
        choiceId: choice.id,
        choiceLabel: choice.label,
        grantedFlags: choice.granted_flags,
        nextEventId,
        playerFlagsAfter: mergedFlags,
        timestamp: Date.now(),
      },
    ]);

    if (nextEventId === EXIT_EVENT_ID) {
      setIsEnded(true);
      setEndMessage(DEFAULT_END_MESSAGE);
      return;
    }

    const nextEvent = eventMap.get(nextEventId);
    if (!nextEvent) {
      setIsEnded(true);
      setEndMessage(`다음 이벤트 "${nextEventId}"를 찾을 수 없어 종료되었습니다.`);
      return;
    }

    if (!canEnterEvent(nextEvent, mergedFlags, currentFloor)) {
      const missingNextFlags = getMissingFlags(mergedFlags, nextEvent.required_flags);
      const floorMismatch =
        nextEvent.allowed_floors.length > 0 &&
        !nextEvent.allowed_floors.includes(currentFloor);
      const reasons = [
        missingNextFlags.length > 0
          ? `플래그 부족: ${missingNextFlags.join(', ')}`
          : null,
        floorMismatch
          ? `허용 층: ${nextEvent.allowed_floors.join(', ')}`
          : null,
      ]
        .filter(Boolean)
        .join(' / ');

      setIsEnded(true);
      setEndMessage(
        `"${nextEvent.title}" 진입 조건을 만족하지 못했습니다.${reasons ? ` ${reasons}` : ''}`,
      );
      return;
    }

    setCurrentEventId(nextEventId);
    setIsEnded(false);
    setEndMessage(DEFAULT_END_MESSAGE);
  };

  const handleForceJump = (eventId: string) => {
    if (!eventMap.has(eventId)) {
      return;
    }

    setCurrentEventId(eventId);
    setIsEnded(false);
    setEndMessage(DEFAULT_END_MESSAGE);
  };

  const handleAddFlag = (flag: string) => {
    const trimmedFlag = flag.trim();
    if (!trimmedFlag) {
      return;
    }

    setPlayerFlags((flags) => mergeFlags(flags, [trimmedFlag]));
  };

  const handleRemoveFlag = (flag: string) => {
    setPlayerFlags((flags) => flags.filter((currentFlag) => currentFlag !== flag));
  };

  const handleReset = () => {
    const resetFlags = uniqueStrings(initialFlags);
    const resetEventId = resolveStartEventId(
      events,
      initialEventId,
      resetFlags,
      initialFloor,
    );

    setPlayerFlags(resetFlags);
    setCurrentFloor(initialFloor);
    setEventHistory([]);
    setCurrentEventId(resetEventId);
    setIsEnded(false);
    setEndMessage(DEFAULT_END_MESSAGE);
    setImageFailed(false);
  };

  const rootClassName = [
    'min-h-screen bg-[radial-gradient(circle_at_top,_rgba(17,94,89,0.25),_transparent_45%),linear-gradient(180deg,_#020617_0%,_#0f172a_45%,_#111827_100%)] text-slate-100',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClassName}>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <main className="overflow-hidden rounded-[28px] border border-white/10 bg-slate-950/70 shadow-2xl shadow-cyan-950/30 backdrop-blur">
          {error ? (
            <StatePanel
              title="데이터를 읽을 수 없습니다"
              description={error}
              actionLabel="초기화"
              onAction={handleReset}
            />
          ) : isEnded ? (
            <StatePanel
              title="인카운터 종료"
              description={endMessage}
              actionLabel="처음부터 다시"
              onAction={handleReset}
            />
          ) : !currentEvent ? (
            <StatePanel
              title="진입 가능한 이벤트가 없습니다"
              description="현재 층수 또는 플래그 조건을 만족하는 이벤트를 찾지 못했습니다. 디버거 패널에서 플래그를 조정하거나 특정 룸으로 강제 이동할 수 있습니다."
              actionLabel="초기화"
              onAction={handleReset}
            />
          ) : (
            <EncounterViewer
              event={currentEvent}
              currentFloor={currentFloor}
              imageFailed={imageFailed}
              onImageError={() => setImageFailed(true)}
              showBlockedBanner={currentEventBlocked}
              blockedReason={[
                currentEventMissingFlags.length > 0
                  ? `필요 플래그: ${currentEventMissingFlags.join(', ')}`
                  : null,
                currentEvent.allowed_floors.length > 0 &&
                !currentEvent.allowed_floors.includes(currentFloor)
                  ? `허용 층: ${currentEvent.allowed_floors.join(', ')}`
                  : null,
              ]
                .filter(Boolean)
                .join(' / ')}
              choices={
                <ChoiceList
                  choices={choiceViewModels}
                  hideLockedChoices={hideLockedChoices}
                  onSelect={handleChoiceSelect}
                />
              }
            />
          )}
        </main>

        <DebuggerPanel
          events={events}
          currentEventId={currentEventId}
          playerFlags={playerFlags}
          currentFloor={currentFloor}
          eventHistory={eventHistory}
          onAddFlag={handleAddFlag}
          onRemoveFlag={handleRemoveFlag}
          onForceJump={handleForceJump}
          onFloorChange={setCurrentFloor}
          onReset={handleReset}
        />
      </div>
    </div>
  );
}

interface EncounterViewerProps {
  event: EncounterEvent;
  currentFloor: number;
  imageFailed: boolean;
  onImageError: () => void;
  showBlockedBanner: boolean;
  blockedReason: string;
  choices: ReactNode;
}

function EncounterViewer({
  event,
  currentFloor,
  imageFailed,
  onImageError,
  showBlockedBanner,
  blockedReason,
  choices,
}: EncounterViewerProps) {
  return (
    <section className="flex min-h-[760px] flex-col">
      <div className="relative border-b border-white/10 bg-slate-900">
        {event.source_image_primary && !imageFailed ? (
          <img
            src={event.source_image_primary}
            alt={event.title}
            className="aspect-[16/7] w-full object-cover"
            onError={onImageError}
          />
        ) : (
          <div className="flex aspect-[16/7] w-full items-center justify-center bg-[linear-gradient(135deg,_rgba(15,23,42,0.95),_rgba(12,74,110,0.75),_rgba(17,94,89,0.9))] px-6 text-center">
            <div className="max-w-md space-y-3">
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
                Missing Artwork
              </p>
              <p className="text-xl font-semibold text-white">
                이미지를 불러오지 못했습니다
              </p>
              <p className="text-sm leading-6 text-slate-200/90">
                정적 서버 경로를 다시 확인하거나, 이미지가 없는 이벤트는 이 대체 UI로
                처리할 수 있습니다.
              </p>
            </div>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent px-6 pb-6 pt-20 md:px-8">
          <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.3em] text-cyan-200/80">
            <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1">
              Encounter
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
              Floor {currentFloor}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
              {event.id}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {event.title}
          </h1>
        </div>
      </div>

      <div className="flex-1 space-y-6 px-6 py-6 md:px-8">
        {showBlockedBanner ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-100">
            현재 이벤트의 진입 조건이 충족되지 않았습니다. {blockedReason}
          </div>
        ) : null}

        {event.required_flags.length > 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-6 text-slate-200">
            진입 필요 플래그: {event.required_flags.join(', ')}
          </div>
        ) : null}

        {event.allowed_floors.length > 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm leading-6 text-slate-200">
            허용 층수: {event.allowed_floors.join(', ')}
          </div>
        ) : null}

        <article className="rounded-[24px] border border-white/10 bg-slate-900/60 p-5 md:p-6">
          <p className="whitespace-pre-line text-[15px] leading-8 text-slate-200">
            {event.description}
          </p>
        </article>
      </div>

      {choices}
    </section>
  );
}

interface ChoiceListProps {
  choices: ChoiceViewModel[];
  hideLockedChoices: boolean;
  onSelect: (choice: EncounterChoice) => void;
}

function ChoiceList({ choices, hideLockedChoices, onSelect }: ChoiceListProps) {
  const visibleChoices = hideLockedChoices
    ? choices.filter((choice) => !choice.disabled)
    : choices;

  return (
    <section className="border-t border-white/10 bg-slate-900/60 px-6 py-6 md:px-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
            Choices
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">행동을 선택하세요</h2>
        </div>
        <p className="text-sm text-slate-400">
          잠긴 선택지 {choices.filter((choice) => choice.disabled).length}개
        </p>
      </div>

      <div className="mt-5 grid gap-3">
        {visibleChoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 px-4 py-5 text-sm leading-6 text-slate-300">
            현재 플래그로는 표시 가능한 선택지가 없습니다.
          </div>
        ) : (
          visibleChoices.map((choice) => (
            <button
              key={choice.id ?? choice.label}
              type="button"
              disabled={choice.disabled}
              onClick={() => onSelect(choice)}
              className={[
                'rounded-[22px] border px-5 py-4 text-left transition',
                choice.disabled
                  ? 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
                  : 'border-cyan-400/20 bg-cyan-400/5 text-white hover:border-cyan-300/50 hover:bg-cyan-400/10',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-base font-semibold">{choice.label}</p>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {choice.description}
                  </p>
                </div>
                <span
                  className={[
                    'shrink-0 rounded-full px-3 py-1 text-xs uppercase tracking-[0.24em]',
                    choice.disabled
                      ? 'border border-white/10 bg-white/5 text-slate-500'
                      : 'border border-cyan-400/30 bg-cyan-400/10 text-cyan-100',
                  ].join(' ')}
                >
                  {choice.disabled ? 'Locked' : 'Select'}
                </span>
              </div>

              {choice.granted_flags.length > 0 ? (
                <p className="mt-3 text-xs leading-5 text-cyan-200/90">
                  획득 플래그: {choice.granted_flags.join(', ')}
                </p>
              ) : null}

              {choice.missingFlags.length > 0 ? (
                <p className="mt-3 text-xs leading-5 text-amber-200/90">
                  필요 플래그: {choice.missingFlags.join(', ')}
                </p>
              ) : null}
            </button>
          ))
        )}
      </div>
    </section>
  );
}

interface DebuggerPanelProps {
  events: EncounterEvent[];
  currentEventId: string | null;
  playerFlags: string[];
  currentFloor: number;
  eventHistory: EncounterHistoryEntry[];
  onAddFlag: (flag: string) => void;
  onRemoveFlag: (flag: string) => void;
  onForceJump: (eventId: string) => void;
  onFloorChange: (floor: number) => void;
  onReset: () => void;
}

function DebuggerPanel({
  events,
  currentEventId,
  playerFlags,
  currentFloor,
  eventHistory,
  onAddFlag,
  onRemoveFlag,
  onForceJump,
  onFloorChange,
  onReset,
}: DebuggerPanelProps) {
  const [draftFlag, setDraftFlag] = useState('');
  const [selectedEventId, setSelectedEventId] = useState(currentEventId ?? '');

  useEffect(() => {
    setSelectedEventId(currentEventId ?? '');
  }, [currentEventId]);

  const handleSubmitFlag = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onAddFlag(draftFlag);
    setDraftFlag('');
  };

  return (
    <aside className="h-fit rounded-[28px] border border-white/10 bg-slate-950/75 shadow-xl shadow-black/20 backdrop-blur lg:sticky lg:top-4">
      <div className="border-b border-white/10 px-4 py-4">
        <p className="text-xs uppercase tracking-[0.32em] text-cyan-200/80">
          Debugger
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-400">
          현재 플래그와 이벤트 이동 상태를 즉시 확인할 수 있습니다.
        </p>
      </div>

      <div className="space-y-5 p-4">
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">
                Floor
              </span>
              <input
                type="number"
                min={1}
                max={5}
                value={currentFloor}
                onChange={(event) => onFloorChange(Number(event.target.value) || 1)}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none ring-0 placeholder:text-slate-500 focus:border-cyan-300/40"
              />
            </label>

            <label className="space-y-2">
              <span className="text-xs uppercase tracking-[0.24em] text-slate-400">
                Current
              </span>
              <input
                value={currentEventId ?? ''}
                readOnly
                className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-300 outline-none"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
          >
            상태 초기화
          </button>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
              Force Jump
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              진입 조건을 무시하고 특정 룸으로 이동합니다.
            </p>
          </div>

          <select
            value={selectedEventId}
            onChange={(event) => setSelectedEventId(event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300/40"
          >
            <option value="">이벤트를 선택하세요</option>
            {events.map((event) => (
              <option key={event.id} value={event.id}>
                {event.title} ({event.id})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => selectedEventId && onForceJump(selectedEventId)}
            className="w-full rounded-xl border border-cyan-400/20 bg-cyan-400/10 px-3 py-2 text-sm font-medium text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-400/15"
          >
            이동
          </button>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
              Player Flags
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              클릭하면 플래그가 제거됩니다.
            </p>
          </div>

          <form className="flex gap-2" onSubmit={handleSubmitFlag}>
            <input
              value={draftFlag}
              onChange={(event) => setDraftFlag(event.target.value)}
              placeholder="FLAG_SAMPLE"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/40"
            />
            <button
              type="submit"
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-white transition hover:bg-white/10"
            >
              추가
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {playerFlags.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-3 py-2 text-sm text-slate-400">
                현재 플래그가 없습니다.
              </p>
            ) : (
              playerFlags.map((flag) => (
                <button
                  key={flag}
                  type="button"
                  onClick={() => onRemoveFlag(flag)}
                  className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-100 transition hover:border-rose-300/40 hover:bg-rose-400/10 hover:text-rose-100"
                >
                  {flag}
                </button>
              ))
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
              Recent History
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              마지막 5개의 선택 기록입니다.
            </p>
          </div>

          <div className="space-y-2">
            {eventHistory.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-sm text-slate-400">
                아직 선택 기록이 없습니다.
              </p>
            ) : (
              [...eventHistory]
                .slice(-5)
                .reverse()
                .map((entry) => (
                  <div
                    key={`${entry.eventId}-${entry.timestamp}`}
                    className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3"
                  >
                    <p className="text-sm font-medium text-white">{entry.choiceLabel}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      {entry.eventTitle}
                      {' -> '}
                      {entry.nextEventId}
                    </p>
                    {entry.grantedFlags.length > 0 ? (
                      <p className="mt-2 text-xs leading-5 text-cyan-200/90">
                        획득 플래그: {entry.grantedFlags.join(', ')}
                      </p>
                    ) : null}
                  </div>
                ))
            )}
          </div>
        </section>
      </div>
    </aside>
  );
}

interface StatePanelProps {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}

function StatePanel({
  title,
  description,
  actionLabel,
  onAction,
}: StatePanelProps) {
  return (
    <section className="flex min-h-[760px] items-center justify-center px-6 py-10 md:px-10">
      <div className="max-w-xl rounded-[28px] border border-white/10 bg-slate-900/70 p-8 text-center shadow-xl shadow-black/20">
        <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">Encounter</p>
        <h1 className="mt-4 text-3xl font-semibold text-white">{title}</h1>
        <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-300">
          {description}
        </p>
        <button
          type="button"
          onClick={onAction}
          className="mt-8 rounded-2xl border border-cyan-400/20 bg-cyan-400/10 px-5 py-3 text-sm font-medium text-cyan-100 transition hover:border-cyan-300/40 hover:bg-cyan-400/15"
        >
          {actionLabel}
        </button>
      </div>
    </section>
  );
}

export const sampleEncounterEvents: EncounterEvent[] = [
  {
    id: 'is3_event_26_heart_of_caerula',
    title: '푸른 마음',
    description: '당신은 조용한 정원에 도달했습니다...',
    source_image_primary:
      'source/인카운터-분활/인카운터_26/Internet_20260312_082734_265.webp',
    required_flags: ['FLAG_ISLA_PHASE1'],
    allowed_floors: [3, 4, 5],
    choices: [
      {
        id: 'garden',
        label: '정원을 살펴본다',
        description: '열쇠를 획득합니다.',
        granted_flags: ['FLAG_ISLA_LOCKED'],
        required_flags: [],
        next_event: 'none',
      },
      {
        id: 'leave',
        label: '떠난다',
        description: '아무 일도 일어나지 않습니다.',
        granted_flags: [],
        required_flags: [],
        next_event: 'none',
      },
    ],
  },
  {
    id: 'is3_event_27_hymn',
    title: '찬가',
    description: '푸른 마음 이후에만 도달할 수 있는 후속 이벤트입니다.',
    source_image_primary:
      'source/인카운터-분활/인카운터_27/Internet_20260312_082734_270.webp',
    required_flags: ['FLAG_ISLA_PHASE1', 'FLAG_ISLA_LOCKED'],
    allowed_floors: [4, 5],
    choices: [
      {
        id: 'pray',
        label: '가까이 다가간다',
        description: '비밀을 마주하고 인카운터를 마칩니다.',
        granted_flags: ['FLAG_ISLA_ENDING'],
        required_flags: [],
        next_event: 'none',
      },
    ],
  },
];

export function EncounterSimulatorDemo() {
  return (
    <EncounterSimulator
      rawEvents={sampleEncounterEvents}
      initialEventId="is3_event_26_heart_of_caerula"
      initialFlags={['FLAG_ISLA_PHASE1']}
      initialFloor={4}
    />
  );
}
