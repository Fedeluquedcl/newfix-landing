import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

// ── Configuración de la promo (editar acá) ──
export const PROMO_ACTIVE = true;
// Deja de mostrarse desde el 31/12/2026 00:00 (hora de Argentina): vigente hasta el 30/12 inclusive
export const PROMO_END = '2026-12-31T00:00:00-03:00';
export const PROMO_TEXT = 'Instalá hoy el plan de 500 Mbps: 20 % de bonificación por 3 meses + instalación gratis';
export const PROMO_CONDITIONS = 'Solo plan Internet 500 Mbps. 20 % sobre el abono mensual durante 3 meses. Válido hasta el 30/12.';
export const PROMO_TAG = 'Promo: 20 % x 3 meses';
export const PROMO_CTA = 'Quiero la promo';
export const PROMO_WA_MESSAGE = 'Hola! Quiero aprovechar la promo del plan Internet 500 Mbps: 20 % por 3 meses con instalación gratis';
export const PROMO_WA_URL = `https://wa.me/5491123241875?text=${encodeURIComponent(PROMO_WA_MESSAGE)}`;

export const isPromoOn = () => PROMO_ACTIVE && Date.now() < new Date(PROMO_END).getTime();

// Eventos de GA4 (si gtag no existe, no pasa nada)
export const trackEvent = (name: string, params?: Record<string, unknown>) => {
  try {
    const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
    if (typeof g === 'function') g('event', name, params);
  } catch {
    /* sin analítica */
  }
};

const SESSION_KEY = 'nf_promo_closed';
const LOCAL_KEY = 'nf_promo_closed_at';
const HIDE_DAYS = 3;
const SHOW_AFTER_MS = 8000;
const SCROLL_RATIO = 0.4;

const wasClosedRecently = () => {
  try {
    if (sessionStorage.getItem(SESSION_KEY)) return true;
    const at = Number(localStorage.getItem(LOCAL_KEY));
    return !!at && Date.now() - at < HIDE_DAYS * 24 * 3600 * 1000;
  } catch {
    return false;
  }
};

const rememberClosed = () => {
  try {
    sessionStorage.setItem(SESSION_KEY, '1');
    localStorage.setItem(LOCAL_KEY, String(Date.now()));
  } catch {
    /* modo privado */
  }
};

const heroEl = () => document.querySelector('section') as HTMLElement | null;
const pastHeroRatio = () => window.scrollY > (heroEl()?.offsetHeight ?? window.innerHeight) * SCROLL_RATIO;

export default function PromoBanner({ onViewPlan }: { onViewPlan: () => void }) {
  const [enabled] = useState(() => isPromoOn() && !wasClosedRecently());
  const [armed, setArmed] = useState(false); // ya se cumplió el tiempo o el scroll
  const [visible, setVisible] = useState(false);
  const [hidden, setHidden] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  // Se arma a los 8 s o al pasar el 40 % del alto del hero, lo que ocurra primero
  useEffect(() => {
    if (!enabled) return;
    const arm = () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      setArmed(true);
    };
    const onScroll = () => { if (pastHeroRatio()) arm(); };
    const timer = window.setTimeout(arm, SHOW_AFTER_MS);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [enabled]);

  // Entra desde abajo (sin animación con prefers-reduced-motion, vía motion-reduce:transition-none).
  // Si en pantalla chica taparía un botón del hero, espera a que el usuario baje.
  useEffect(() => {
    if (!armed) return;
    const overlapsHero = () => {
      const card = cardRef.current?.getBoundingClientRect();
      const hero = heroEl();
      if (!card || !hero) return false;
      const top = card.top - 32; // posición final (sin el desplazamiento de entrada)
      return Array.from(hero.querySelectorAll('a, button')).some((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.bottom > top - 8 && r.top < card.bottom - 32 && r.right > card.left && r.left < card.right;
      });
    };
    let raf = 0;
    const show = () => { raf = requestAnimationFrame(() => setVisible(true)); };
    if (pastHeroRatio() || !overlapsHero()) {
      show();
      return () => cancelAnimationFrame(raf);
    }
    const onScroll = () => { if (pastHeroRatio() || !overlapsHero()) { window.removeEventListener('scroll', onScroll); show(); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [armed]);

  if (!enabled || !armed || hidden || !isPromoOn()) return null;

  const close = () => {
    rememberClosed();
    trackEvent('promo_close');
    setVisible(false);
    setHidden(true);
  };

  return (
    <aside
      ref={cardRef}
      aria-hidden={!visible}
      aria-label="Promoción"
      className={`fixed z-40 bottom-24 left-4 right-4 md:bottom-6 md:left-6 md:right-auto md:w-[380px] rounded-2xl border border-cyan-400/30 bg-[#0a1226]/95 backdrop-blur p-3 pr-12 md:p-4 md:pr-14 shadow-2xl shadow-black/40 transition-all duration-500 ease-out motion-reduce:transition-none ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0 pointer-events-none'
      }`}
    >
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar promoción"
        className="absolute top-1 right-1 h-10 w-10 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <p className="text-sm md:text-base font-semibold text-white leading-snug">{PROMO_TEXT}</p>
      <p className="mt-1 text-xs text-white/55 leading-snug">{PROMO_CONDITIONS}</p>
      <div className="mt-2 flex items-center gap-2">
        <a
          href={PROMO_WA_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('promo_click', { cta: 'whatsapp' })}
          className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-base font-semibold hover:from-cyan-400 hover:to-blue-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          {PROMO_CTA}
        </a>
        <a
          href="#planes"
          onClick={(e) => {
            e.preventDefault();
            trackEvent('promo_click', { cta: 'ver_plan' });
            setHidden(true);
            onViewPlan();
          }}
          className="inline-flex items-center min-h-[44px] px-2 text-base font-semibold text-cyan-300 underline underline-offset-4 hover:text-cyan-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 rounded"
        >
          Ver plan
        </a>
      </div>
    </aside>
  );
}
