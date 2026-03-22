import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { EncounterStage } from '../components/EncounterStage';
import { useRunState } from '../state/run-state';

export function GalleryPage() {
  const { encounters } = useRunState();
  const [searchParams, setSearchParams] = useSearchParams();

  const orderedEncounters = useMemo(
    () =>
      [...encounters].sort((left, right) => {
        const leftFloor = left.allowedFloors[0] ?? 999;
        const rightFloor = right.allowedFloors[0] ?? 999;

        return leftFloor - rightFloor || left.title.localeCompare(right.title, 'ko');
      }),
    [encounters],
  );

  const selectedEncounterId =
    searchParams.get('event') ?? orderedEncounters[0]?.id ?? null;
  const selectedEncounter =
    orderedEncounters.find((encounter) => encounter.id === selectedEncounterId) ??
    orderedEncounters[0] ??
    null;

  if (!selectedEncounter) {
    return (
      <section className="rounded-[28px] border border-white/10 bg-slate-950/70 p-8 text-slate-200">
        인카운터 데이터가 비어 있습니다.
      </section>
    );
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="rounded-[28px] border border-white/10 bg-slate-950/70 shadow-xl shadow-black/20 backdrop-blur">
        <div className="border-b border-white/10 px-5 py-5">
          <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">Gallery</p>
          <h1 className="mt-3 text-2xl font-semibold text-white">인카운터 도감</h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            전체 인카운터를 확인하고, 텍스트와 이미지, 선택지 구성을 살펴볼 수 있습니다.
          </p>
        </div>

        <div className="max-h-[78vh] space-y-2 overflow-y-auto p-3">
          {orderedEncounters.map((encounter) => {
            const isActive = encounter.id === selectedEncounter.id;

            return (
              <button
                key={encounter.id}
                type="button"
                onClick={() => setSearchParams({ event: encounter.id })}
                className={[
                  'w-full rounded-[22px] border px-4 py-4 text-left transition',
                  isActive
                    ? 'border-cyan-300/30 bg-cyan-400/10'
                    : 'border-white/10 bg-white/5 hover:bg-white/10',
                ].join(' ')}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">{encounter.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{encounter.id}</p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-slate-300">
                    {encounter.allowedFloors.join(', ') || 'All'}
                  </span>
                </div>

                <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-300">
                  {encounter.description}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/10 bg-white/5 px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-[0.32em] text-cyan-200/80">
              Selected Encounter
            </p>
            <p className="mt-2 text-sm text-slate-300">{selectedEncounter.id}</p>
          </div>

          <Link
            to="/play"
            className="rounded-2xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-3 text-sm font-medium text-cyan-100 transition hover:border-cyan-200/40 hover:bg-cyan-400/15"
          >
            이 데이터로 플레이 보기
          </Link>
        </div>

        <EncounterStage
          event={selectedEncounter}
          eyebrow="Gallery Detail"
          badges={[
            ...selectedEncounter.allowedFloors.map((floor) => `Floor ${floor}`),
            `${selectedEncounter.choices.length} Choices`,
          ]}
          footer={
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-[0.28em] text-cyan-200/80">
                Choices
              </p>
              <div className="grid gap-3">
                {selectedEncounter.choices.map((choice) => (
                  <article
                    key={choice.id}
                    className="rounded-[22px] border border-white/10 bg-white/5 px-5 py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-white">{choice.label}</p>
                        <p className="mt-2 text-sm leading-6 text-slate-300">
                          {choice.description}
                        </p>
                      </div>
                      <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-slate-300">
                        {choice.nextEvent === 'none' ? 'Exit' : choice.nextEvent}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {choice.requiredFlags.map((flag) => (
                        <span
                          key={`${choice.id}-${flag}`}
                          className="rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-1 text-xs text-amber-100"
                        >
                          필요 {flag}
                        </span>
                      ))}
                      {choice.grantedFlags.map((flag) => (
                        <span
                          key={`${choice.id}-grant-${flag}`}
                          className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1 text-xs text-cyan-100"
                        >
                          획득 {flag}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          }
        />
      </div>
    </div>
  );
}
