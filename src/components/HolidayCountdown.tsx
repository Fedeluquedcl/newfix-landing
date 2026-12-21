import { useEffect, useState } from 'react';

// ── Fechas (hora de Argentina, UTC-3 todo el año). Cambiar el año acá para la próxima temporada ──
const NAVIDAD = Date.parse('2026-12-25T00:00:00-03:00'); // empieza la cuenta de "Feliz Navidad"
const FIN_NAVIDAD = Date.parse('2026-12-26T00:00:00-03:00'); // desde acá cuenta hacia Año Nuevo
const ANIO_NUEVO = Date.parse('2027-01-01T00:00:00-03:00'); // empieza "Feliz Año Nuevo"
const FIN_ANIO_NUEVO = Date.parse('2027-01-02T00:00:00-03:00'); // desde acá no se muestra nada
const ANIO_TEXTO = '2027';

const DORADO = '#e8c66a';

type Stage =
  | { kind: 'countdown'; key: 'navidad' | 'anio'; title: string; target: number }
  | { kind: 'greeting'; key: 'feliz-navidad' | 'feliz-anio'; title: string }
  | { kind: 'hidden'; key: 'hidden' };

const getStage = (now: number): Stage => {
  if (now < NAVIDAD) return { kind: 'countdown', key: 'navidad', title: 'Faltan para Navidad 🎄', target: NAVIDAD };
  if (now < FIN_NAVIDAD) return { kind: 'greeting', key: 'feliz-navidad', title: '¡Feliz Navidad! 🎄' };
  if (now < ANIO_NUEVO) return { kind: 'countdown', key: 'anio', title: 'Faltan para Año Nuevo 🥂', target: ANIO_NUEVO };
  if (now < FIN_ANIO_NUEVO) return { kind: 'greeting', key: 'feliz-anio', title: `¡Feliz Año Nuevo ${ANIO_TEXTO}! 🥂` };
  return { kind: 'hidden', key: 'hidden' };
};

// Solo en desarrollo: ?reloj=2026-12-25T10:00:00-03:00 fuerza la hora (y sigue avanzando desde ahí)
const getClockOffset = (): number => {
  if (!import.meta.env.DEV) return 0;
  const raw = new URLSearchParams(window.location.search).get('reloj');
  const forced = raw ? Date.parse(raw) : NaN;
  return Number.isNaN(forced) ? 0 : forced - Date.now();
};

const pad = (n: number) => String(n).padStart(2, '0');

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const HolidayCountdown = () => {
  const [offset] = useState(getClockOffset);
  const [now, setNow] = useState(() => Date.now() + offset);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now() + offset), 1000);
    return () => window.clearInterval(id);
  }, [offset]);

  const stage = getStage(now);
  if (stage.kind === 'hidden') return null;

  let body: React.ReactNode;
  let ariaLabel: string;

  if (stage.kind === 'countdown') {
    const total = Math.max(0, Math.floor((stage.target - now) / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const units: [number, string][] = [[d, 'días'], [h, 'horas'], [m, 'min'], [s, 'seg']];
    ariaLabel = `${stage.title.replace(/ [^\p{L}\s]+$/u, '')}: ${plural(d, 'día', 'días')}, ${plural(h, 'hora', 'horas')}, ${plural(m, 'minuto', 'minutos')} y ${plural(s, 'segundo', 'segundos')}`;
    body = (
      <>
        <p aria-hidden="true" className="text-sm font-semibold tracking-wide" style={{ color: DORADO }}>
          {stage.title}
        </p>
        <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-2">
          {units.map(([value, label]) => (
            <div key={label} className="rounded-xl bg-white/5 border border-white/10 py-2 text-center">
              <div className="text-2xl sm:text-3xl font-bold text-white tabular-nums leading-none">{pad(value)}</div>
              <div className="mt-1 text-[10px] uppercase tracking-wide text-cyan-300/80">{label}</div>
            </div>
          ))}
        </div>
      </>
    );
  } else {
    ariaLabel = `${stage.title.replace(/ [^\p{L}\s!¡]+$/u, '')} Te desea todo el equipo de Newfix`;
    body = (
      <div aria-hidden="true" className="holiday-glow text-center py-1">
        <p className="text-xl sm:text-2xl font-bold" style={{ color: DORADO, fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic' }}>
          {stage.title}
        </p>
        <p className="mt-1 text-sm text-white/70">Te desea todo el equipo de Newfix</p>
      </div>
    );
  }

  return (
    <div
      className="holiday-countdown w-full max-w-[17.5rem] sm:max-w-sm mx-auto"
      style={{ minHeight: '8.4rem' }}
    >
      <style>{`
        @keyframes holiday-glow { 0%,100% { text-shadow: 0 0 6px rgba(232,198,106,.25); } 50% { text-shadow: 0 0 18px rgba(232,198,106,.85), 0 0 32px rgba(34,211,238,.35); } }
        .holiday-glow p:first-child { animation: holiday-glow 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .holiday-glow p:first-child { animation: none; } }
      `}</style>
      <div
        role="timer"
        aria-label={ariaLabel}
        className="bg-white/5 border border-white/10 rounded-2xl backdrop-blur px-3 py-3 flex flex-col justify-center"
        style={{ minHeight: '8.4rem' }}
      >
        {body}
      </div>
      {/* Anuncia solo el cambio de etapa, no cada segundo */}
      <p className="sr-only" role="status" aria-live="polite" key={stage.key}>
        {stage.kind === 'greeting' ? `${stage.title} Te desea todo el equipo de Newfix` : stage.title}
      </p>
    </div>
  );
};

export default HolidayCountdown;
