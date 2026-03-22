import type { ReactNode } from 'react';

import type { EncounterEvent } from '../lib/encounters';

interface EncounterStageProps {
  event: EncounterEvent;
  eyebrow?: string;
  badges?: string[];
  children?: ReactNode;
  footer?: ReactNode;
}

export function EncounterStage({
  event,
  eyebrow = 'Encounter',
  badges = [],
  children,
  footer,
}: EncounterStageProps) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-white/10 bg-slate-950/70 shadow-2xl shadow-cyan-950/20 backdrop-blur">
      <div className="relative border-b border-white/10 bg-slate-900">
        {event.sourceImagePrimary ? (
          <img
            src={event.sourceImagePrimary}
            alt={event.title}
            className="aspect-[16/7] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[16/7] items-center justify-center bg-[linear-gradient(135deg,_rgba(15,23,42,0.95),_rgba(14,116,144,0.65),_rgba(8,47,73,0.95))]">
            <div className="text-center">
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
                Artwork Missing
              </p>
              <p className="mt-3 text-xl font-semibold text-white">
                이미지가 없는 인카운터입니다
              </p>
            </div>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-transparent px-6 pb-6 pt-16 md:px-8">
          <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">{eyebrow}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {badges.map((badge) => (
              <span
                key={badge}
                className="rounded-full border border-white/10 bg-white/10 px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-slate-100"
              >
                {badge}
              </span>
            ))}
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white md:text-4xl">
            {event.title}
          </h1>
        </div>
      </div>

      <div className="space-y-6 px-6 py-6 md:px-8">
        {event.requiredFlags.length > 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
            진입 필요 플래그: {event.requiredFlags.join(', ')}
          </div>
        ) : null}

        {event.allowedFloors.length > 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
            허용 층수: {event.allowedFloors.join(', ')}
          </div>
        ) : null}

        <article className="rounded-[24px] border border-white/10 bg-slate-900/60 p-5 md:p-6">
          <p className="whitespace-pre-line text-[15px] leading-8 text-slate-200">
            {event.description}
          </p>
        </article>

        {children}
      </div>

      {footer ? (
        <div className="border-t border-white/10 bg-slate-900/60 px-6 py-6 md:px-8">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
