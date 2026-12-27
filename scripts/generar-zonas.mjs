#!/usr/bin/env node
/**
 * Genera las páginas de cobertura de newfix.net.
 *
 * - /cobertura/: todas las localidades en una sola página (una sección por localidad, id="<slug>").
 * - /internet-almirante-brown/ y /internet-berazategui/: páginas propias de las zonas grandes, con texto
 *   100 % propio (src/data/zonas.json > paginas). /internet-florencio-varela/ se edita a mano.
 * No se generan páginas por cada localidad chica: serían casi idénticas entre sí (contenido duplicado).
 *
 * Lee:
 *   - src/data/zonas.json          (localidades, barrios y texto propio de cada una)
 *   - public/data/newfix-plans.js  (planes, precios y contacto: fuente única)
 *
 * Escribe:
 *   - public/cobertura/index.html
 *   - public/internet-almirante-brown/index.html y public/internet-berazategui/index.html
 *   - public/sitemap.xml
 *   - public/llms.txt
 *   - los bloques <!-- footer-nav --> y <!-- zonas-links --> de las landings existentes
 *
 * Uso: npm run generar:zonas   (o: node scripts/generar-zonas.mjs)
 * Si cambian precios en newfix-plans.js, volver a correrlo para actualizar el HTML estático
 * (la página igual vuelve a dibujar los planes con JS al cargar).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const SITE = 'https://newfix.net';
const WA = '5491123241875';
const ORG_ID = `${SITE}/#organization`;

// ── Datos ────────────────────────────────────────────────────────────
const { zonas, paginas } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/zonas.json'), 'utf8'));
const bySlug = Object.fromEntries(zonas.map((z) => [z.slug, z]));

const plansSrc = fs.readFileSync(path.join(PUB, 'data/newfix-plans.js'), 'utf8');
const sandbox = { window: {}, document: { addEventListener() {} } };
vm.createContext(sandbox);
vm.runInContext(plansSrc + '\nthis.NEWFIX_DATA = NEWFIX_DATA;', sandbox);
const DATA = sandbox.NEWFIX_DATA;
const CONTACT = DATA.contact;
const HOGAR = DATA.plans.hogar;

// Ícono de WhatsApp: se toma de la landing existente para no duplicar el path a mano.
const fvHtml = fs.readFileSync(path.join(PUB, 'internet-florencio-varela/index.html'), 'utf8');
const WA_PATH = fvHtml.match(/<path d="M17\.472[^"]*"\/>/)[0];
const waSvg = (style = '') =>
  `<svg class="wa-svg" viewBox="0 0 24 24" aria-hidden="true"${style ? ` style="${style}"` : ''}>${WA_PATH}</svg>`;
const CHECK = '<svg class="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" width="14" height="14" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
const CHEVRON = '<svg class="faq-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

// ── Helpers ──────────────────────────────────────────────────────────
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const waUrl = (msg) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const listaY = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} y ${arr[arr.length - 1]}`);
const velocidades = listaY(HOGAR.map((p) => p.speed.replace(' Mbps', ''))) + ' Mbps';
const ldJson = (obj) => `  <script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/^/gm, '  ')}\n  </script>`;

const ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: 'C550 N829',
  addressLocality: 'Florencio Varela',
  addressRegion: 'Buenos Aires',
  addressCountry: 'AR',
};
const HOURS = [
  { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '17:00' },
  { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '09:00', closes: '13:00' },
];
// Don Orione: partido no confirmado, se lista como localidad sin partido.
const placeOf = (z) => ({ '@type': 'Place', name: `${z.nombre}, ${z.partido ? z.partido + ', ' : ''}Buenos Aires, Argentina` });
const PARTIDOS = ['Florencio Varela', 'Almirante Brown', 'Berazategui'].map((g) => ({ '@type': 'AdministrativeArea', name: `${g}, Buenos Aires, Argentina` }));

function orgNode(areaServed, description) {
  return {
    '@type': 'InternetServiceProvider',
    '@id': ORG_ID,
    name: 'Newfix',
    url: `${SITE}/`,
    logo: `${SITE}/newfix-logo.webp`,
    image: `${SITE}/newfix-logo.webp`,
    telephone: '+5491123241875',
    email: CONTACT.email,
    address: ADDRESS,
    openingHoursSpecification: HOURS,
    description,
    areaServed,
  };
}
const breadcrumbNode = (items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});
const faqNode = (faq) => ({
  '@type': 'FAQPage',
  mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

// ── Bloques compartidos ──────────────────────────────────────────────
function head({ title, description, canonical, ogTitle, ogDescription, jsonld }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <!-- Generado por scripts/generar-zonas.mjs desde src/data/zonas.json: no editar a mano -->

  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${canonical}" />

  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${esc(ogTitle || title)}" />
  <meta property="og:description" content="${esc(ogDescription || description)}" />
  <meta property="og:image" content="https://newfix.net/og-newfix.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:alt" content="Newfix: internet por fibra óptica en Florencio Varela" />
  <meta property="og:site_name" content="Newfix" />
  <meta property="og:locale" content="es_AR" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="https://newfix.net/og-newfix.jpg" />

${ldJson({ '@context': 'https://schema.org', '@graph': jsonld })}

  <!-- Google Analytics 4 -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-WGSCXGM3CH"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-WGSCXGM3CH');
  </script>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/data/newfix-landing.css" />
  <noscript><style>.fade-up{opacity:1!important;transform:none!important}.faq-answer{max-height:none!important}</style></noscript>
</head>

<body>
`;
}

function navbar(anchor, event, label) {
  return `
<!-- NAVBAR -->
<nav class="navbar" role="navigation">
  <div class="container navbar-inner">
    <a href="/" class="navbar-brand" aria-label="Newfix"><img src="/newfix-logo.webp" alt="Newfix" style="height:34px;width:auto;"></a>
    <div class="navbar-actions">
      <a href="/cobertura/" class="navbar-back">← Ver todas las zonas</a>
      <a href="#${anchor}" class="btn-navbar" data-event="${event}">
        ${waSvg()}
        ${label}
      </a>
    </div>
  </div>
</nav>
`;
}

function breadcrumbHtml(items) {
  const li = items
    .map(([name, href], i) =>
      i === items.length - 1
        ? `<li><span aria-current="page">${esc(name)}</span></li>`
        : `<li><a href="${href}">${esc(name)}</a></li>`,
    )
    .join('');
  return `<nav class="breadcrumb fade-up" aria-label="Ruta de navegación"><ol>${li}</ol></nav>`;
}

export const FOOTER_NAV = `<!-- footer-nav:start (generado por scripts/generar-zonas.mjs) -->
    <nav class="footer-nav" aria-label="Enlaces del sitio">
      <ul>
        <li><a href="/">Inicio</a></li>
        <li><a href="/planes/">Planes</a></li>
        <li><a href="/cobertura/">Zonas de cobertura</a></li>
        <li><a href="/internet-florencio-varela/">Internet en Florencio Varela</a></li>
        <li><a href="/internet-tv-florencio-varela/">Internet + TV</a></li>
        <li><a href="/internet-empresas-florencio-varela/">Internet para empresas</a></li>
        <li><a href="/internet-almirante-brown/">Almirante Brown</a></li>
        <li><a href="/internet-berazategui/">Berazategui</a></li>
        <li><a href="/canales.html">Grilla de canales</a></li>
      </ul>
    </nav>
    <p class="footer-contact">Newfix · ${esc(CONTACT.address)} · WhatsApp <a href="https://wa.me/${WA}">${esc(CONTACT.phone)}</a> · <a href="mailto:${CONTACT.email}">${CONTACT.email}</a> · <a class="footer-tiktok" href="https://www.tiktok.com/@newfix.net" target="_blank" rel="noopener noreferrer" aria-label="TikTok de Newfix"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>@newfix.net</a></p>
    <!-- footer-nav:end -->`;

function footer(waMsg, event) {
  return `
<!-- FOOTER -->
<footer>
  <div class="container">
    ${FOOTER_NAV}
    <img class="footer-logo" src="/newfix-logo.webp" alt="NewFix Logo" loading="lazy" width="120" height="40" />
    <p class="footer-baja"><a href="/baja">Botón de baja de servicio</a></p>
    <p class="footer-copy">&copy; ${new Date().getFullYear()} NewFix. Todos los derechos reservados.</p>
    <p class="footer-legal">Proveedor de Internet registrado en ENACOM (Res. 1784/2017) · Sistema Autónomo AS269943 (LACNIC)<br>Precios finales con IVA incluido</p>
    <a class="footer-afip-link" href="http://qr.afip.gob.ar/?qr=5XUY-xFMPf8DLmYfPM0_1g,," target="_F960AFIPInfo" rel="noopener" aria-label="Data Fiscal de ARCA (abre en una pestaña nueva)"><img class="footer-afip" src="https://www.afip.gob.ar/images/f960/DATAWEB.jpg" alt="Data Fiscal ARCA" loading="lazy" width="60" /></a>
    <p class="footer-dev">Desarrollado por <a href="https://velkora.ar" target="_blank" rel="noopener noreferrer">velkora.ar</a></p>
  </div>
</footer>

<!-- FLOATING WA -->
<a href="${waUrl(waMsg)}"
   target="_blank" rel="noopener noreferrer" class="wa-float" aria-label="Contactar por WhatsApp"
   data-event="${event}">
  ${waSvg('width:28px;height:28px;')}
</a>
`;
}

function scripts({ renderPlans } = {}) {
  const plans = renderPlans
    ? `
  // Vuelve a dibujar los planes con los precios vigentes de /data/newfix-plans.js
  newfix_renderPlans('planes-hogar', 'hogar', ${JSON.stringify(renderPlans.prefix)}, 'click_plan_internet', 'Consultar cobertura');
`
    : '';
  return `
<script src="/data/newfix-plans.js" defer></script>
<script>
document.addEventListener('DOMContentLoaded', function() {${plans}
  // FAQ accordion
  document.querySelectorAll('.faq-question').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var open = this.getAttribute('aria-expanded') === 'true';
      document.querySelectorAll('.faq-question').forEach(function(b) {
        b.setAttribute('aria-expanded','false');
        b.nextElementSibling.classList.remove('open');
      });
      if (!open) {
        this.setAttribute('aria-expanded','true');
        this.nextElementSibling.classList.add('open');
      }
    });
  });

  // Scroll animations
  var io = new IntersectionObserver(function(entries) {
    entries.forEach(function(e) { if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); } });
  }, { threshold: 0.07, rootMargin: '0px 0px -36px 0px' });
  document.querySelectorAll('.fade-up').forEach(function(el) { io.observe(el); });

  // Event tracking
  document.querySelectorAll('[data-event]').forEach(function(el) {
    el.addEventListener('click', function() {
      newfix_trackEvent(this.getAttribute('data-event'), this.getAttribute('data-plan') || '');
    });
  });
});
</script>
</body>
</html>
`;
}

function faqHtml(faq, title, sectionClass = 'section-dark') {
  const items = faq
    .map(
      ({ q, a }) => `      <div class="faq-item" role="listitem">
        <button class="faq-question" aria-expanded="false">${esc(q)}${CHEVRON}</button>
        <div class="faq-answer"><div class="faq-answer-inner">${esc(a)}</div></div>
      </div>`,
    )
    .join('\n');
  return `
<!-- FAQ -->
<section class="${sectionClass}" id="faq">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Preguntas frecuentes</span>
      <h2>${esc(title)}</h2>
    </div>
    <div class="faq-list fade-up" role="list">
${items}
    </div>
  </div>
</section>
`;
}

// Mismo marcado que newfix_renderPlans() de /data/newfix-plans.js, pero en HTML estático.
function plansStatic(prefix) {
  let html = '<div class="plans-grid">';
  HOGAR.forEach((p, i) => {
    const pop = !!p.popular;
    html += `\n      <div class="card${pop ? ' card-popular' : ''}" style="animation-delay:${(i * 0.1).toFixed(1)}s">`;
    if (pop) html += `<div class="popular-badge">⚡ ${esc(p.popularLabel || 'MÁS ELEGIDO')}</div>`;
    html += `<div class="plan-name">${p.emoji ? p.emoji + ' ' : ''}${esc(p.name)}</div><div class="plan-divider"></div>`;
    html += `<div class="plan-speed">${esc(p.speed)}</div><div class="plan-price">${esc(p.price)}</div>`;
    html += `<div class="plan-price-note">Sin impuesto: ${esc(p.sinIva)}</div><ul class="plan-features">`;
    p.features.forEach((f) => (html += `<li>${CHECK}${esc(f)}</li>`));
    html += `</ul><a href="${waUrl(prefix + p.speed)}" target="_blank" rel="noopener noreferrer" class="${pop ? 'btn-primary' : 'btn-secondary'} plan-btn" data-event="click_plan_internet" data-plan="${esc(p.speed)}">Consultar cobertura</a></div>`;
  });
  return html + '\n    </div>';
}


// ── Página /cobertura/ ───────────────────────────────────────────────
const waZona = (z) => waUrl(`Hola! Quiero consultar cobertura de fibra en ${z.nombre}`);
const pinSvg = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';

function zonaSection(z, i) {
  const barrios = z.barrios.length
    ? `
      <div class="coverage-card" style="margin:18px 0 6px;">
        <div class="coverage-title">${pinSvg}Zonas de referencia</div>
        <ul class="coverage-list">${z.barrios.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>`
    : '';
  const fv =
    z.slug === 'florencio-varela'
      ? `
      <div class="zone-links" style="justify-content:flex-start;margin-top:14px;">
        <a href="/internet-florencio-varela/">Internet en Florencio Varela →</a>
        <a href="/internet-tv-florencio-varela/">Internet + TV →</a>
        <a href="/internet-empresas-florencio-varela/">Internet para empresas →</a>
      </div>`
    : '';
  const propia =
    z.pagina && z.slug !== 'florencio-varela'
      ? `
      <p style="margin-top:14px;"><a href="${z.pagina}" class="accent-link">Ver la página de internet en ${z.slug === 'el-pato' ? 'Berazategui (El Pato)' : esc(z.nombre)} →</a></p>`
      : '';
  return `
<section class="${i % 2 ? 'section-navy' : 'section-dark'}" id="${z.slug}">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ ${esc(z.etiqueta || z.nombreLargo || z.nombre)}</span>
      <h2>Internet por fibra óptica en ${esc(z.nombre)}</h2>
    </div>
    <div class="prose fade-up">
      <p>${esc(z.texto)}</p>${barrios}${fv}${propia}
      <p style="margin-top:20px;"><a href="${waZona(z)}" target="_blank" rel="noopener noreferrer" class="btn-wa" style="white-space:normal;text-align:center;max-width:100%;" data-event="click_whatsapp_internet">${waSvg()}Consultar cobertura en ${esc(z.nombre)}</a></p>
    </div>
  </div>
</section>`;
}


// ── Páginas propias de zonas grandes ─────────────────────────────────
function pageZona(key) {
  const c = paginas[key];
  const url = SITE + c.path;
  const precios = `Los planes de solo internet son: ${HOGAR.map((p) => `${p.speed} a ${p.price} por mes`).join(', ')} (precios con IVA incluido). Todos son simétricos y sin límite de datos.`;
  const faq = c.faq.map(({ q, a }) => ({ q, a: a === '__PRECIOS__' ? precios : a }));
  const crumbs = [
    ['Inicio', '/'],
    ['Cobertura', '/cobertura/'],
    [c.nombre, c.path],
  ];
  const area = [
    { '@type': 'AdministrativeArea', name: `${c.partido}, Buenos Aires, Argentina` },
    ...c.barrios.map((b) => ({ '@type': 'Place', name: `${b}, ${c.partido}, Buenos Aires, Argentina` })),
  ];
  const description = `Fibra óptica FTTH de Newfix en ${c.nombre}: ${listaY(c.barrios)}. Planes simétricos de ${velocidades}, sin límite de datos e instalación gratuita.`;
  const waMsg = `Hola! Quiero consultar cobertura de fibra en ${c.nombre}`;
  const prefix = `Hola Newfix 👋 Quiero consultar cobertura en ${c.nombre} para el plan de internet `;
  const jsonld = [
    orgNode(area, `Proveedor local de internet por fibra óptica FTTH con servicio en ${c.nombre}.`),
    { '@type': 'Service', '@id': `${url}#servicio`, serviceType: 'Internet por fibra óptica', name: `Internet por fibra óptica en ${c.nombre}`, url, provider: { '@id': ORG_ID }, areaServed: area },
    faqNode(faq),
    breadcrumbNode(crumbs.map(([n, h]) => [n, SITE + h])),
  ];
  const secciones = c.secciones
    .map(
      (sec, i) => `
<section class="${i % 2 ? 'section-navy' : 'section-dark'}" id="${sec.id}">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ ${esc(sec.chip)}</span>
      <h2>${esc(sec.h2)}</h2>
    </div>
    <div class="prose fade-up">
${sec.parrafos.map((t) => `      <p>${t.includes('<a ') ? t : esc(t)}</p>`).join('\n')}
    </div>
  </div>
</section>`,
    )
    .join('\n');
  return (
    head({
      title: c.title,
      description,
      canonical: url,
      ogDescription: `Fibra óptica FTTH en ${c.nombre}: planes simétricos desde ${HOGAR[0].speed}, sin límite de datos e instalación gratuita.`,
      jsonld,
    }) +
    navbar('wa-cobertura', 'click_whatsapp_internet', 'WhatsApp').replace('<a href="/cobertura/" class="navbar-back">← Ver todas las zonas</a>', '<a href="/cobertura/" class="navbar-back">← Ver todas las zonas</a>') +
    `
<!-- HERO -->
<section class="hero section-deep" id="inicio">
  <div class="hero-bg" style="background:radial-gradient(ellipse 70% 60% at 50% 0%,rgba(34,211,238,.11) 0%,transparent 70%),radial-gradient(ellipse 40% 40% at 80% 80%,rgba(59,130,246,.07) 0%,transparent 60%);" aria-hidden="true"></div>
  <div class="container hero-content">
    ${breadcrumbHtml(crumbs)}
    <div class="fade-up">
      <span class="chip">✦ ${esc(c.chip)}</span>
    </div>
    <h1 class="fade-up">
      ${esc(c.h1a)}<br>
      <span class="accent">${esc(c.h1b)}</span>
    </h1>
    <p class="hero-sub fade-up">${esc(c.sub)}</p>
    <div class="hero-ctas fade-up">
      <a href="${waUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-wa" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura
      </a>
      <a href="#planes" class="btn-secondary">Ver planes →</a>
    </div>
  </div>
</section>
${secciones}

<!-- BARRIOS -->
<section class="section-navy" id="barrios">
  <div class="container">
    <div class="coverage-grid fade-up">
      <div class="coverage-card">
        <div class="coverage-title">${pinSvg}${esc(c.barriosTitulo)}</div>
        <ul class="coverage-list">${c.barrios.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>
    </div>
  </div>
</section>

<!-- PLANES -->
<section class="section-dark" id="planes">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Planes para hogar</span>
      <h2>${esc(c.planesTitulo)}</h2>
    </div>
    <div id="planes-hogar">
    ${plansStatic(prefix)}
    </div>
    <p class="plans-note">Precios en pesos argentinos con IVA 21% incluido. ¿Querés TV? Mirá los <a href="/planes/" class="accent-link">planes con GigaredPlay y DGO</a>.</p>
  </div>
</section>
` +
    faqHtml(faq, `Preguntas sobre internet en ${c.nombre}`, 'section-navy') +
    `
<!-- WA COBERTURA -->
<section class="section-dark" id="wa-cobertura">
  <div class="container">
    <div class="wa-section fade-up">
      <h2>¿Newfix llega a tu dirección en ${esc(c.nombre)}?</h2>
      <p>Mandanos calle y altura por WhatsApp y te respondemos.</p>
      <a href="${waUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-wa btn-wa-lg" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura por WhatsApp
      </a>
      <p style="margin-top:14px;font-size:0.85rem;color:rgba(241,245,249,.45);">Más zonas: <a href="/cobertura/" class="accent-link">todas las localidades</a> · <a href="/internet-florencio-varela/" class="accent-link">Florencio Varela</a> · <a href="/internet-empresas-florencio-varela/" class="accent-link">empresas</a></p>
    </div>
  </div>
</section>
` +
    footer(waMsg, 'click_whatsapp_internet') +
    scripts({ renderPlans: { prefix } })
  );
}

function pageCobertura() {
  const url = `${SITE}/cobertura/`;
  const crumbs = [
    ['Inicio', '/'],
    ['Cobertura', '/cobertura/'],
  ];
  const nombres = zonas.map((z) => z.nombre);
  const faq = [
    {
      q: '¿Newfix llega a Florencio Varela?',
      a: `Sí. Newfix es de Florencio Varela y tiene su oficina en ${CONTACT.address.split(',')[0]}. Los barrios de referencia con red son ${listaY(bySlug['florencio-varela'].barrios)}; la cobertura final se confirma por dirección.`,
    },
    {
      q: '¿Newfix llega a La Capilla, Ingeniero Allan, Bosques o Zeballos?',
      a: 'Son localidades de nuestra zona de cobertura, y también Villa Vatteone, Santa Rosa, Gobernador Costa y Villa Brown. Como la red se extiende por tramos, escribinos con tu dirección exacta y te confirmamos si llega a tu casa o comercio.',
    },
    {
      q: '¿Newfix llega a Almirante Brown?',
      a: `Sí, a los barrios ${listaY(bySlug['almirante-brown'].barrios)}. Si tu barrio es otro, consultanos igual con tu dirección.`,
    },
    { q: '¿Newfix llega a Berazategui?', a: 'Hoy, a la zona de El Pato. Para otros sectores de Berazategui, consultá tu dirección por WhatsApp y te respondemos.' },
    { q: '¿Newfix llega a Don Orione?', a: 'Sí, Don Orione figura entre las localidades con red. Mandanos tu dirección completa por WhatsApp para confirmar que llega a tu domicilio.' },
    {
      q: '¿Cómo sé si hay cobertura en mi dirección?',
      a: `Escribinos por WhatsApp al ${CONTACT.phone} con tu localidad, calle y altura. Verificamos la disponibilidad sin cargo y sin compromiso.`,
    },
    {
      q: '¿Cuánto cuesta el internet por fibra óptica?',
      a: `Los planes de solo internet son: ${HOGAR.map((p) => `${p.speed} a ${p.price} por mes`).join(', ')} (precios con IVA incluido). Todos son simétricos y sin límite de datos.`,
    },
    { q: '¿La instalación tiene costo?', a: 'No. La instalación es gratuita y el router WiFi se entrega en comodato por prestación de servicio.' },
    {
      q: '¿Newfix ofrece internet dedicado para empresas en estas zonas?',
      a: 'Sí. El servicio dedicado para empresas llega a toda la Zona Sur del GBA, incluidas todas las zonas listadas en esta página, y se cotiza según la dirección y el tipo de uso. Mirá la página de internet para empresas o escribinos por WhatsApp.',
    },
  ];
  const jsonld = [
    orgNode([...PARTIDOS, ...zonas.map(placeOf)], 'Proveedor local de internet por fibra óptica FTTH en Florencio Varela, Almirante Brown y Berazategui.'),
    faqNode(faq),
    breadcrumbNode(crumbs.map(([n, h]) => [n, SITE + h])),
  ];
  const indice = zonas.map((z) => `<a href="#${z.slug}">${esc(z.etiqueta || z.nombre)}</a>`).join('\n        ');
  const waMsg = 'Hola! Quiero consultar cobertura de fibra en mi dirección: ';
  const prefix = 'Hola Newfix 👋 Quiero consultar cobertura para el plan de internet ';

  return (
    head({
      title: 'Cobertura de Fibra Óptica en Florencio Varela, Almirante Brown y Berazategui | Newfix',
      description: `Zonas de cobertura de Newfix: fibra óptica en Florencio Varela, La Capilla, Ingeniero Allan, Bosques, Zeballos, Almirante Brown, Berazategui y más. Consultá tu dirección por WhatsApp.`,
      canonical: url,
      ogTitle: 'Zonas de cobertura de Newfix | Fibra óptica en Florencio Varela y zona sur',
      jsonld,
    }) +
    navbar('wa-cobertura', 'click_whatsapp_internet', 'WhatsApp').replace('<a href="/cobertura/" class="navbar-back">← Ver todas las zonas</a>', '<a href="/" class="navbar-back">← Volver al sitio</a>') +
    `
<!-- HERO -->
<section class="hero section-deep" id="inicio">
  <div class="hero-bg" style="background:radial-gradient(ellipse 70% 60% at 50% 0%,rgba(34,211,238,.11) 0%,transparent 70%),radial-gradient(ellipse 40% 40% at 80% 80%,rgba(59,130,246,.07) 0%,transparent 60%);" aria-hidden="true"></div>
  <div class="container hero-content">
    ${breadcrumbHtml(crumbs)}
    <div class="fade-up">
      <span class="chip">✦ ${zonas.length} localidades · Fibra Óptica FTTH</span>
    </div>
    <h1 class="fade-up">
      Zonas de cobertura de Newfix: <span class="accent">internet por fibra óptica en Florencio Varela, Almirante Brown y Berazategui</span>
    </h1>
    <p class="hero-sub fade-up">Fibra simétrica, sin límite de datos e instalación gratuita. Buscá tu localidad en el índice o mandanos tu dirección y la verificamos.</p>
    <div class="hero-ctas fade-up">
      <a href="${waUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-wa" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar mi dirección
      </a>
      <a href="#planes" class="btn-secondary">Ver planes →</a>
    </div>
  </div>
</section>

<!-- INDICE -->
<section class="section-dark" id="indice" style="padding-bottom:24px;">
  <div class="container">
    <div class="section-header fade-up">
      <h2>Elegí tu localidad</h2>
    </div>
    <nav aria-label="Índice de localidades" class="fade-up">
      <div class="zone-links">
        ${indice}
      </div>
    </nav>
  </div>
</section>
${zonas.map(zonaSection).join('\n')}

<!-- EMPRESAS -->
<section class="section-dark" id="empresas">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Para empresas y comercios</span>
      <h2>Internet dedicado para empresas en todas las zonas</h2>
    </div>
    <div class="prose fade-up">
      <p>Si tenés un comercio, una PyME o una empresa, la conectividad empresarial (fibra simétrica con IP pública disponible, soporte prioritario y atención personalizada) se cotiza en todas las zonas listadas en esta página, y el servicio dedicado para empresas llega a toda la Zona Sur del GBA. Mandanos la dirección y el tipo de uso y analizamos tu caso.</p>
      <p style="margin-top:20px;"><a href="/internet-empresas-florencio-varela/" class="btn-secondary">Ver internet para empresas →</a></p>
    </div>
  </div>
</section>

<!-- PLANES -->
<section class="section-navy" id="planes">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Planes para hogar</span>
      <h2>Planes de fibra óptica Newfix</h2>
      <p>Velocidad simétrica, sin límite de datos e instalación gratuita en todas las zonas con cobertura.</p>
    </div>
    <div id="planes-hogar">
    ${plansStatic(prefix)}
    </div>
  </div>
</section>
` +
    faqHtml(faq, 'Preguntas sobre la cobertura de Newfix') +
    `
<!-- WA COBERTURA -->
<section class="section-navy" id="wa-cobertura">
  <div class="container">
    <div class="wa-section fade-up">
      <h2>¿No ves tu barrio en la lista?</h2>
      <p>Mandanos tu dirección por WhatsApp y verificamos disponibilidad. La red sigue creciendo.</p>
      <a href="${waUrl(waMsg)}"
         target="_blank" rel="noopener noreferrer"
         class="btn-wa btn-wa-lg" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura por WhatsApp
      </a>
    </div>
  </div>
</section>
` +
    footer(waMsg, 'click_whatsapp_internet') +
    scripts({ renderPlans: { prefix } })
  );
}

// ── Sitemap y llms.txt ───────────────────────────────────────────────
function sitemap() {
  const urls = [
    ['/', 'weekly', '1.0'],
    ['/internet-florencio-varela/', 'monthly', '0.9'],
    ['/internet-almirante-brown/', 'monthly', '0.8'],
    ['/internet-berazategui/', 'monthly', '0.8'],
    ['/planes/', 'monthly', '0.9'],
    ['/cobertura/', 'monthly', '0.9'],
    ['/internet-tv-florencio-varela/', 'monthly', '0.8'],
    ['/internet-empresas-florencio-varela/', 'monthly', '0.7'],
    ['/canales.html', 'monthly', '0.5'],
  ];
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(([p, f, pr]) => `  <url>\n    <loc>${SITE}${p}</loc>\n    <changefreq>${f}</changefreq>\n    <priority>${pr}</priority>\n  </url>`).join('\n') +
    '\n</urlset>\n'
  );
}

function llms() {
  const cov = DATA.coverage;
  const plan = (p) => `- ${p.name}: ${p.speed} simétricos, ${p.price}/mes con IVA (${p.sinIva} sin impuestos), router ${p.router}${p.tvBadge ? `, incluye ${p.tvBadge}` : ''}.`;
  const dgo = DATA.dgo.tabs
    .filter((t) => t.key !== 'futbol')
    .map((t) => `- Internet + DGO ${t.label} (${t.desc}): ${DATA.dgo.plans[t.key].map((p) => `${p.speed} ${p.price}`).join(' · ')}.`);
  return `# Newfix

> Newfix es un proveedor local de internet por fibra óptica FTTH (fibra hasta el hogar) con oficina en Florencio Varela, Buenos Aires, Argentina. Brinda planes simétricos sin límite de datos para hogares, internet + TV (GigaredPlay y DGO) y soluciones para empresas e ISPs en Florencio Varela y toda la Zona Sur del GBA (el internet para hogares llega a las zonas listadas abajo).

## Zonas de cobertura
- Florencio Varela (barrios): ${cov.florencioVarela.join(', ')}.
- Almirante Brown (barrios): ${cov.almiranteBrown.join(', ')}.
- Berazategui: ${cov.berazategui.join(', ')}.
- La cobertura se confirma por dirección exacta, por WhatsApp.
- Todas las localidades están en una sola página, ${SITE}/cobertura/: ${listaY(zonas.map((z) => z.nombre))}.

## Planes de internet (hogar)
${HOGAR.map(plan).join('\n')}
- Todos los planes: velocidad simétrica, sin límite de datos, router WiFi en comodato e instalación gratuita.

## Internet + TV GigaredPlay
${DATA.plans.tv.map(plan).join('\n')}
${DATA.plans.tvFutbol.map(plan).join('\n')}

## Internet + DGO
${dgo.join('\n')}

## Empresas e ISPs
- Fibra óptica FTTH simétrica con IP pública, soporte prioritario y atención personalizada para comercios, PyMEs y empresas.
- Servicio con SLA para empresas.
- El servicio dedicado para empresas llega a toda la Zona Sur del GBA (por ejemplo Florencio Varela, Almirante Brown y Berazategui) y se cotiza según la dirección y el tipo de uso.
- Soluciones inalámbricas y enlaces dedicados para ISPs y proveedores de la zona sur del Gran Buenos Aires.

## Contacto
- WhatsApp: ${CONTACT.phone} (https://wa.me/${WA})
- Email: ${CONTACT.email}
- Oficina: ${CONTACT.address}
- Atención por WhatsApp: lunes a viernes de 9 a 17 hs, sábados de 9 a 13 hs.
- Oficina: lunes a viernes de 9 a 13 y de 14 a 16 hs, sábados de 9 a 13 hs.
- Portal de clientes: https://clientes.newfix.net/

## Páginas principales
- Inicio: ${SITE}/
- Planes de internet y TV: ${SITE}/planes/
- Zonas de cobertura: ${SITE}/cobertura/
- Internet por fibra óptica en Florencio Varela: ${SITE}/internet-florencio-varela/
- Internet por fibra óptica en Almirante Brown (Barrio Luján, Santa Inés, La 160): ${SITE}/internet-almirante-brown/
- Internet por fibra óptica en Berazategui (El Pato): ${SITE}/internet-berazategui/
- Internet + TV en Florencio Varela: ${SITE}/internet-tv-florencio-varela/
- Internet para empresas en Florencio Varela: ${SITE}/internet-empresas-florencio-varela/
- Grilla de canales: ${SITE}/canales.html
`;
}

// ── Bloques en landings existentes ───────────────────────────────────
function zonasLinksBlock(kind) {
  const otras = zonas.filter((z) => z.slug !== 'florencio-varela');
  return `<!-- zonas-links:start (generado por scripts/generar-zonas.mjs) -->
    <div class="fade-up" style="text-align:center;margin-top:28px;">
      <p style="color:var(--text-muted);font-size:15px;">${kind === 'dedicado' ? 'Internet para empresas, con cotización en otras zonas:' : 'También llegamos a otras localidades:'}</p>
      <div class="zone-links">
        ${otras.map((z) => `<a href="${z.slug === 'almirante-brown' || z.slug === 'berazategui' ? z.pagina : '/cobertura/#' + z.slug}">${kind === 'dedicado' ? 'Empresas en ' : 'Internet en '}${esc(z.nombre)}</a>`).join('\n        ')}
        <a href="/cobertura/">Ver todas las zonas →</a>
      </div>
    </div>
    <!-- zonas-links:end -->`;
}

function replaceBlock(html, name, block, file) {
  const re = new RegExp(`<!-- ${name}:start[\\s\\S]*?<!-- ${name}:end -->`);
  if (!re.test(html)) throw new Error(`Falta el bloque <!-- ${name}:start/end --> en ${file}`);
  return html.replace(re, block);
}

// ── Escritura ────────────────────────────────────────────────────────
function write(rel, content) {
  const file = path.join(PUB, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return rel;
}

const written = [];
written.push(write('cobertura/index.html', pageCobertura()));
for (const k of Object.keys(paginas)) written.push(write(`${paginas[k].path.slice(1)}index.html`, pageZona(k)));
written.push(write('sitemap.xml', sitemap()));
written.push(write('llms.txt', llms()));

const existing = {
  'internet-florencio-varela/index.html': 'hogar',
  'internet-tv-florencio-varela/index.html': null,
  'internet-empresas-florencio-varela/index.html': 'dedicado',
  'planes/index.html': null,
};
for (const [rel, kind] of Object.entries(existing)) {
  const file = path.join(PUB, rel);
  let html = fs.readFileSync(file, 'utf8');
  html = replaceBlock(html, 'footer-nav', FOOTER_NAV, rel);
  if (kind) html = replaceBlock(html, 'zonas-links', zonasLinksBlock(kind), rel);
  fs.writeFileSync(file, html);
  written.push(rel + ' (bloques)');
}

console.log(`Generados/actualizados ${written.length} archivos:\n  ` + written.join('\n  '));
