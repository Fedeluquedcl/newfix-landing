import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { trackEvent } from './PromoBanner';

// ── Videos de la portada (editar acá) ──
// Archivos en public/videos: el .mp4 liviano (720x1280, unos 3 MB) y su .webp de portada, con el mismo nombre.
// Ojo: los dos primeros terminan mostrando el precio del plan de 300 Mbps. Si cambia en planes.ts, hay que rehacerlos.
type NewfixVideo = { id: string; title: string; text: string; seconds: number; ai: boolean };

const VIDEOS: NewfixVideo[] = [
  { id: 'llegamos-a-tu-barrio', title: 'Llegamos a tu barrio', text: 'La fibra avanza cuadra por cuadra, hasta la puerta de tu casa.', seconds: 27, ai: true },
  { id: 'asi-se-instala-la-fibra', title: 'Así se instala la fibra', text: 'Pasamos el cable, conectamos el router y listo. La instalación es gratuita.', seconds: 26, ai: true },
  { id: 'wifi-24-o-5-ghz', title: '¿WiFi 2.4 o 5 GHz?', text: 'Cuál te conviene cerca del equipo y cuál en el fondo de la casa.', seconds: 32, ai: false },
];

const WA_URL = `https://wa.me/5491123241875?text=${encodeURIComponent('Hola! Quiero saber si llegan a mi domicilio. Mi calle y altura es: ')}`;

export default function NewfixVideos() {
  const [active, setActive] = useState<string | null>(null);
  const players = useRef<Record<string, HTMLVideoElement | null>>({});

  // El video no se descarga hasta que lo tocan (preload="none"). play() va dentro del toque para que arranque con sonido.
  const play = (id: string) => {
    setActive(id);
    players.current[id]?.play().catch(() => { /* quedan los controles del navegador */ });
  };

  // Uno a la vez: al arrancar uno, se pausan los otros
  const handlePlay = (id: string) => {
    setActive(id);
    Object.entries(players.current).forEach(([key, el]) => { if (key !== id) el?.pause(); });
  };

  return (
    <section id="videos" className="py-20 bg-[#0a0a0a]">
      <div className="container mx-auto px-6">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/25 text-cyan-300 text-xs font-semibold uppercase tracking-widest mb-5">
            ✦ Newfix en video
          </span>
          <h2 className="text-4xl font-bold text-white">Así llega la fibra a tu casa</h2>
          <p className="text-white/50 mt-3 max-w-xl mx-auto">Tres videos cortos. Tocá uno para verlo con sonido.</p>
        </div>

        {/* Celular: se deslizan de costado. Computadora: los tres juntos */}
        <ul className="flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-6 px-6 pb-4 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:max-w-4xl md:mx-auto md:px-0 md:pb-0">
          {VIDEOS.map((v) => (
            <li key={v.id} className="flex-none w-3/4 max-w-xs snap-center md:w-auto md:max-w-none">
              <div className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/10 bg-[#060d1f]">
                <video
                  ref={(el) => { players.current[v.id] = el; }}
                  src={`/videos/${v.id}.mp4`}
                  preload="none"
                  playsInline
                  controls={active === v.id}
                  aria-label={v.title}
                  onPlay={() => handlePlay(v.id)}
                  onEnded={() => setActive(null)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {active !== v.id && (
                  <button
                    type="button"
                    onClick={() => { trackEvent('video_play', { video: v.id }); play(v.id); }}
                    aria-label={`Ver el video: ${v.title}, ${v.seconds} segundos`}
                    className="group absolute inset-0 w-full h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300"
                  >
                    <img src={`/videos/${v.id}.webp`} alt="" width={540} height={960} loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
                    <span className="absolute left-4 bottom-4 inline-flex items-center justify-center h-14 w-14 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-black/40 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none">
                      <Play className="h-6 w-6 ml-0.5" fill="currentColor" aria-hidden="true" />
                    </span>
                    <span className="absolute right-4 bottom-4 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-semibold">{v.seconds} s</span>
                  </button>
                )}
              </div>
              <h3 className="mt-4 text-lg font-semibold text-white">{v.title}</h3>
              <p className="mt-1 text-sm text-white/60 leading-relaxed">{v.text}</p>
              {v.ai && <p className="mt-2 text-xs text-white/50">Imágenes creadas con IA.</p>}
            </li>
          ))}
        </ul>

        <div className="text-center mt-10">
          <a
            href={WA_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('video_cta_click', { cta: 'whatsapp' })}
            className="btn-shine inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold hover:from-cyan-400 hover:to-blue-500 transition-all shadow-lg shadow-cyan-500/20"
          >
            Consultá si llegamos a tu casa
          </a>
        </div>
      </div>
    </section>
  );
}
