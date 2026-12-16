import { useEffect, useRef, useState } from 'react';
import { HOGAR_PLANS, DGO_TABS, DGO_PLANS, GIGARED_PLANS } from '@/data/planes';
import { isPromoOn, PROMO_TAG, PROMO_WA_URL, trackEvent } from './PromoBanner';

export type PlansTab = 'gigared' | 'internet' | 'dgo';
type Speed = 300 | 500 | 800;
type Tv = 'none' | 'futbol' | 'tv';

const WA = 'https://wa.me/5491123241875';
const DGO_FUTBOL_TAB = 4; // «Fútbol Total»: DSports + ESPN + TNT (los datos reales de DGO_PLANS)

type Option = { label: string; points?: number; value?: Tv };
type Question = { title: string; options: Option[] };

/*
 * Lógica de puntos (velocidad):
 *  P1 personas: 1–2 = 0, 3–4 = 1, 5 o más = 2
 *  P2 uso: navegar/redes = 0, streaming en varias pantallas = 1, gaming o subir contenido = 2
 *  P3 videollamadas: sí = 1, no = 0
 *  Total 0–1 → 300 Mbps · 2–3 → 500 Mbps · 4–5 → 800 Mbps
 * P4 (TV) decide el producto: solo internet, DGO Fútbol Total o GigaredPlay TV.
 */
const QUESTIONS: Question[] = [
  {
    title: '¿Cuántas personas usan internet en tu casa?',
    options: [{ label: '1 o 2', points: 0 }, { label: '3 o 4', points: 1 }, { label: '5 o más', points: 2 }],
  },
  {
    title: '¿Qué hacen más?',
    options: [
      { label: 'Navegar y usar redes', points: 0 },
      { label: 'Series y streaming en varias pantallas', points: 1 },
      { label: 'Jugar online o subir contenido', points: 2 },
    ],
  },
  {
    title: '¿Trabajan o estudian desde casa con videollamadas?',
    options: [{ label: 'Sí', points: 1 }, { label: 'No', points: 0 }],
  },
  {
    title: '¿Querés sumar TV?',
    options: [
      { label: 'No, solo internet', value: 'none' },
      { label: 'Fútbol y deportes', value: 'futbol' },
      { label: 'Canales en vivo y películas', value: 'tv' },
    ],
  },
];

const speedFromPoints = (p: number): Speed => (p <= 1 ? 300 : p <= 3 ? 500 : 800);
const bySpeed = <T extends { speed: string }>(list: T[], s: Speed) => list.find((x) => parseInt(x.speed, 10) === s)!;

type Result = {
  speed: Speed; tv: Tv; product: string; price: string; priceNote: string;
  tab: PlansTab; dgoTab?: number; promo: boolean; waUrl: string; trackName: string;
};

function buildResult(points: number, tv: Tv): Result {
  const speed = speedFromPoints(points);
  if (tv === 'futbol') {
    const p = bySpeed(DGO_PLANS[DGO_FUTBOL_TAB], speed);
    const product = `Internet + DGO ${DGO_TABS[DGO_FUTBOL_TAB].label.replace(/[^\p{L}\p{N} ]/gu, '').trim()}`;
    return { speed, tv, product, price: p.price, priceNote: `Precio sin impuesto: ${p.sinImpuesto}`, tab: 'dgo', dgoTab: DGO_FUTBOL_TAB, promo: false,
      waUrl: `${WA}?text=${encodeURIComponent(`Hola! Quiero contratar el plan ${product} de ${speed} Mbps`)}`, trackName: `dgo_futbol_${speed}` };
  }
  if (tv === 'tv') {
    const p = bySpeed(GIGARED_PLANS.tv, speed);
    const product = 'Internet + GigaredPlay (TV en vivo)';
    return { speed, tv, product, price: p.price, priceNote: `Precio sin impuesto: ${p.sinImpuesto}`, tab: 'gigared', promo: false,
      waUrl: `${WA}?text=${encodeURIComponent(`Hola! Quiero contratar el plan ${product} de ${speed} Mbps`)}`, trackName: `gigared_tv_${speed}` };
  }
  const p = bySpeed(HOGAR_PLANS, speed);
  const promo = speed === 500 && isPromoOn();
  const product = 'Solo internet';
  return { speed, tv, product, price: p.price, priceNote: p.priceNote ?? '', tab: 'internet', promo,
    waUrl: promo ? PROMO_WA_URL : `${WA}?text=${encodeURIComponent(`Hola! Quiero contratar el plan ${product} de ${speed} Mbps`)}`,
    trackName: `internet_${speed}` };
}

export default function PlanQuiz({ onViewPlan }: { onViewPlan: (tab: PlansTab, dgoTab?: number) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Option[]>([]);
  const [started, setStarted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const done = step >= QUESTIONS.length;
  const result = done ? buildResult(answers.slice(0, 3).reduce((s, a) => s + (a.points ?? 0), 0), answers[3].value ?? 'none') : null;

  // Mueve el foco al título al cambiar de pantalla (no en la primera carga)
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    if (result) trackEvent('quiz_complete', { plan: result.trackName, speed: result.speed, producto: result.product });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const choose = (opt: Option) => {
    if (!started) { setStarted(true); trackEvent('quiz_start'); }
    setAnswers((a) => [...a.slice(0, step), opt]);
    setStep(step + 1);
  };
  const back = () => setStep((s) => Math.max(0, s - 1));
  const restart = () => { setStep(0); setAnswers([]); setStarted(false); };

  const q = QUESTIONS[step];
  const progress = Math.round(((step + 1) / QUESTIONS.length) * 100); // pregunta actual / total
  const btnPrimary = 'inline-flex items-center justify-center min-h-[48px] px-6 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-base font-semibold hover:from-cyan-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060d1f]';
  const btnSecondary = 'inline-flex items-center justify-center min-h-[48px] px-6 rounded-full border border-white/30 text-white/90 text-base font-semibold hover:border-cyan-400/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060d1f]';

  return (
    <section id="quiz" className="py-16 bg-[#060d1f] border-t border-white/10">
      <div className="container mx-auto px-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl md:text-4xl font-bold text-white">¿Qué plan me conviene?</h2>
          <p className="text-white/50 mt-3 max-w-xl mx-auto">Respondé 4 preguntas y te recomendamos el plan ideal para tu casa.</p>
        </div>

        <div className="max-w-xl mx-auto bg-white/5 border border-white/10 rounded-2xl p-5 sm:p-7">
          {!done && q && (
            <div>
              <div className="flex items-center justify-between text-sm text-white/60 mb-2">
                <span>Pregunta {step + 1} de {QUESTIONS.length}</span>
              </div>
              <div role="progressbar" aria-label="Progreso del quiz" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}
                className="h-2 rounded-full bg-white/10 overflow-hidden mb-6">
                <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all duration-300 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
              </div>
              <h3 ref={headingRef} tabIndex={-1} className="text-xl font-semibold text-white mb-4 outline-none">{q.title}</h3>
              <div className="flex flex-col gap-3">
                {q.options.map((opt) => (
                  <button key={opt.label} type="button" onClick={() => choose(opt)}
                    className={`w-full text-left min-h-[56px] px-5 py-3 rounded-2xl border text-base font-medium text-white transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                      answers[step]?.label === opt.label ? 'border-cyan-400/60 bg-cyan-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40'
                    }`}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {step > 0 && (
                <button type="button" onClick={back}
                  className="mt-5 min-h-[44px] px-4 -ml-4 text-base font-semibold text-cyan-300 hover:text-cyan-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-full">
                  ← Atrás
                </button>
              )}
            </div>
          )}

          <div aria-live="polite" aria-atomic="true">
            {result && (
              <div className="text-center">
                <h3 ref={headingRef} tabIndex={-1} className="text-sm uppercase tracking-widest text-cyan-300 font-semibold mb-3 outline-none">Tu plan ideal</h3>
                <p className="text-5xl font-bold text-white">{result.speed} <span className="text-2xl font-semibold text-white/70">Mbps</span></p>
                <p className="text-lg text-white mt-2">{result.product}</p>
                {result.promo && (
                  <p className="inline-block mt-3 bg-gradient-to-r from-amber-500 to-red-500 text-white text-xs font-bold px-3 py-1 rounded-full">{PROMO_TAG}</p>
                )}
                <p className="text-3xl font-light text-white mt-4">{result.price}<span className="text-base text-white/50"> /mes</span></p>
                {result.priceNote && <p className="text-sm text-white/50 mt-1">{result.priceNote}</p>}
                <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                  <a href={result.waUrl} target="_blank" rel="noopener noreferrer" className={btnPrimary}>Contratar por WhatsApp</a>
                  <button type="button" className={btnSecondary} onClick={() => onViewPlan(result.tab, result.dgoTab)}>Ver este plan</button>
                </div>
                <button type="button" onClick={restart}
                  className="mt-4 min-h-[44px] px-4 text-base font-semibold text-white/60 hover:text-white underline underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded-full">
                  Volver a empezar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
