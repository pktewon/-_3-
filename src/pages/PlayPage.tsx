import { useEffect } from 'react';

import { EncounterStage } from '../components/EncounterStage';
import { MizukiAssistant } from '../components/MizukiAssistant';
import { useRunState } from '../state/run-state';

export function PlayPage() {
  const {
    status,
    currentFloor,
    playerLight,
    playerHP,
    playerMaxHP,
    playerFlags,
    currentEncounter,
    currentChoiceStates,
    eventHistory,
    lastDiceRoll,
    endingMessage,
    isInRejection,
    canUseMizuki,
    isMizukiArmed,
    mizukiVisible,
    mizukiDialogue,
    startRun,
    selectChoice,
    armMizukiIntervention,
    dismissMizuki,
  } = useRunState();

  useEffect(() => {
    if (status === 'idle') {
      startRun();
    }
  }, [startRun, status]);

  const completionTitle =
    status === 'defeated' ? '런 실패' : status === 'cleared' ? '런 클리어' : '';

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-xl shadow-black/20 backdrop-blur lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="grid gap-4 sm:grid-cols-4">
          <HudCard label="Floor" value={`${currentFloor}F`} accent="text-cyan-100" />
          <HudCard
            label="Light"
            value={`${playerLight}`}
            accent={isInRejection ? 'text-amber-200' : 'text-cyan-100'}
          />
          <HudCard label="HP" value={`${playerHP} / ${playerMaxHP}`} accent="text-rose-100" />
          <HudCard
            label="Dice"
            value={lastDiceRoll ? `${lastDiceRoll}` : '-'}
            accent="text-emerald-100"
          />
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-[22px] border border-white/10 bg-white/5 p-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-200/80">
              Run Status
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              {status === 'playing'
                ? isInRejection
                  ? '등불이 50 미만으로 떨어져 거부반응이 발생 중입니다.'
                  : '현재 런이 진행 중입니다.'
                : endingMessage || '새 런을 시작할 준비가 되었습니다.'}
            </p>
          </div>

          <button
            type="button"
            onClick={startRun}
            className="rounded-2xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-3 text-sm font-medium text-cyan-100 transition hover:border-cyan-200/40 hover:bg-cyan-400/15"
          >
            새 런 시작
          </button>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {status !== 'playing' || !currentEncounter ? (
            <section className="rounded-[28px] border border-white/10 bg-slate-950/70 px-8 py-10 text-center shadow-xl shadow-black/20">
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
                {completionTitle || 'Ready'}
              </p>
              <h1 className="mt-4 text-3xl font-semibold text-white">
                {completionTitle || '인카운터 준비 중'}
              </h1>
              <p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-300">
                {endingMessage || '런 데이터를 초기화하고 있습니다.'}
              </p>
            </section>
          ) : (
            <EncounterStage
              event={currentEncounter}
              eyebrow="Play Mode"
              badges={[
                `Floor ${currentFloor}`,
                isInRejection ? 'Rejection' : 'Stable',
                isMizukiArmed ? 'Mizuki Ready' : 'Free Roll',
              ]}
              children={
                <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_240px]">
                  <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                    <p className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
                      Current Flags
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {playerFlags.length === 0 ? (
                        <p className="text-sm text-slate-400">아직 획득한 플래그가 없습니다.</p>
                      ) : (
                        playerFlags.map((flag) => (
                          <span
                            key={flag}
                            className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-100"
                          >
                            {flag}
                          </span>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
                    <p className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
                      Penalty
                    </p>
                    <p className="mt-3 text-sm leading-6 text-slate-300">
                      {isInRejection
                        ? '가장 긍정적인 선택지는 비활성화되고, 다른 선택을 고를 때마다 HP가 1 감소합니다.'
                        : '등불이 50 미만이 되면 거부반응 패널티가 시작됩니다.'}
                    </p>
                  </div>
                </div>
              }
              footer={
                <div className="space-y-3">
                  <p className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
                    Choices
                  </p>
                  <div className="grid gap-3">
                    {currentChoiceStates.map(
                      ({
                        choice,
                        missingFlags,
                        isLocked,
                        isBestChoice,
                        isDisabledByRejection,
                      }) => (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={isLocked || isDisabledByRejection}
                          onClick={() => selectChoice(choice.id)}
                          className={[
                            'rounded-[22px] border px-5 py-4 text-left transition',
                            isLocked || isDisabledByRejection
                              ? 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
                              : 'border-cyan-300/20 bg-cyan-400/5 text-white hover:border-cyan-200/40 hover:bg-cyan-400/10',
                          ].join(' ')}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="text-base font-semibold">{choice.label}</p>
                              <p className="mt-2 text-sm leading-6 text-slate-300">
                                {choice.description}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-col gap-2">
                              {isBestChoice ? (
                                <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-emerald-100">
                                  Best
                                </span>
                              ) : null}
                              {isDisabledByRejection ? (
                                <span className="rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-amber-100">
                                  Rejected
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            {choice.grantedFlags.map((flag) => (
                              <span
                                key={`${choice.id}-grant-${flag}`}
                                className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-100"
                              >
                                획득 {flag}
                              </span>
                            ))}
                            {missingFlags.map((flag) => (
                              <span
                                key={`${choice.id}-need-${flag}`}
                                className="rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-100"
                              >
                                필요 {flag}
                              </span>
                            ))}
                          </div>
                        </button>
                      ),
                    )}
                  </div>
                </div>
              }
            />
          )}
        </div>

        <aside className="space-y-6">
          <section className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-xl shadow-black/20">
            <p className="text-xs uppercase tracking-[0.32em] text-cyan-200/80">
              Run Log
            </p>
            <div className="mt-4 space-y-3">
              {eventHistory.length === 0 ? (
                <p className="text-sm text-slate-400">아직 선택 기록이 없습니다.</p>
              ) : (
                [...eventHistory]
                  .slice(-6)
                  .reverse()
                  .map((entry) => (
                    <div
                      key={`${entry.encounterId}-${entry.choiceId}-${entry.diceRoll}-${entry.lightAfter}`}
                      className="rounded-[22px] border border-white/10 bg-white/5 p-4"
                    >
                      <p className="text-sm font-semibold text-white">{entry.choiceLabel}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-400">
                        {entry.encounterTitle}
                        {' -> '}
                        {entry.nextEventId}
                      </p>
                      <p className="mt-2 text-xs text-slate-300">
                        Dice {entry.diceRoll} / Light {entry.lightAfter} / HP {entry.hpAfter}
                      </p>
                    </div>
                  ))
              )}
            </div>
          </section>

          <section className="rounded-[28px] border border-white/10 bg-slate-950/70 p-5 shadow-xl shadow-black/20">
            <p className="text-xs uppercase tracking-[0.32em] text-cyan-200/80">
              Hidden Route
            </p>
            <p className="mt-3 text-sm leading-6 text-slate-300">
              5층 종료 시 `FLAG_ISLA_LOCKED`, `FLAG_ISLA_ENDING`, `HAS_RELIC_HEART_OF_CAERULA`
              중 하나가 있으면 6층으로 진입합니다.
            </p>
          </section>
        </aside>
      </div>

      <MizukiAssistant
        canIntervene={canUseMizuki}
        isArmed={isMizukiArmed}
        visible={mizukiVisible}
        dialogue={mizukiDialogue}
        onIntervene={armMizukiIntervention}
        onDismiss={dismissMizuki}
      />
    </div>
  );
}

function HudCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/5 px-4 py-4">
      <p className="text-xs uppercase tracking-[0.28em] text-slate-400">{label}</p>
      <p className={`mt-3 text-2xl font-semibold ${accent}`}>{value}</p>
    </div>
  );
}
