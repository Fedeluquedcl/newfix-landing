// Datos de planes compartidos por la home (App.tsx) y el quiz. No cambiar valores acá sin avisar: son los precios publicados.
import type { NewFixPlanProps } from '@/components/ui/animated-glassy-pricing';

export const HOGAR_PLANS: NewFixPlanProps[] = [
  {
    planName: 'Family',
    description: 'Ideal para familias y múltiples dispositivos',
    speed: '300 MB',
    price: '$24.999',
    priceNote: 'Precio sin impuesto: $20.660',
    features: ['Ideal para familias', 'Múltiples dispositivos', 'Instalación express'],
    buttonText: 'Contratar',
    buttonHref: 'https://forms.gle/uXXEkfX1bP393zuH8',
    buttonVariant: 'secondary',
    isPopular: false,
  },
  {
    planName: '⚡ Fibra 500 Megas',
    description: 'Máxima velocidad para tu hogar',
    speed: '500 Mbps',
    price: '$28.999',
    priceNote: 'Precio sin impuesto: $23.967',
    features: ['Máxima velocidad', 'Atención personalizada', 'Instalación express'],
    buttonText: '¡Contratar Ahora!',
    buttonHref: 'https://forms.gle/uXXEkfX1bP393zuH8',
    buttonVariant: 'primary',
    isPopular: true,
    popularLabel: 'TOP',
  },
  {
    planName: '🚀 Fibra 800 Mbps',
    description: 'Máxima potencia con WiFi 6',
    speed: '800 Mbps',
    price: '$35.999',
    priceNote: 'Precio sin impuesto: $29.751',
    features: ['Tecnología XGPON', 'Router WiFi 6 Incluido', 'Instalación express'],
    buttonText: 'Contratar',
    buttonHref: 'https://forms.gle/uXXEkfX1bP393zuH8',
    buttonVariant: 'secondary',
    isPopular: false,
  },
];

export type PlanCard = {
  speed: string; router: string; price: string; sinImpuesto: string;
  popular: boolean; features: string[]; includes: string[];
  oldPrice?: string; oferta?: boolean;
};

export const DGO_TABS = [
  { label: 'Lite',              desc: '30 canales · 2 pantallas' },
  { label: 'Plus',              desc: 'DSPORTS · 30 canales · 2 pantallas' },
  { label: 'Total',             desc: 'DSPORTS + Prime · 30 canales · 2 pantallas' },
  { label: 'Full',              desc: 'DSPORTS + Prime · 80 canales · 4 pantallas' },
  { label: '⚽ Fútbol Total *', desc: 'DSPORTS + Prime + ESPN + TNT · 80 canales · 4 pantallas' },
];

export const DGO_PLANS: Record<number, PlanCard[]> = {
  0: [
    { speed:'300 Mbps', router:'Dual Band', price:'$30.999', sinImpuesto:'$25.619', oldPrice:'$40.599', oferta:true, popular:false,
      features:['+30 canales en vivo','2 pantallas en simultáneo'], includes:[] },
    { speed:'500 Mbps', router:'Dual Band', price:'$34.999', sinImpuesto:'$28.926', oldPrice:'$44.599', oferta:true, popular:true,
      features:['+30 canales en vivo','2 pantallas en simultáneo'], includes:[] },
    { speed:'800 Mbps', router:'WiFi 6',    price:'$41.999', sinImpuesto:'$34.711', oldPrice:'$51.599', oferta:true, popular:false,
      features:['+30 canales en vivo','2 pantallas en simultáneo'], includes:[] },
  ],
  1: [
    { speed:'300 Mbps', router:'Dual Band', price:'$43.881', sinImpuesto:'$36.265', popular:false,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'500 Mbps', router:'Dual Band', price:'$47.881', sinImpuesto:'$39.571', popular:true,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'800 Mbps', router:'WiFi 6',    price:'$54.881', sinImpuesto:'$45.355', popular:false,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
  ],
  2: [
    { speed:'300 Mbps', router:'Dual Band', price:'$50.881', sinImpuesto:'$42.050', popular:false,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'500 Mbps', router:'Dual Band', price:'$55.881', sinImpuesto:'$46.183', popular:true,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'800 Mbps', router:'WiFi 6',    price:'$62.881', sinImpuesto:'$51.968', popular:false,
      features:['+30 canales en vivo','DSports: deportes internacionales, NBA, MotoGP','2 pantallas en simultáneo'], includes:['DSports'] },
  ],
  3: [
    { speed:'300 Mbps', router:'Dual Band', price:'$55.299', sinImpuesto:'$45.702', popular:false,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','4 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'500 Mbps', router:'Dual Band', price:'$59.299', sinImpuesto:'$49.007', popular:true,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','4 pantallas en simultáneo'], includes:['DSports'] },
    { speed:'800 Mbps', router:'WiFi 6',    price:'$66.299', sinImpuesto:'$54.793', popular:false,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','4 pantallas en simultáneo'], includes:['DSports'] },
  ],
  4: [
    { speed:'300 Mbps', router:'Dual Band', price:'$56.899', sinImpuesto:'$47.024', popular:false,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','ESPN PREMIUM: fútbol argentino','TNT Sports incluido','4 pantallas en simultáneo'], includes:['DSports','ESPN','TNT Sports'] },
    { speed:'500 Mbps', router:'Dual Band', price:'$60.899', sinImpuesto:'$50.330', popular:true,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','ESPN PREMIUM: fútbol argentino','TNT Sports incluido','4 pantallas en simultáneo'], includes:['DSports','ESPN','TNT Sports'] },
    { speed:'800 Mbps', router:'WiFi 6',    price:'$67.899', sinImpuesto:'$56.115', popular:false,
      features:['+80 canales en vivo y +10.000 títulos VOD','DSports: deportes internacionales, NBA, MotoGP','ESPN PREMIUM: fútbol argentino','TNT Sports incluido','4 pantallas en simultáneo'], includes:['DSports','ESPN','TNT Sports'] },
  ],
};

export const GIGARED_PLANS = {
  tv: [
    { speed: '300 Mbps', router: 'Dual Band', price: '$32.999', sinImpuesto: '$27.273', popular: false },
    { speed: '500 Mbps', router: 'Dual Band', price: '$39.999', sinImpuesto: '$33.057', popular: true },
    { speed: '800 Mbps', router: 'WiFi 6',    price: '$47.999', sinImpuesto: '$39.669', popular: false },
  ],
  futbol: [
    { speed: '300 Mbps', router: 'Dual Band', price: '$54.999', sinImpuesto: '$45.454', popular: false },
    { speed: '500 Mbps', router: 'Dual Band', price: '$61.999', sinImpuesto: '$51.239', popular: true },
    { speed: '800 Mbps', router: 'WiFi 6',    price: '$69.999', sinImpuesto: '$57.851', popular: false },
  ],
};
