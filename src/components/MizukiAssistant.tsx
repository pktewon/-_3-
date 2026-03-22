import { useEffect, useMemo, useState } from 'react';

const MIZUKI_PLACEHOLDER_IMAGE = '/images/mizuki-placeholder.webp';

interface MizukiAssistantProps {
  canIntervene: boolean;
  isArmed: boolean;
  visible: boolean;
  dialogue: string;
  onIntervene: () => void;
  onDismiss: () => void;
}

export function MizukiAssistant({
  canIntervene,
  isArmed,
  visible,
  dialogue,
  onIntervene,
  onDismiss,
}: MizukiAssistantProps) {
  const [typedLength, setTypedLength] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    if (!visible) {
      setTypedLength(0);
      return;
    }

    setTypedLength(0);
    const timer = window.setInterval(() => {
      setTypedLength((current) => {
        if (current >= dialogue.length) {
          window.clearInterval(timer);
          return current;
        }

        return current + 1;
      });
    }, 32);

    return () => window.clearInterval(timer);
  }, [dialogue, visible]);

  const typedDialogue = useMemo(
    () => dialogue.slice(0, typedLength),
    [dialogue, typedLength],
  );

  return (
    <aside className="fixed bottom-4 right-4 z-40 w-[min(92vw,380px)]">
      <div className="overflow-hidden rounded-[28px] border border-cyan-400/20 bg-slate-950/90 shadow-2xl shadow-cyan-950/30 backdrop-blur">
        <div className="relative bg-[linear-gradient(145deg,_rgba(8,47,73,0.95),_rgba(15,23,42,0.92),_rgba(12,74,110,0.9))] px-4 pb-4 pt-5">
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {isArmed ? (
              <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1 text-[11px] uppercase tracking-[0.24em] text-emerald-100">
                Dice Locked
              </span>
            ) : null}
            {visible ? (
              <button
                type="button"
                onClick={onDismiss}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10"
              >
                닫기
              </button>
            ) : null}
          </div>

          <div className="flex gap-4">
            <div className="relative h-40 w-28 shrink-0 overflow-hidden rounded-[22px] border border-white/10 bg-slate-900/60">
              {!imageFailed ? (
                <img
                  src={MIZUKI_PLACEHOLDER_IMAGE}
                  alt="Mizuki assistant placeholder"
                  className="h-full w-full object-cover"
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-[radial-gradient(circle_at_top,_rgba(103,232,249,0.28),_transparent_55%),linear-gradient(180deg,_rgba(12,74,110,0.85),_rgba(15,23,42,0.98))] px-3 text-center">
                  <p className="text-xs uppercase tracking-[0.24em] text-cyan-100/80">
                    Mizuki
                  </p>
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-[0.35em] text-cyan-200/80">
                Mizuki Assistant
              </p>
              <h2 className="mt-3 text-2xl font-semibold text-white">미즈키 개입</h2>
              <div className="mt-3 min-h-[86px] rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3">
                <p className="text-sm leading-7 text-slate-200">
                  {visible ? typedDialogue : '필요하면 내가 파도를 눌러 줄게.'}
                  {visible && typedLength < dialogue.length ? (
                    <span className="ml-0.5 inline-block h-4 w-2 animate-pulse rounded-full bg-cyan-200/70 align-middle" />
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3 px-4 py-4">
          <p className="text-sm leading-6 text-slate-400">
            등불 15를 소모하거나, 등불이 부족하면 HP 2를 소모해 다음 주사위를 강제로 6으로 만듭니다.
          </p>

          <button
            type="button"
            onClick={onIntervene}
            disabled={!canIntervene || isArmed}
            className={[
              'w-full rounded-2xl border px-4 py-3 text-sm font-medium transition',
              !canIntervene || isArmed
                ? 'cursor-not-allowed border-white/10 bg-white/5 text-slate-500'
                : 'border-cyan-300/30 bg-cyan-400/10 text-cyan-100 hover:border-cyan-200/50 hover:bg-cyan-400/15',
            ].join(' ')}
          >
            {isArmed ? '보정 완료' : '미즈키에게 개입 요청'}
          </button>
        </div>
      </div>
    </aside>
  );
}
