#!/usr/bin/env node
/**
 * Genera las páginas estáticas por localidad de newfix.net.
 *
 * Lee:
 *   - src/data/zonas.json          (localidades, barrios, vecinas, textos propios)
 *   - public/data/newfix-plans.js  (planes, precios y contacto: fuente única)
 *
 * Escribe:
 *   - public/internet-<slug>/index.html           (hogar)
 *   - public/internet-dedicado-<slug>/index.html  (dedicado / empresas)
 *   - public/cobertura/index.html                 (índice de localidades)
 *   - public/sitemap.xml
 *   - public/llms.txt
 *   - el bloque <!-- footer-nav --> y <!-- zonas-links --> de las landings existentes
 *
 * Uso: npm run generar:zonas   (o: node scripts/generar-zonas.mjs)
 * Si cambian precios en newfix-plans.js, volver a correrlo para actualizar el HTML estático
 * (las páginas igual vuelven a dibujar los planes con JS al cargar).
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
const { zonas } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/zonas.json'), 'utf8'));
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
const hogarPath = (z) => z.hogarPath || `/internet-${z.slug}/`;
const dedicadoPath = (z) => z.dedicadoPath || `/internet-dedicado-${z.slug}/`;
const lugar = (z) => (z.esPartido || z.partido === z.nombre ? `partido de ${z.partido}` : `${z.nombre}, partido de ${z.partido}`);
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
const placeOf = (z) =>
  z.esPartido
    ? { '@type': 'AdministrativeArea', name: `${z.nombre}, Buenos Aires, Argentina` }
    : { '@type': 'Place', name: `${z.nombre}, ${z.partido}, Buenos Aires, Argentina` };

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
  <meta property="og:image" content="${SITE}/newfix-logo.webp" />
  <meta property="og:site_name" content="Newfix" />
  <meta property="og:locale" content="es_AR" />
  <meta name="twitter:card" content="summary" />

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
    <p class="footer-contact">Newfix · ${esc(CONTACT.address)} · WhatsApp <a href="https://wa.me/${WA}">${esc(CONTACT.phone)}</a> · <a href="mailto:${CONTACT.email}">${CONTACT.email}</a></p>
    <!-- footer-nav:end -->`;

function footer(waMsg, event) {
  return `
<!-- FOOTER -->
<footer>
  <div class="container">
    ${FOOTER_NAV}
    <img class="footer-logo" src="/newfix-logo.webp" alt="NewFix Logo" loading="lazy" width="120" height="40" />
    <p class="footer-copy">&copy; ${new Date().getFullYear()} NewFix. Todos los derechos reservados.</p>
    <img class="footer-afip" src="http://www.afip.gob.ar/images/f960/DATAWEB.jpg" alt="Data Fiscal AFIP" loading="lazy" width="60" />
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

function zoneLinks(slugs, kind) {
  return slugs
    .map((s) => bySlug[s])
    .filter(Boolean)
    .map((v) => `<a href="${kind === 'dedicado' ? dedicadoPath(v) : hogarPath(v)}">${kind === 'dedicado' ? 'Empresas en ' : 'Internet en '}${esc(v.nombre)}</a>`)
    .join('\n        ');
}

const todoComments = (z) => (z.todo || []).map((t) => `<!-- TODO Fede: ${t} -->`).join('\n');

// ── Página hogar ─────────────────────────────────────────────────────
function pageHogar(z) {
  const url = SITE + hogarPath(z);
  const title = `Internet por Fibra Óptica en ${z.nombre} | Newfix`;
  const barriosTxt = z.barrios.length && !(z.barrios.length === 1 && z.barrios[0] === z.nombre) ? ` (${listaY(z.barrios)})` : '';
  const description = `Internet por fibra óptica en ${z.nombre}${barriosTxt}, ${z.esPartido ? 'zona sur del GBA' : `partido de ${z.partido}`}. Planes simétricos de ${velocidades}, sin límite de datos e instalación gratuita.`;
  const waMsg = `Hola Newfix 👋 Quiero consultar cobertura de fibra óptica en ${z.nombre}. Mi dirección es: `;
  const prefix = `Hola Newfix 👋 Quiero consultar cobertura en ${z.nombre} para el plan de internet `;
  const faq = [
    ...z.faq,
    {
      q: `¿Cómo sé si hay cobertura de Newfix en mi casa de ${z.nombre}?`,
      a: `Mandanos tu dirección de ${z.nombre} por WhatsApp al ${CONTACT.phone} y verificamos la disponibilidad. La consulta es sin cargo y sin compromiso.`,
    },
    {
      q: `¿Cuánto cuesta internet por fibra óptica en ${z.nombre}?`,
      a: `Los planes de solo internet son: ${HOGAR.map((p) => `${p.speed} a ${p.price} por mes`).join(', ')} (precios con IVA incluido). Todos son simétricos y sin límite de datos.`,
    },
    { q: '¿La instalación tiene costo?', a: 'No. La instalación es gratuita y el router WiFi se entrega en comodato por prestación de servicio.' },
  ];
  const crumbs = [
    ['Inicio', '/'],
    ['Cobertura', '/cobertura/'],
    [z.nombre, hogarPath(z)],
  ];
  const jsonld = [
    orgNode(placeOf(z), `Proveedor local de internet por fibra óptica FTTH con servicio en ${lugar(z)}.`),
    {
      '@type': 'Service',
      '@id': `${url}#servicio`,
      serviceType: 'Internet por fibra óptica',
      name: `Internet por fibra óptica en ${z.nombre}`,
      url,
      provider: { '@id': ORG_ID },
      areaServed: placeOf(z),
    },
    faqNode(faq),
    breadcrumbNode(crumbs.map(([n, h]) => [n, SITE + h])),
  ];
  const barriosBlock = z.barrios.length
    ? `
    <div class="coverage-grid fade-up" style="margin-bottom:28px;">
      <div class="coverage-card">
        <div class="coverage-title"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(z.nombre)}: zonas de referencia</div>
        <ul class="coverage-list">${z.barrios.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>
    </div>`
    : '';
  const extraBerazategui =
    z.slug === 'berazategui'
      ? `\n      <p>¿Estás en El Pato? Mirá la página de <a href="${hogarPath(bySlug['el-pato'])}">internet por fibra óptica en El Pato</a>, con los planes y preguntas de esa localidad.</p>`
      : '';

  return (
    head({
      title,
      description,
      canonical: url,
      ogDescription: `Fibra óptica FTTH en ${z.nombre}: planes simétricos desde ${HOGAR[0].speed}, sin límite de datos e instalación gratuita.`,
      jsonld,
    }) +
    `${todoComments(z)}` +
    navbar('wa-cobertura', 'click_whatsapp_internet', 'Consultar cobertura') +
    `
<!-- HERO -->
<section class="hero section-deep" id="inicio">
  <div class="hero-bg" style="background:radial-gradient(ellipse 70% 60% at 50% 0%,rgba(34,211,238,.11) 0%,transparent 70%),radial-gradient(ellipse 40% 40% at 80% 80%,rgba(59,130,246,.07) 0%,transparent 60%);" aria-hidden="true"></div>
  <div class="container hero-content">
    ${breadcrumbHtml(crumbs)}
    <div class="fade-up">
      <span class="chip">✦ ${esc(z.nombre)} · Fibra Óptica FTTH</span>
    </div>
    <h1 class="fade-up">
      Internet por fibra óptica<br>
      <span class="accent">en ${esc(z.nombre)}</span>
    </h1>
    <p class="hero-sub fade-up">Fibra hasta tu casa en ${esc(lugar(z))}. Simétrica, sin límite de datos y con soporte técnico de la zona.</p>
    <div class="hero-ctas fade-up">
      <a href="#wa-cobertura" class="btn-wa" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura
      </a>
      <a href="#planes" class="btn-secondary">Ver planes →</a>
    </div>
  </div>
</section>

<!-- SOBRE LA ZONA -->
<section class="section-dark" id="zona">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Internet en ${esc(z.nombre)}</span>
      <h2>Fibra óptica hasta tu casa en ${esc(z.nombre)}</h2>
    </div>
    <div class="prose fade-up">
${[...z.intro, ...z.hogar].map((p) => `      <p>${esc(p)}</p>`).join('\n')}${extraBerazategui}
    </div>
  </div>
</section>

<!-- PLANES -->
<section class="section-navy" id="planes">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Planes para hogar</span>
      <h2>Planes de fibra óptica en ${esc(z.nombre)}</h2>
      <p>Velocidad simétrica, sin límite de datos e instalación gratuita.</p>
    </div>
    <div id="planes-hogar">
    ${plansStatic(prefix)}
    </div>
    <p class="plans-note">Precios en pesos argentinos con IVA 21% incluido. Todos los planes son simétricos y sin límite de datos. ¿Querés TV? Mirá los <a href="/planes/" class="accent-link">planes con GigaredPlay y DGO</a>.</p>
  </div>
</section>

<!-- COBERTURA -->
<section class="section-dark" id="cobertura">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Zona de cobertura</span>
      <h2>Cobertura en ${esc(z.nombre)} y alrededores</h2>
      <p>La disponibilidad se confirma por dirección exacta. Si tu calle no figura, consultanos igual: la red sigue creciendo.</p>
    </div>${barriosBlock}
    <div class="fade-up" style="text-align:center;">
      <p style="color:var(--text-muted);font-size:15px;">Zonas cercanas con servicio Newfix:</p>
      <div class="zone-links">
        ${zoneLinks(z.vecinas, 'hogar')}
        <a href="/cobertura/">Ver todas las zonas →</a>
      </div>
    </div>
  </div>
</section>

<!-- WA COBERTURA -->
<section class="section-navy" id="wa-cobertura">
  <div class="container">
    <div class="wa-section fade-up">
      <h2>¿Newfix llega a tu casa en ${esc(z.nombre)}?</h2>
      <p>Mandanos tu dirección por WhatsApp y verificamos disponibilidad en tu cuadra.</p>
      <a href="${waUrl(waMsg)}"
         target="_blank" rel="noopener noreferrer"
         class="btn-wa btn-wa-lg" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura por WhatsApp
      </a>
      <div class="wa-contact-info">
        <p style="margin-top:6px;font-size:0.85rem;color:rgba(241,245,249,.45);">WhatsApp: Lun–Vie 9 a 17 hs · Sáb 9 a 13 hs · Oficina: ${esc(CONTACT.address)}</p>
      </div>
    </div>
  </div>
</section>
` +
    faqHtml(faq, `Preguntas sobre internet en ${z.nombre}`) +
    `
<!-- OTRAS PÁGINAS -->
<section class="section-navy" id="otros">
  <div class="container">
    <div class="section-header fade-up" style="margin-bottom:32px;">
      <span class="chip">✦ También de Newfix</span>
      <h2 style="font-size:clamp(20px,3vw,28px);">Más servicios en ${esc(z.nombre)}</h2>
    </div>
    <div class="xlinks fade-up">
      <a href="${dedicadoPath(z)}" class="xlink-card">
        <div class="xlink-emoji">🏢</div>
        <div class="xlink-title">Internet dedicado para empresas</div>
        <div class="xlink-desc">Fibra simétrica, IP pública y soporte prioritario para comercios y empresas de ${esc(z.nombre)}.</div>
        <div class="xlink-arrow">Pedir cotización →</div>
      </a>
      <a href="/internet-tv-florencio-varela/" class="xlink-card">
        <div class="xlink-emoji">📺</div>
        <div class="xlink-title">Internet + TV</div>
        <div class="xlink-desc">Fibra óptica + GigaredPlay. Más de 80 canales en vivo, sin antena ni decodificador.</div>
        <div class="xlink-arrow">Ver planes →</div>
      </a>
    </div>
  </div>
</section>

<!-- CTA FINAL -->
<section class="section-deep" id="cta-final">
  <div class="container">
    <div class="cta-final fade-up">
      <span class="chip">✦ Estamos cerca</span>
      <h2>Fibra Newfix en ${esc(z.nombre)}</h2>
      <p>Consultanos por WhatsApp y verificamos cobertura en tu domicilio.</p>
      <a href="${waUrl(waMsg)}"
         target="_blank" rel="noopener noreferrer"
         class="btn-wa btn-wa-lg" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar cobertura
      </a>
    </div>
  </div>
</section>
` +
    footer(waMsg, 'click_whatsapp_internet') +
    scripts({ renderPlans: { prefix } })
  );
}

// ── Página dedicado / empresas ───────────────────────────────────────
function pageDedicado(z) {
  const url = SITE + dedicadoPath(z);
  const title = `Internet Dedicado y Enlaces para Empresas en ${z.nombre} | Newfix`;
  const description = `Internet dedicado para empresas en ${z.nombre}: fibra óptica simétrica, IP pública, enlaces dedicados y soporte prioritario para comercios, PyMEs e ISPs. Pedí tu cotización.`;
  const cotizacion = `Hola Newfix 👋 Quiero pedir una cotización de internet dedicado para mi empresa en ${z.nombre}. Dirección y tipo de uso: `;
  const msgPyme = `Hola Newfix 👋 Quiero consultar internet para mi comercio o PyME en ${z.nombre}.`;
  const msgIsp = `Hola Newfix 👋 Quiero consultar soluciones para ISP o enlace dedicado en ${z.nombre}.`;
  const faq = [
    {
      q: `¿Newfix ofrece internet dedicado para empresas en ${z.nombre}?`,
      a: `Sí. En ${z.nombre} ofrecemos planes corporativos por fibra óptica con IP pública, soporte prioritario y atención personalizada para comercios, PyMEs, empresas e ISPs. La factibilidad se confirma por dirección.`,
    },
    {
      q: '¿Los planes empresariales incluyen IP pública?',
      a: 'Sí. Los planes corporativos de Newfix incluyen IP pública, útil para acceso remoto a sistemas, videovigilancia y servidores. Consultanos para analizar los detalles técnicos según tu necesidad.',
    },
    {
      q: `¿Hay enlaces dedicados para ISPs en ${z.nombre}?`,
      a: 'Newfix ofrece soluciones inalámbricas y enlaces dedicados para ISPs y proveedores que operan en la zona sur del Gran Buenos Aires. Escribinos con la ubicación y analizamos tu caso.',
    },
    {
      q: `¿Cómo pido una cotización para mi empresa en ${z.nombre}?`,
      a: `Escribinos por WhatsApp al ${CONTACT.phone} o a ${CONTACT.email} con la dirección en ${z.nombre} y el tipo de uso. Analizamos tu caso y te presentamos las opciones disponibles.`,
    },
  ];
  const crumbs = [
    ['Inicio', '/'],
    ['Cobertura', '/cobertura/'],
    [`Empresas en ${z.nombre}`, dedicadoPath(z)],
  ];
  const jsonld = [
    orgNode(placeOf(z), `Proveedor local de internet por fibra óptica, IP pública y enlaces dedicados para empresas en ${lugar(z)}.`),
    {
      '@type': 'Service',
      '@id': `${url}#servicio`,
      serviceType: 'Internet dedicado',
      name: `Internet dedicado para empresas en ${z.nombre}`,
      url,
      provider: { '@id': ORG_ID },
      areaServed: placeOf(z),
      audience: { '@type': 'BusinessAudience', name: 'Empresas, comercios, PyMEs e ISPs' },
    },
    faqNode(faq),
    breadcrumbNode(crumbs.map(([n, h]) => [n, SITE + h])),
  ];
  const parrafoZona = `Antes de cotizar verificamos la factibilidad técnica en la dirección exacta de tu empresa en ${z.nombre}.`;
  const bizCard = (titulo, icono, desc, feats, href, cls, ev, cta, extraCls = '') => `      <div class="biz-card${extraCls}">
        <div class="biz-card-header">
          <div class="biz-icon${extraCls ? ' biz-icon-isp' : ''}">${icono}</div>
          <div class="biz-card-title">${titulo}</div>
        </div>
        <p class="biz-card-desc">${desc}</p>
        <ul class="plan-features biz-features">
${feats.map((f) => `          <li>${CHECK}${f}</li>`).join('\n')}
        </ul>
        <a href="${href}"
           target="_blank" rel="noopener noreferrer"
           class="${cls} plan-btn" data-event="${ev}">
          ${cta}
        </a>
      </div>`;

  return (
    head({
      title,
      description,
      canonical: url,
      ogTitle: `Internet dedicado para empresas en ${z.nombre} | Newfix`,
      ogDescription: `Fibra óptica corporativa en ${z.nombre}: IP pública, enlaces dedicados y soporte prioritario.`,
      jsonld,
    }) +
    `${todoComments(z)}
<!-- TODO Fede: el sitio no publica SLA, ancho de banda garantizado ni tiempos de respuesta para empresas. Si existen, sumarlos acá (beneficios y FAQ). -->` +
    navbar('wa-empresas', 'click_whatsapp_empresas', 'Pedí tu cotización') +
    `
<!-- HERO -->
<section class="hero section-deep" id="inicio">
  <div class="hero-bg" style="background:radial-gradient(ellipse 70% 60% at 50% 0%,rgba(34,211,238,.09) 0%,transparent 70%),radial-gradient(ellipse 40% 40% at 80% 80%,rgba(99,102,241,.07) 0%,transparent 60%);" aria-hidden="true"></div>
  <div class="container hero-content">
    ${breadcrumbHtml(crumbs)}
    <div class="fade-up">
      <span class="chip">✦ ${esc(z.nombre)} · Soluciones Corporativas</span>
    </div>
    <h1 class="fade-up">
      Internet dedicado para empresas<br>
      <span class="accent">en ${esc(z.nombre)}</span>
    </h1>
    <p class="hero-sub fade-up">Fibra óptica simétrica, IP pública y soporte prioritario para comercios, PyMEs, empresas e ISPs de ${esc(z.nombre)}.</p>
    <div class="hero-ctas fade-up">
      <a href="${waUrl(cotizacion)}" target="_blank" rel="noopener noreferrer" class="btn-wa" data-event="click_whatsapp_empresas">
        ${waSvg()}
        Pedí tu cotización
      </a>
      <a href="#soluciones" class="btn-secondary">Ver soluciones →</a>
    </div>
  </div>
</section>

<!-- SOBRE LA ZONA -->
<section class="section-dark" id="zona">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Conectividad para empresas</span>
      <h2>Internet empresarial en ${esc(z.nombre)}</h2>
    </div>
    <div class="prose fade-up">
${[z.intro[0], ...z.empresas, parrafoZona].map((p) => `      <p>${esc(p)}</p>`).join('\n')}
    </div>
  </div>
</section>

<!-- SOLUCIONES -->
<section class="section-navy" id="soluciones">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Para empresas y comercios</span>
      <h2>Soluciones para tu empresa en ${esc(z.nombre)}</h2>
      <p>Conexión estable, simétrica y con soporte técnico local.</p>
    </div>
    <div class="biz-grid fade-up">
${bizCard(
  'Comercios y PyMEs',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
  `Fibra óptica para locales, oficinas y pequeñas empresas de ${esc(z.nombre)}. Conexión estable para sistemas de gestión, terminales de pago, videovigilancia y teletrabajo.`,
  ['Fibra óptica FTTH simétrica', 'IP pública disponible', 'Soporte prioritario', 'Atención personalizada', 'Instalación gratuita'],
  waUrl(msgPyme),
  'btn-primary',
  'click_whatsapp_pyme',
  'Consultar para mi comercio',
)}
${bizCard(
  'ISPs y proveedores',
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  'Soluciones inalámbricas y enlaces dedicados para ISPs y proveedores que operan en la zona sur del Gran Buenos Aires. Conectividad mayorista con soporte técnico especializado.',
  ['Soluciones inalámbricas', 'Enlaces dedicados', 'Cobertura zona sur GBA', 'Soporte técnico especializado', 'Atención personalizada'],
  waUrl(msgIsp),
  'btn-secondary',
  'click_whatsapp_isp',
  'Consultar para ISP',
  ' biz-card-isp',
)}
    </div>
  </div>
</section>

<!-- BENEFICIOS -->
<section class="section-dark" id="beneficios">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Por qué Newfix para tu empresa</span>
      <h2>Lo que incluye la conectividad empresarial</h2>
    </div>
    <div class="benefits-grid">
      <div class="card benefit-item fade-up">
        <div class="benefit-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22" aria-hidden="true"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
        <div><div class="benefit-title">Velocidad simétrica</div><div class="benefit-text">Misma velocidad de subida y bajada. Clave para videoconferencias, servidores y backups.</div></div>
      </div>
      <div class="card benefit-item fade-up">
        <div class="benefit-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>
        <div><div class="benefit-title">IP pública</div><div class="benefit-text">Acceso remoto a sistemas, cámaras, servidores y servicios que necesitan una IP fija.</div></div>
      </div>
      <div class="card benefit-item fade-up">
        <div class="benefit-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <div><div class="benefit-title">Soporte prioritario</div><div class="benefit-text">Atención prioritaria para clientes empresariales, con técnicos que conocen la red de la zona.</div></div>
      </div>
      <div class="card benefit-item fade-up">
        <div class="benefit-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="22" height="22" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
        <div><div class="benefit-title">Sin límite de datos</div><div class="benefit-text">Consumo ilimitado todos los días, sin cargos adicionales por exceso.</div></div>
      </div>
    </div>
  </div>
</section>

<!-- WA CTA -->
<section class="section-navy" id="wa-empresas">
  <div class="container">
    <div class="wa-section fade-up">
      <h2>Pedí tu cotización en ${esc(z.nombre)}</h2>
      <p>Escribinos por WhatsApp con la dirección y el tipo de uso. Analizamos tu caso y te presentamos las opciones disponibles.</p>
      <a href="${waUrl(cotizacion)}"
         target="_blank" rel="noopener noreferrer"
         class="btn-wa btn-wa-lg" data-event="click_whatsapp_empresas">
        ${waSvg()}
        Pedí tu cotización
      </a>
      <div class="wa-contact-info">
        <p>O escribinos a <a href="mailto:${CONTACT.email}" class="accent-link">${CONTACT.email}</a></p>
        <p style="margin-top:6px;font-size:0.85rem;color:rgba(241,245,249,.45);">Lun–Vie 9 a 17 hs · Sáb 9 a 13 hs</p>
      </div>
    </div>
  </div>
</section>
` +
    faqHtml(faq, `Preguntas sobre internet para empresas en ${z.nombre}`, 'section-dark') +
    `
<!-- OTRAS ZONAS -->
<section class="section-navy" id="otros">
  <div class="container">
    <div class="section-header fade-up" style="margin-bottom:28px;">
      <span class="chip">✦ Zonas cercanas</span>
      <h2 style="font-size:clamp(20px,3vw,28px);">Internet para empresas cerca de ${esc(z.nombre)}</h2>
    </div>
    <div class="zone-links fade-up" style="margin-bottom:32px;">
        ${zoneLinks(z.vecinas, 'dedicado')}
        <a href="/cobertura/">Ver todas las zonas →</a>
    </div>
    <div class="xlinks fade-up">
      <a href="${hogarPath(z)}" class="xlink-card">
        <div class="xlink-emoji">🏠</div>
        <div class="xlink-title">Internet para tu casa en ${esc(z.nombre)}</div>
        <div class="xlink-desc">Planes de fibra óptica simétricos desde ${HOGAR[0].speed}, sin límite de datos e instalación gratuita.</div>
        <div class="xlink-arrow">Ver planes →</div>
      </a>
    </div>
  </div>
</section>
` +
    footer(cotizacion, 'click_whatsapp_empresas') +
    scripts()
  );
}

// ── Índice /cobertura/ ───────────────────────────────────────────────
function pageCobertura() {
  const url = `${SITE}/cobertura/`;
  const grupos = ['Florencio Varela', 'Almirante Brown', 'Berazategui'];
  const crumbs = [
    ['Inicio', '/'],
    ['Cobertura', '/cobertura/'],
  ];
  const cov = DATA.coverage;
  const jsonld = [
    orgNode(
      grupos.map((g) => ({ '@type': 'AdministrativeArea', name: `${g}, Buenos Aires, Argentina` })),
      'Proveedor local de internet por fibra óptica FTTH en Florencio Varela, Almirante Brown y Berazategui.',
    ),
    breadcrumbNode(crumbs.map(([n, h]) => [n, SITE + h])),
    {
      '@type': 'ItemList',
      name: 'Localidades con servicio Newfix',
      itemListElement: zonas.map((z, i) => ({ '@type': 'ListItem', position: i + 1, name: z.nombre, url: SITE + hogarPath(z) })),
    },
  ];
  const card = (z) => `      <div class="card">
        <div class="zone-row-title">${esc(z.nombreLargo || z.nombre)}</div>
        <div class="zone-row-partido">${z.esPartido ? 'Partido' : `Partido de ${esc(z.partido)}`}${z.barrios.length && z.slug !== 'florencio-varela' ? ` · ${esc(listaY(z.barrios))}` : ''}</div>
        <div class="zone-row-links">
          <a href="${hogarPath(z)}">Internet por fibra óptica en ${esc(z.nombre)} →</a>
          <a href="${dedicadoPath(z)}">Internet dedicado para empresas en ${esc(z.nombre)} →</a>
        </div>
      </div>`;
  const secciones = grupos
    .map((g, gi) => {
      const zs = zonas.filter((z) => z.partido === g);
      return `
<section class="${gi % 2 ? 'section-navy' : 'section-dark'}" id="${g.toLowerCase().replace(/ /g, '-')}">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Partido de ${esc(g)}</span>
      <h2>Internet por fibra óptica en ${esc(g)}</h2>
    </div>
    <div class="zone-table fade-up">
${zs.map(card).join('\n')}
    </div>
  </div>
</section>`;
    })
    .join('\n');
  const waMsg = 'Hola Newfix 👋 Quiero consultar cobertura de fibra óptica en mi domicilio. Mi dirección es: ';
  const covCard = (name, items, color) => `      <div class="coverage-card${color ? ' coverage-' + color : ''}">
        <div class="coverage-title"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>${esc(name)}</div>
        <ul class="coverage-list">${items.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      </div>`;

  return (
    head({
      title: 'Zonas de Cobertura de Fibra Óptica en Florencio Varela y Zona Sur | Newfix',
      description:
        'Zonas de cobertura de Newfix: internet por fibra óptica en Florencio Varela, Almirante Brown y Berazategui. Elegí tu localidad y consultá disponibilidad por WhatsApp.',
      canonical: url,
      ogTitle: 'Zonas de cobertura | Newfix',
      jsonld,
    }) +
    `<!-- TODO Fede: confirmar a qué localidad pertenece cada barrio de la lista "Barrios con red" para mostrarlos también en la página de cada localidad. -->` +
    navbar('wa-cobertura', 'click_whatsapp_internet', 'Consultar cobertura') +
    `
<!-- HERO -->
<section class="hero section-deep" id="inicio">
  <div class="hero-bg" style="background:radial-gradient(ellipse 70% 60% at 50% 0%,rgba(34,211,238,.11) 0%,transparent 70%),radial-gradient(ellipse 40% 40% at 80% 80%,rgba(59,130,246,.07) 0%,transparent 60%);" aria-hidden="true"></div>
  <div class="container hero-content">
    ${breadcrumbHtml(crumbs)}
    <div class="fade-up">
      <span class="chip">✦ Florencio Varela · Almirante Brown · Berazategui</span>
    </div>
    <h1 class="fade-up">
      Zonas de cobertura<br>
      <span class="accent">de Newfix</span>
    </h1>
    <p class="hero-sub fade-up">Internet por fibra óptica FTTH en ${zonas.length} localidades de la zona sur del Gran Buenos Aires. Elegí la tuya para ver planes, preguntas frecuentes y soluciones para empresas.</p>
    <div class="hero-ctas fade-up">
      <a href="#wa-cobertura" class="btn-wa" data-event="click_whatsapp_internet">
        ${waSvg()}
        Consultar mi dirección
      </a>
      <a href="/planes/" class="btn-secondary">Ver planes →</a>
    </div>
  </div>
</section>
${secciones}

<!-- BARRIOS -->
<section class="section-dark" id="barrios">
  <div class="container">
    <div class="section-header fade-up">
      <span class="chip">✦ Barrios con red</span>
      <h2>Barrios con red de fibra Newfix</h2>
      <p>Estos son los barrios que figuran hoy en nuestra zona de cobertura. La disponibilidad final se confirma por dirección.</p>
    </div>
    <div class="coverage-grid fade-up">
${covCard('Florencio Varela', cov.florencioVarela, '')}
${covCard('Almirante Brown', cov.almiranteBrown, 'blue')}
${covCard('Berazategui', cov.berazategui, 'white')}
    </div>
  </div>
</section>

<!-- WA COBERTURA -->
<section class="section-navy" id="wa-cobertura">
  <div class="container">
    <div class="wa-section fade-up">
      <h2>¿No encontrás tu barrio?</h2>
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
    scripts()
  );
}

// ── Sitemap y llms.txt ───────────────────────────────────────────────
function sitemap() {
  const urls = [
    ['/', 'weekly', '1.0'],
    ['/planes/', 'monthly', '0.9'],
    ['/cobertura/', 'monthly', '0.9'],
    ['/internet-tv-florencio-varela/', 'monthly', '0.8'],
    ['/canales.html', 'monthly', '0.5'],
  ];
  const seen = new Set(urls.map((u) => u[0]));
  for (const z of zonas) {
    for (const [p, prio] of [
      [hogarPath(z), z.slug === 'florencio-varela' ? '0.9' : '0.8'],
      [dedicadoPath(z), '0.7'],
    ]) {
      if (!seen.has(p)) {
        seen.add(p);
        urls.push([p, 'monthly', prio]);
      }
    }
  }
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

> Newfix es un proveedor local de internet por fibra óptica FTTH (fibra hasta el hogar) con oficina en Florencio Varela, Buenos Aires, Argentina. Brinda planes simétricos sin límite de datos para hogares, internet + TV (GigaredPlay y DGO) y soluciones para empresas e ISPs en Florencio Varela, Almirante Brown y Berazategui.

## Zonas de cobertura
- Florencio Varela (barrios): ${cov.florencioVarela.join(', ')}.
- Almirante Brown (barrios): ${cov.almiranteBrown.join(', ')}.
- Berazategui: ${cov.berazategui.join(', ')}.
- Localidades con página propia: ${zonas.map((z) => z.nombre).join(', ')}.
- La cobertura se confirma por dirección exacta, por WhatsApp.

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
- Internet + TV en Florencio Varela: ${SITE}/internet-tv-florencio-varela/
- Internet para empresas en Florencio Varela: ${SITE}/internet-empresas-florencio-varela/
- Grilla de canales: ${SITE}/canales.html

## Páginas por localidad
${zonas
  .map(
    (z) =>
      `- Internet por fibra óptica en ${z.nombre}: ${SITE}${hogarPath(z)}\n- Internet dedicado para empresas en ${z.nombre}: ${SITE}${dedicadoPath(z)}`,
  )
  .join('\n')}
`;
}

// ── Bloques en landings existentes ───────────────────────────────────
function zonasLinksBlock(kind) {
  const otras = zonas.filter((z) => z.slug !== 'florencio-varela');
  return `<!-- zonas-links:start (generado por scripts/generar-zonas.mjs) -->
    <div class="fade-up" style="text-align:center;margin-top:28px;">
      <p style="color:var(--text-muted);font-size:15px;">${kind === 'dedicado' ? 'Internet para empresas en otras zonas:' : 'También tenemos páginas para cada localidad:'}</p>
      <div class="zone-links">
        ${zoneLinks(otras.map((z) => z.slug), kind)}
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
for (const z of zonas) {
  if (!z.hogarPath) written.push(write(`internet-${z.slug}/index.html`, pageHogar(z)));
  if (!z.dedicadoPath) written.push(write(`internet-dedicado-${z.slug}/index.html`, pageDedicado(z)));
}
written.push(write('cobertura/index.html', pageCobertura()));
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
