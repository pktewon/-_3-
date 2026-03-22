import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { encounterCatalog } from '../data/encounters';
import {
  buildChoiceStates,
  type EncounterChoiceState,
  type EncounterEvent,
  pickRandomEncounter,
} from '../lib/encounters';

type RunStatus = 'idle' | 'playing' | 'cleared' | 'defeated';

export interface RunHistoryEntry {
  floor: number;
  encounterId: string;
  encounterTitle: string;
  choiceId: string;
  choiceLabel: string;
  diceRoll: number;
  nextEventId: string;
  lightAfter: number;
  hpAfter: number;
  grantedFlags: string[];
  usedMizuki: boolean;
}

interface RunSnapshot {
  status: RunStatus;
  currentFloor: number;
  playerLight: number;
  playerHP: number;
  playerMaxHP: number;
  playerFlags: string[];
  currentEncounterId: string | null;
  visitedEncounterIds: string[];
  eventHistory: RunHistoryEntry[];
  lastDiceRoll: number | null;
  endingMessage: string;
  nextRollOverride: number | null;
  mizukiVisible: boolean;
  mizukiDialogue: string;
}

export interface RunStateValue {
  encounters: EncounterEvent[];
  status: RunStatus;
  currentFloor: number;
  playerLight: number;
  playerHP: number;
  playerMaxHP: number;
  playerFlags: string[];
  currentEncounter: EncounterEvent | null;
  currentChoiceStates: EncounterChoiceState[];
  eventHistory: RunHistoryEntry[];
  lastDiceRoll: number | null;
  endingMessage: string;
  isInRejection: boolean;
  canUseMizuki: boolean;
  isMizukiArmed: boolean;
  mizukiVisible: boolean;
  mizukiDialogue: string;
  startRun: () => void;
  selectChoice: (choiceId: string) => void;
  armMizukiIntervention: () => void;
  dismissMizuki: () => void;
  rollDice: () => number;
}

const INITIAL_LIGHT = 100;
const INITIAL_HP = 12;
const MIZUKI_LIGHT_COST = 15;
const MIZUKI_HP_COST = 2;
const HIDDEN_ROUTE_FLAGS = [
  'FLAG_ISLA_LOCKED',
  'FLAG_ISLA_ENDING',
  'HAS_RELIC_HEART_OF_CAERULA',
];

const defaultMizukiLine = '내가 도와줄게, 관찰자.';

const RunStateContext = createContext<RunStateValue | null>(null);

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

const uniqueStrings = (values: string[]): string[] => Array.from(new Set(values));

const rollDiceValue = (): number => Math.floor(Math.random() * 6) + 1;

const getDiceAdjustment = (
  diceRoll: number,
): { lightDelta: number; hpDelta: number } => {
  if (diceRoll === 6) {
    return { lightDelta: 10, hpDelta: 0 };
  }

  if (diceRoll === 5) {
    return { lightDelta: 5, hpDelta: 0 };
  }

  if (diceRoll === 1) {
    return { lightDelta: -10, hpDelta: -1 };
  }

  if (diceRoll === 2) {
    return { lightDelta: -5, hpDelta: 0 };
  }

  return { lightDelta: 0, hpDelta: 0 };
};

const hasHiddenRouteFlag = (playerFlags: string[]): boolean =>
  HIDDEN_ROUTE_FLAGS.some((flag) => playerFlags.includes(flag));

const getNextFloor = (currentFloor: number, playerFlags: string[]): number | null => {
  if (currentFloor < 5) {
    return currentFloor + 1;
  }

  if (currentFloor === 5) {
    return hasHiddenRouteFlag(playerFlags) ? 6 : null;
  }

  return null;
};

const buildInitialRun = (): RunSnapshot => {
  const firstEncounter = pickRandomEncounter(encounterCatalog, 1, [], []);

  return {
    status: firstEncounter ? 'playing' : 'cleared',
    currentFloor: 1,
    playerLight: INITIAL_LIGHT,
    playerHP: INITIAL_HP,
    playerMaxHP: INITIAL_HP,
    playerFlags: [],
    currentEncounterId: firstEncounter?.id ?? null,
    visitedEncounterIds: firstEncounter ? [firstEncounter.id] : [],
    eventHistory: [],
    lastDiceRoll: null,
    endingMessage: firstEncounter
      ? ''
      : '1층에서 시작 가능한 인카운터를 찾지 못했습니다.',
    nextRollOverride: null,
    mizukiVisible: false,
    mizukiDialogue: defaultMizukiLine,
  };
};

const buildMizukiPrompt = (
  isInRejection: boolean,
  hasRiskyChoices: boolean,
  isArmed: boolean,
): string => {
  if (isArmed) {
    return '내가 도와줄게, 관찰자. 이번 주사위는 이미 내 손안에 있어.';
  }

  if (isInRejection) {
    return '빛이 약해질수록 바다는 거칠어져. 원한다면 내가 흐름을 붙잡아 둘게.';
  }

  if (hasRiskyChoices) {
    return '이번 선택은 꽤 날카로워 보여. 필요하면 내가 파도를 눌러 줄 수 있어.';
  }

  return defaultMizukiLine;
};

export function RunStateProvider({ children }: { children: ReactNode }) {
  const [run, setRun] = useState<RunSnapshot>({
    status: 'idle',
    currentFloor: 1,
    playerLight: INITIAL_LIGHT,
    playerHP: INITIAL_HP,
    playerMaxHP: INITIAL_HP,
    playerFlags: [],
    currentEncounterId: null,
    visitedEncounterIds: [],
    eventHistory: [],
    lastDiceRoll: null,
    endingMessage: '',
    nextRollOverride: null,
    mizukiVisible: false,
    mizukiDialogue: defaultMizukiLine,
  });

  const eventMap = useMemo(
    () => new Map(encounterCatalog.map((encounter) => [encounter.id, encounter])),
    [],
  );
  const currentEncounter = run.currentEncounterId
    ? eventMap.get(run.currentEncounterId) ?? null
    : null;
  const isInRejection = run.playerLight < 50;
  const currentChoiceStates = useMemo(
    () =>
      buildChoiceStates(
        currentEncounter?.choices ?? [],
        run.playerFlags,
        isInRejection,
      ),
    [currentEncounter, isInRejection, run.playerFlags],
  );
  const hasRiskyChoices = currentChoiceStates.some(
    ({ choice, isLocked }) => !isLocked && choice.effect.score < 0,
  );
  const canUseMizuki =
    run.status === 'playing' &&
    currentEncounter !== null &&
    (run.playerLight >= MIZUKI_LIGHT_COST || run.playerHP > MIZUKI_HP_COST) &&
    (isInRejection || hasRiskyChoices);
  const mizukiDialogue = run.mizukiVisible
    ? run.mizukiDialogue
    : buildMizukiPrompt(isInRejection, hasRiskyChoices, run.nextRollOverride === 6);

  const startRun = useCallback(() => {
    setRun(buildInitialRun());
  }, []);

  const dismissMizuki = useCallback(() => {
    setRun((previous) => ({
      ...previous,
      mizukiVisible: false,
    }));
  }, []);

  const armMizukiIntervention = useCallback(() => {
    setRun((previous) => {
      const encounter = previous.currentEncounterId
        ? eventMap.get(previous.currentEncounterId) ?? null
        : null;
      const choiceStates = buildChoiceStates(
        encounter?.choices ?? [],
        previous.playerFlags,
        previous.playerLight < 50,
      );
      const hasDanger = choiceStates.some(
        ({ choice, isLocked }) => !isLocked && choice.effect.score < 0,
      );
      const canAfford =
        previous.playerLight >= MIZUKI_LIGHT_COST || previous.playerHP > MIZUKI_HP_COST;

      if (
        previous.status !== 'playing' ||
        !encounter ||
        !canAfford ||
        !(previous.playerLight < 50 || hasDanger)
      ) {
        return previous;
      }

      const spendLight = previous.playerLight >= MIZUKI_LIGHT_COST;

      return {
        ...previous,
        playerLight: spendLight
          ? clamp(previous.playerLight - MIZUKI_LIGHT_COST, 0, 100)
          : previous.playerLight,
        playerHP: spendLight
          ? previous.playerHP
          : clamp(previous.playerHP - MIZUKI_HP_COST, 1, previous.playerMaxHP),
        nextRollOverride: 6,
        mizukiVisible: true,
        mizukiDialogue: '내가 도와줄게, 관찰자. 이번엔 가장 좋은 눈을 끌어올릴게.',
      };
    });
  }, [eventMap]);

  const selectChoice = useCallback(
    (choiceId: string) => {
      setRun((previous) => {
        if (previous.status !== 'playing' || !previous.currentEncounterId) {
          return previous;
        }

        const encounter = eventMap.get(previous.currentEncounterId) ?? null;
        if (!encounter) {
          return {
            ...previous,
            status: 'cleared',
            endingMessage: '현재 인카운터를 찾을 수 없어 런을 종료했습니다.',
            currentEncounterId: null,
          };
        }

        const choiceStates = buildChoiceStates(
          encounter.choices,
          previous.playerFlags,
          previous.playerLight < 50,
        );
        const selectedChoiceState =
          choiceStates.find(({ choice }) => choice.id === choiceId) ?? null;

        if (
          !selectedChoiceState ||
          selectedChoiceState.isLocked ||
          selectedChoiceState.isDisabledByRejection
        ) {
          return previous;
        }

        const { choice } = selectedChoiceState;
        const diceRoll = previous.nextRollOverride ?? rollDiceValue();
        const diceAdjustment = getDiceAdjustment(diceRoll);
        const usedMizuki = previous.nextRollOverride === 6;
        const rejectionPenalty = previous.playerLight < 50 ? 1 : 0;
        const nextFlags = uniqueStrings([
          ...previous.playerFlags,
          ...choice.grantedFlags,
        ]);
        const nextMaxHP = Math.max(1, previous.playerMaxHP + choice.effect.maxHpDelta);
        const nextLight = clamp(
          previous.playerLight + choice.effect.lightDelta + diceAdjustment.lightDelta,
          0,
          100,
        );
        const nextHP = clamp(
          previous.playerHP +
            choice.effect.hpDelta +
            diceAdjustment.hpDelta -
            rejectionPenalty,
          0,
          nextMaxHP,
        );

        const historyEntry: RunHistoryEntry = {
          floor: previous.currentFloor,
          encounterId: encounter.id,
          encounterTitle: encounter.title,
          choiceId: choice.id,
          choiceLabel: choice.label,
          diceRoll,
          nextEventId: choice.nextEvent,
          lightAfter: nextLight,
          hpAfter: nextHP,
          grantedFlags: choice.grantedFlags,
          usedMizuki,
        };

        const sharedState: RunSnapshot = {
          ...previous,
          playerLight: nextLight,
          playerHP: nextHP,
          playerMaxHP: nextMaxHP,
          playerFlags: nextFlags,
          eventHistory: [...previous.eventHistory, historyEntry],
          lastDiceRoll: diceRoll,
          nextRollOverride: null,
          mizukiVisible: false,
          mizukiDialogue: choice.effect.score < 0
            ? '아슬아슬했네. 다음엔 내가 더 빨리 손을 뻗을게.'
            : defaultMizukiLine,
        };

        if (nextHP <= 0) {
          return {
            ...sharedState,
            status: 'defeated',
            currentEncounterId: null,
            endingMessage: '체력이 바닥났습니다. 거부반응이 런을 집어삼켰습니다.',
          };
        }

        if (choice.nextEvent !== 'none') {
          const chainedEncounter = eventMap.get(choice.nextEvent) ?? null;

          if (!chainedEncounter) {
            return {
              ...sharedState,
              status: 'cleared',
              currentEncounterId: null,
              endingMessage: `다음 이벤트 "${choice.nextEvent}"를 찾지 못해 런을 종료했습니다.`,
            };
          }

          return {
            ...sharedState,
            currentEncounterId: chainedEncounter.id,
          };
        }

        const nextFloor = getNextFloor(previous.currentFloor, nextFlags);

        if (nextFloor === null) {
          return {
            ...sharedState,
            status: 'cleared',
            currentEncounterId: null,
            endingMessage:
              previous.currentFloor === 6
                ? '6층의 파도 끝까지 도달했습니다. 숨겨진 루트를 포함한 런을 클리어했습니다.'
                : '5층을 돌파했습니다. 숨겨진 분기 조건이 없어 여기서 런이 종료됩니다.',
          };
        }

        const nextEncounter = pickRandomEncounter(
          encounterCatalog,
          nextFloor,
          nextFlags,
          previous.visitedEncounterIds,
        );

        if (!nextEncounter) {
          return {
            ...sharedState,
            status: 'cleared',
            currentFloor: nextFloor,
            currentEncounterId: null,
            endingMessage: `${nextFloor}층에서 등장 가능한 인카운터를 찾지 못했습니다.`,
          };
        }

        return {
          ...sharedState,
          currentFloor: nextFloor,
          currentEncounterId: nextEncounter.id,
          visitedEncounterIds: [...previous.visitedEncounterIds, nextEncounter.id],
        };
      });
    },
    [eventMap],
  );

  const value = useMemo<RunStateValue>(
    () => ({
      encounters: encounterCatalog,
      status: run.status,
      currentFloor: run.currentFloor,
      playerLight: run.playerLight,
      playerHP: run.playerHP,
      playerMaxHP: run.playerMaxHP,
      playerFlags: run.playerFlags,
      currentEncounter,
      currentChoiceStates,
      eventHistory: run.eventHistory,
      lastDiceRoll: run.lastDiceRoll,
      endingMessage: run.endingMessage,
      isInRejection,
      canUseMizuki,
      isMizukiArmed: run.nextRollOverride === 6,
      mizukiVisible: run.mizukiVisible,
      mizukiDialogue,
      startRun,
      selectChoice,
      armMizukiIntervention,
      dismissMizuki,
      rollDice: rollDiceValue,
    }),
    [
      armMizukiIntervention,
      canUseMizuki,
      currentChoiceStates,
      currentEncounter,
      dismissMizuki,
      isInRejection,
      mizukiDialogue,
      run.currentFloor,
      run.endingMessage,
      run.eventHistory,
      run.lastDiceRoll,
      run.mizukiVisible,
      run.nextRollOverride,
      run.playerFlags,
      run.playerHP,
      run.playerLight,
      run.playerMaxHP,
      run.status,
      selectChoice,
      startRun,
    ],
  );

  return (
    <RunStateContext.Provider value={value}>
      {children}
    </RunStateContext.Provider>
  );
}

export const useRunState = (): RunStateValue => {
  const context = useContext(RunStateContext);

  if (!context) {
    throw new Error('useRunState must be used within RunStateProvider.');
  }

  return context;
};
