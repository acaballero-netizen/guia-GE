/* ═══════════════════════════════════════════════════════════
   Guía de autoconstrucción · Guinea Ecuatorial
   Una sola página:
     PORTADA (siempre arriba, con las descargas)
     ─── línea roja ───
     ZONA DE LA GUÍA, con dos modos:
       · contexto → «Contexto y motivación» y el índice de capítulos centrado
       · capitulo → el índice se desplaza a la izquierda como menú y el texto aparece a la derecha
   Se pasa de un modo a otro sin recargar. Cada capítulo conserva su dirección:
     /guia-GE/cimentacion/                              → capítulo
     /guia-GE/cimentacion/#paso-5-esperas-verticales    → apartado
   Las páginas de cada carpeta y textos.js se generan con:
     node generar-paginas.mjs
   ═══════════════════════════════════════════════════════════ */

// Carpeta de los textos (.md) e imágenes, relativa a la raíz de la guía.
const CONTENIDO = '';

// ─── ESTRUCTURA DE LA GUÍA ────────────────────────────────
// slug = carpeta / dirección del capítulo · legacy = id antiguo (/guia-GE/#paso1)
// oculto = no aparece en el índice ni se genera página.
const STEPS = [
    // «Presentación» queda oculta: su contexto ya está en la zona de inicio
    { slug: 'presentacion',  legacy: 'intro', num: '',  label: 'Presentación', intro: true, oculto: true },
    { slug: 'pasos-previos', legacy: 'paso0', num: '1', label: 'Pasos previos',
      file: 'proyecto/docs/paso01_pasos_previos.md',
      subsections: ['Tipo de suelo', 'Limpieza y nivelación'] },
    { slug: 'fundamentos',   legacy: 'paso1', num: '2', label: 'Fundamentos',
      file: 'proyecto/docs/paso02_fundamentos.md',
      subsections: ['Replanteo', 'Excavación', 'Armado', 'Esperas', 'Hormigonado', 'Muro de bloque', 'Enfoscado'] },
    { slug: 'cerramiento',   legacy: 'paso2', num: '3', label: 'Cerramiento',
      file: 'proyecto/docs/paso03_cerramiento.md',
      subsections: ['Durmiente', 'Esquinas', 'Montantes', 'Zuncho superior', 'Cordón inferior', 'Tablas fachada'] },
    { slug: 'cubierta',      legacy: 'paso3', num: '4', label: 'Cubierta',
      file: 'proyecto/docs/paso04_cubierta.md',
      subsections: ['Cerchas', 'Forro cercha', 'Rastreles', 'Chapa'] },
    { slug: 'interiores',    legacy: 'paso4', num: '5', label: 'Interiores y acabados',
      file: 'proyecto/docs/paso05_interiores.md',
      subsections: ['Suelos', 'Falso techo', 'Carpinterías'] },
    { slug: 'mantenimiento', legacy: 'paso6', num: '6', label: 'Mantenimiento',
      file: 'proyecto/docs/paso06_mantenimiento.md',
      subsections: ['Cuándo revisar', 'Termitas y reparaciones'] },
    { slug: 'bibliografia',  legacy: 'bibliografia', num: '', label: 'Bibliografía y referencias',
      file: 'bibliografia.md', oculto: true }
];
const VISIBLES = STEPS.filter(s => !s.oculto);
const TITULO_GUIA = 'Guía de autoconstrucción Guinea Ecuatorial';

// ─── RUTAS ────────────────────────────────────────────────
// Abierta con doble clic (file://) no hay navegación sin recarga: cada enlace abre su página.
const LOCAL = location.protocol === 'file:';
const BASE = new URL(document.documentElement.dataset.raiz || '', location.href);   // raíz de la guía
const RUTA = new URL(CONTENIDO, BASE).href;                                          // textos e imágenes
const fin = LOCAL ? 'index.html' : '';
const urlInicio = () => BASE.href + fin;
const urlDe = s => BASE.href + s.slug + '/' + fin;

const SIN_MOVIMIENTO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const esperar = ms => new Promise(r => setTimeout(r, SIN_MOVIMIENTO ? 0 : ms));

let pasoActual = null;
let sidebarImagesData = [];

// ─── UTILIDADES ───────────────────────────────────────────

function slugify(text) {
    return String(text).toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-');
}

// Qué muestra una dirección: { step } para un capítulo, { step: null } para el contexto
function leerRuta(href) {
    const u = new URL(href, location.href);
    const rel = decodeURI(u.pathname).slice(decodeURI(BASE.pathname).length)
        .replace(/index\.html$/, '').replace(/\/$/, '');
    const step = rel ? STEPS.find(s => s.slug === rel) : null;
    return { step: step && !step.oculto ? step : null, hash: u.hash };
}

const modo = () => document.body.dataset.modo;
const zonaTop = () => document.getElementById('guia').getBoundingClientRect().top + window.scrollY;
const irAZona = () => window.scrollTo({ top: zonaTop(), behavior: 'instant' });

function irAlAncla(hash) {
    const el = hash && hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
    return !!el;
}

// ─── ÍNDICE (el mismo elemento en los dos modos) ──────────

function buildMenu() {
    document.getElementById('menu-lista').innerHTML =
        `<a class="menu-item menu-volver" data-nav href="${urlInicio()}">
            <span class="mi-num">←</span>
            <span class="mi-body"><span class="mi-label">Contexto y motivación</span></span>
         </a>` +
        VISIBLES.map(s => `
         <a class="menu-item" data-slug="${s.slug}" data-nav href="${urlDe(s)}">
            <span class="mi-num">${s.num || '—'}</span>
            <span class="mi-body">
              <span class="mi-label">${s.label}</span>
              <span class="mi-sub">${s.subsections ? s.subsections.join(' · ') : (s.desc || '')}</span>
            </span>
            <span class="mi-arrow">→</span>
         </a>
         <div class="menu-sub" data-sub="${s.slug}"></div>`).join('');
}

// Marca el capítulo abierto y despliega sus apartados (los h2 del texto)
function setActivo(step) {
    document.querySelectorAll('#menu .menu-item[data-slug]').forEach(a =>
        a.classList.toggle('active', !!step && a.dataset.slug === step.slug));
    document.querySelectorAll('#menu .menu-sub').forEach(d => { d.innerHTML = ''; });
    if (!step) return;
    const sub = document.querySelector(`#menu .menu-sub[data-sub="${step.slug}"]`);
    sub.innerHTML = [...document.querySelectorAll('#md-render h2')].map(h => `
        <a class="sub-nav-item" data-anchor="${h.id}" href="#${h.id}">
          <span class="sub-dash"></span><span>${[...h.childNodes].filter(n => !(n.classList && n.classList.contains('anchor-link'))).map(n => n.textContent).join('').trim()}</span>
        </a>`).join('');
}

function toggleMenuMovil(abrir) {
    const m = document.getElementById('menu');
    const v = typeof abrir === 'boolean' ? abrir : !m.classList.contains('abierto');
    m.classList.toggle('abierto', v);
    m.querySelector('.menu-movil').setAttribute('aria-expanded', v);
}

// Cambia de modo moviendo el índice con una animación FLIP:
// se mide dónde está cada elemento, se cambia el diseño, y se anima desde la posición vieja a la nueva.
function cambiarModo(nuevo, animar) {
    if (modo() === nuevo) return;
    const piezas = [...document.querySelectorAll('#menu .menu-head, #menu .menu-item')];
    const antes = new Map(piezas.map(el => [el, el.getBoundingClientRect()]));

    document.body.dataset.modo = nuevo;
    toggleMenuMovil(false);
    irAZona();

    if (!animar || SIN_MOVIMIENTO) return;
    piezas.forEach((el, i) => {
        const a = antes.get(el), b = el.getBoundingClientRect();
        if (!b.width) return;                                  // ahora oculto
        if (!a.width) {                                        // aparece
            el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: 250, easing: 'ease', fill: 'backwards' });
            return;
        }
        const dx = a.left - b.left, dy = a.top - b.top;
        el.animate([
            { transform: `translate(${dx}px, ${dy}px)`, opacity: .5 },
            { transform: 'none', opacity: 1 }
        ], { duration: 700, delay: Math.min(i, 10) * 28, easing: EASE, fill: 'backwards' });
    });
    const entra = nuevo === 'capitulo' ? document.getElementById('content') : document.getElementById('contexto');
    entra.animate([
        { opacity: 0, transform: nuevo === 'capitulo' ? 'translateX(60px)' : 'translateY(24px)' },
        { opacity: 1, transform: 'none' }
    ], { duration: 650, delay: 120, easing: EASE, fill: 'backwards' });
}

// ─── NAVEGACIÓN ───────────────────────────────────────────

async function navegar(href, { push = true, animar = true, inicial = false } = {}) {
    const { step, hash } = leerRuta(href);
    if (push) history.pushState(null, '', href);

    // Contexto (índice centrado)
    if (!step) {
        document.title = TITULO_GUIA + ' · MADERAMEN';
        pasoActual = null;
        setActivo(null);
        document.getElementById('images-panel').classList.remove('open');
        if (inicial) { irAlAncla(hash); return; }               // al entrar: se ve la portada
        cambiarModo('contexto', animar);
        if (!irAlAncla(hash)) irAZona();
        return;
    }

    // Capítulo (índice a la izquierda)
    document.title = step.label + ' · ' + TITULO_GUIA;
    if (modo() === 'capitulo' && pasoActual === step) {         // mismo capítulo: solo el apartado
        if (!irAlAncla(hash)) irAZona();
        return;
    }
    const texto = cargarTexto(step);
    const render = document.getElementById('md-render');
    const deCapitulo = modo() === 'capitulo' && pasoActual && !inicial;

    if (deCapitulo && animar) {                                 // de un capítulo a otro: fundido
        render.classList.add('anim-cambio');
        await esperar(160);
    }
    await loadChapter(step, texto);
    pasoActual = step;

    if (modo() !== 'capitulo') cambiarModo('capitulo', animar && !inicial);
    if (!irAlAncla(hash)) irAZona();
    render.classList.remove('anim-cambio');

    // El navegador puede restaurar el scroll al terminar de cargar: se repite
    if (inicial) {
        const repetir = () => { if (!irAlAncla(hash)) irAZona(); };
        if (document.readyState !== 'complete') window.addEventListener('load', () => setTimeout(repetir, 0), { once: true });
        else setTimeout(repetir, 50);
    }
}

// ─── TEXTO DEL CAPÍTULO ───────────────────────────────────

// Lee el .md; sin servidor (file://) usa textos.js, que genera generar-paginas.mjs
async function cargarTexto(step) {
    if (!step.file) return '';
    try {
        const resp = await fetch(RUTA + step.file, { cache: 'no-cache' });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.text();
    } catch (err) {
        if (!window.TEXTOS) {
            await new Promise(ok => {
                const sc = document.createElement('script');
                sc.src = BASE.href + 'textos.js';
                sc.onload = sc.onerror = ok;
                document.head.appendChild(sc);
            });
        }
        if (window.TEXTOS && window.TEXTOS[step.slug]) return window.TEXTOS[step.slug];
        throw err;
    }
}

async function loadChapter(step, textoPromesa) {
    const render = document.getElementById('md-render');

    if (step.intro) {
        render.innerHTML = buildIntroHTML();
        document.getElementById('images-toggle-btn').style.display = 'none';
    } else {
        try {
            renderMarkdown(await textoPromesa, step);
        } catch (err) {
            render.innerHTML = `
      <div class="error-block">
        <strong>No se pudo cargar el capítulo</strong><br><br>
        Ruta: <code>${RUTA + step.file}</code><br><br>${err.message}
      </div>`;
            setActivo(step);
            return;
        }
    }

    // ids únicos en encabezados
    const vistos = {};
    render.querySelectorAll('h1,h2,h3,h4').forEach(h => {
        let id = h.id || slugify(h.textContent);
        if (vistos[id]) id += '-' + (++vistos[id]); else vistos[id] = 1;
        h.id = id;
    });

    addAnchorLinks();
    render.insertAdjacentHTML('beforeend', buildPrevNext(step));
    setActivo(step);
}

function initScrollSpy() {
    window.addEventListener('scroll', () => {
        if (modo() !== 'capitulo') return;
        const h2s = document.querySelectorAll('#md-render h2');
        if (!h2s.length) return;
        let activeId = h2s[0].id;
        const y = window.scrollY + 120;
        h2s.forEach(h => { if (y >= h.getBoundingClientRect().top + window.scrollY) activeId = h.id; });
        document.querySelectorAll('.sub-nav-item').forEach(a =>
            a.classList.toggle('active', a.dataset.anchor === activeId));
    }, { passive: true });
}

// Botón (#) para copiar el enlace a cada apartado
function addAnchorLinks() {
    document.querySelectorAll('#md-render h2[id], #md-render h3[id]').forEach(h => {
        const a = document.createElement('a');
        a.className = 'anchor-link';
        a.href = '#' + h.id;
        a.title = 'Copiar enlace a este apartado';
        a.setAttribute('aria-label', 'Copiar enlace a este apartado');
        a.textContent = '#';
        a.addEventListener('click', e => {
            e.preventDefault();
            history.replaceState(null, '', '#' + h.id);
            navigator.clipboard?.writeText(location.href).then(() => {
                a.classList.add('copied');
                setTimeout(() => a.classList.remove('copied'), 1200);
            }).catch(() => {});
            h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        h.appendChild(a);
    });
}

function buildPrevNext(step) {
    const i = VISIBLES.indexOf(step);
    const prev = VISIBLES[i - 1], next = VISIBLES[i + 1];
    const card = (s, dir) => s ? `
        <a class="pn pn-${dir}" data-nav href="${urlDe(s)}">
          <span class="pn-dir">${dir === 'prev' ? '← Anterior' : 'Siguiente →'}</span>
          <span class="pn-label">${s.num ? s.num + ' · ' : ''}${s.label}</span>
        </a>` : `
        <a class="pn pn-${dir}" data-nav href="${urlInicio()}">
          <span class="pn-dir">${dir === 'prev' ? '← Volver' : 'Fin de la guía →'}</span>
          <span class="pn-label">Contexto y motivación</span>
        </a>`;
    return `<nav class="prev-next" aria-label="Capítulos">${card(prev, 'prev')}${card(next, 'next')}</nav>`;
}

// ─── MARKDOWN ─────────────────────────────────────────────

function renderMarkdown(raw, step) {
    sidebarImagesData = [];
    const imagesToggleBtn = document.getElementById('images-toggle-btn');
    const imagesContainer = document.getElementById('images-container');
    document.getElementById('images-panel').classList.remove('open');
    imagesContainer.innerHTML = '';

    let cleaned = raw
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/\[←[^\]]*\]\([^)]*\)\s*\|\s*\[[^\]]*→\]\([^)]*\)/g, '')
        .replace(/\[← [^\]]*\]\([^)]*\)/g, '')
        .replace(/\[[^\]]*→\]\([^)]*\)/g, '')
        .trim();

    let hasCalculator = false;
    if (cleaned.includes('calculadora_345.html')) {
        cleaned = cleaned.replace(/\[[^\]]*\]\(calculadora_345\.html\)/g, '<div id="calculator-345-container"></div>');
        hasCalculator = true;
    }

    cleaned = cleaned.replace(/src=["']imagenes\//g, 'src="' + RUTA + 'proyecto/docs/imagenes/');

    const renderer = new marked.Renderer();
    renderer.heading = function (text, level) {
        const id = slugify(String(text).replace(/<[^>]+>/g, ''));
        return `<h${level} id="${id}">${text}</h${level}>\n`;
    };
    renderer.image = function (href, title, text) {
        let src = href;
        if (src && !src.startsWith('http') && !src.startsWith('/') && !src.startsWith('data:')) {
            src = RUTA + 'proyecto/docs/' + src;
        }
        if (title && title.trim().toLowerCase() === 'sidebar') {
            const imgId = 'sidebar-img-' + sidebarImagesData.length;
            sidebarImagesData.push({ id: imgId, src, text: text || 'Imagen de referencia' });
            return `<button class="inline-img-btn" onclick="openAndScrollToImage('${imgId}')" aria-label="Ver imagen: ${text}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                        </svg>
                        <span>Ver foto ${text ? ': ' + text : ''}</span>
                    </button>`;
        }
        return `<img src="${src}" alt="${text || ''}" title="${title || ''}" onerror="this.style.display='none'" loading="lazy">`;
    };
    marked.setOptions({ renderer, breaks: true, gfm: true, headerIds: false });

    const breadcrumb = '';
    document.getElementById('md-render').innerHTML =
        `<div class="md-body">${breadcrumb}${marked.parse(cleaned)}</div>`;

    if (hasCalculator) initEmbeddedCalculator();

    marcarAvisos();
    if (step.num) maquetarCapitulo(step);

    if (sidebarImagesData.length > 0) {
        imagesToggleBtn.style.display = 'flex';
        document.getElementById('images-count').textContent = sidebarImagesData.length;
        imagesContainer.innerHTML = sidebarImagesData.map(img => `
            <div class="sidebar-img-card" id="${img.id}">
                <a href="${img.src}" target="_blank"><img src="${img.src}" alt="${img.text}" loading="lazy"></a>
                ${img.text ? `<div class="sidebar-img-caption">${img.text}</div>` : ''}
            </div>`).join('');
    } else {
        imagesToggleBtn.style.display = 'none';
    }
}


// Avisos destacados: «> **REGLA DE ORO:** …» → caja con etiqueta (misma convención que la maqueta PDF)
const AVISOS = { 'REGLA DE ORO': 'regla', 'RECOMENDACIÓN': 'recomendacion', 'ATENCIÓN': 'atencion', 'ALTERNATIVA LOCAL': 'alternativa' };
function marcarAvisos() {
    document.querySelectorAll('#md-render blockquote').forEach(bq => {
        const st = bq.querySelector('p > strong:first-child');
        if (!st) return;
        const etiqueta = st.textContent.replace(/:\s*$/, '').trim().toUpperCase();
        const tipo = AVISOS[etiqueta];
        if (!tipo) return;
        bq.classList.add('aviso', 'aviso-' + tipo);
        st.classList.add('aviso-etiqueta');
        st.textContent = etiqueta;
        const sig = st.nextSibling;
        if (sig && sig.nodeType === 3) sig.textContent = sig.textContent.replace(/^\s+/, '');
    });
}

// ─── MAQUETA DEL CAPÍTULO (misma estructura que el PDF) ───
// Apertura con número y título, «Estructura general» en cajas numeradas, herramientas en cajas,
// apartados N.x con su número en rojo, consejos numerados, comprobaciones y «Siguiente paso».
function maquetarCapitulo(step) {
    const body = document.querySelector('#md-render .md-body');
    if (!body) return;
    body.querySelectorAll(':scope > hr').forEach(hr => hr.remove());
    const hijos = [...body.children];
    const h1 = hijos.find(e => e.tagName === 'H1');

    // 1. Agrupar: cada h2 con lo que le sigue hasta el siguiente h2
    const bloques = [];
    let actual = null;
    const intro = [];
    hijos.forEach(el => {
        if (el === h1) return;
        if (el.tagName === 'H2') { actual = { h2: el, resto: [] }; bloques.push(actual); }
        else if (actual) actual.resto.push(el);
        else intro.push(el);
    });

    const nuevo = document.createDocumentFragment();

    // 2. Apertura
    const titulo = h1 ? h1.textContent.replace(/^\s*\d+\s*·\s*/, '') : step.label;
    const apartados = bloques.filter(b => /^\d+\.\d+\s*·/.test(b.h2.textContent));
    const ap = document.createElement('header');
    ap.className = 'cap-apertura';
    ap.innerHTML = `
        <div class="cap-etq">Capítulo</div>
        <div class="cap-num">${step.num.padStart(2, '0')}</div>
        <h1 class="cap-tit" id="${h1 ? h1.id : slugify(titulo)}">${titulo}</h1>
        <div class="cap-intro"></div>
        ${apartados.length ? `<nav class="cap-toc" aria-label="En este capítulo">
            <div class="cap-toc-etq">En este capítulo</div>
            <ol>${apartados.map(b => {
                const [n, nom] = b.h2.textContent.split(/\s*·\s*/);
                return `<li><a href="#${b.h2.id}"><span class="tn">${n}</span>${nom}</a></li>`;
            }).join('')}</ol></nav>` : ''}`;
    intro.forEach(el => ap.querySelector('.cap-intro').appendChild(el));
    nuevo.appendChild(ap);

    // 3. Bloques
    bloques.forEach(b => {
        const t = b.h2.textContent.trim();
        const sec = document.createElement('section');
        sec.className = 'bloque';
        sec.appendChild(b.h2);
        b.h2.classList.add('titulo');
        const m = t.match(/^(\d+\.\d+)\s*·\s*(.+)$/);

        if (m) {
            sec.classList.add('bloque-apartado');
            b.h2.innerHTML = `<span class="n">${m[1]} ·</span> ${m[2]}`;
            const p0 = b.resto[0];
            if (p0 && p0.tagName === 'P' && p0.children.length === 1 && p0.firstElementChild.tagName === 'EM'
                && p0.textContent.trim() === p0.firstElementChild.textContent.trim()) p0.classList.add('lema');
            b.resto.forEach(e => sec.appendChild(e));
        } else if (/^Estructura general/i.test(t)) {
            sec.classList.add('bloque-estructura');
            b.resto.forEach(e => {
                if (e.tagName === 'OL') {
                    e.classList.add('estr');
                    e.querySelectorAll(':scope > li').forEach(li => {
                        // «**NOMBRE** — texto» → nombre como cabecera de la caja
                        const st = li.querySelector('strong');
                        if (st && li.firstChild && (li.firstChild === st || (li.firstElementChild === st && !li.firstChild.textContent.trim())
                            || (li.firstChild.tagName === 'P' && li.firstChild.firstChild === st))) {
                            st.classList.add('estr-nom');
                            const sig = st.nextSibling;
                            if (sig && sig.nodeType === 3) sig.textContent = sig.textContent.replace(/^\s*[—–-]\s*/, '');
                        }
                    });
                } else if (e.tagName === 'P') e.classList.add('estr-nota');
                sec.appendChild(e);
            });
        } else if (/^Herramientas/i.test(t)) {
            sec.classList.add('bloque-herramientas');
            const grid = document.createElement('div');
            grid.className = 'herr';
            let caja = null;
            b.resto.forEach(e => {
                if (e.tagName === 'H3') {
                    caja = document.createElement('div');
                    caja.className = 'herr-caja';
                    grid.appendChild(caja);
                }
                (caja || sec).appendChild(e);
            });
            sec.appendChild(grid);
        } else if (/^Consejos/i.test(t)) {
            sec.classList.add('bloque-consejos');
            b.resto.forEach(e => sec.appendChild(e));
            sec.querySelectorAll(':scope > h3').forEach(h3 => h3.classList.add('consejo'));
        } else if (/^Comprobaciones/i.test(t)) {
            sec.classList.add('bloque-comprobaciones');
            b.resto.forEach(e => sec.appendChild(e));
        } else if (/^(Siguiente paso|Fin de la guía)/i.test(t)) {
            sec.classList.add('bloque-siguiente');
            b.resto.forEach(e => sec.appendChild(e));
        } else {
            b.resto.forEach(e => sec.appendChild(e));
        }
        nuevo.appendChild(sec);
    });

    body.innerHTML = '';
    body.appendChild(nuevo);
    body.classList.add('capitulo');
}

// ─── PANEL DE IMÁGENES ────────────────────────────────────

function toggleImagesPanel() {
    document.getElementById('images-panel').classList.toggle('open');
}

function openAndScrollToImage(imgId) {
    document.getElementById('images-panel').classList.add('open');
    setTimeout(() => {
        const imgEl = document.getElementById(imgId);
        if (!imgEl) return;
        imgEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        imgEl.style.transition = 'box-shadow 0.3s';
        imgEl.style.boxShadow = '0 0 0 2px var(--red)';
        setTimeout(() => { imgEl.style.boxShadow = 'none'; }, 1500);
    }, 300);
}

function initEmbeddedCalculator() {
    const container = document.getElementById('calculator-345-container');
    if (!container) return;

    container.innerHTML = `
<div class="calculator-345-collapsible" style="border: 1px solid var(--ink-faint); border-left: 4px solid var(--red); border-radius: 4px; margin: 2.5rem 0; font-family: var(--sans); overflow: hidden; background: var(--white); box-shadow: 0 4px 12px rgba(220,47,57,0.04);">
    <button onclick="toggleCalculator()" style="width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 1.1rem 1.25rem; background: rgba(220,47,57,0.03); border: none; cursor: pointer; text-align: left; font-family: var(--serif); font-size: 1.15rem; font-weight: 500; color: var(--ink); transition: background 0.15s; outline: none;">
<span style="display: flex; align-items: center; gap: 10px;">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; margin: 0; vertical-align: middle;">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
        <polyline points="14 2 14 8 20 8"></polyline>
        <line x1="16" y1="13" x2="8" y2="13"></line>
        <line x1="16" y1="17" x2="8" y2="17"></line>
        <polyline points="10 9 9 9 8 9"></polyline>
    </svg>
    Herramienta interactiva: Calculadora de esquinas (3-4-5)
</span>
<div style="display: flex; align-items: center; gap: 12px;">
    <span style="font-family:var(--mono); font-size:9.5px; font-weight:600; background:var(--red); color:var(--white); padding:3px 8px; border-radius:2px; letter-spacing:0.06em; flex-shrink:0;">HERRAMIENTA INTERACTIVA</span>
    <svg id="calc-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ink-mid)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transition: transform 0.2s;">
        <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
</div>
    </button>
    <div id="calc-content" style="display: none; padding: 1.5rem; background: var(--white); border-top: 1px solid var(--ink-faint);">
<p style="font-size:13.5px; color:var(--ink-mid); margin-bottom:1.25rem; line-height:1.6;">Ajusta la longitud del lado corto (A) para obtener los lados exactos y la diagonal que garantizan un ángulo recto de 90°.</p>

<div style="display:flex; align-items:center; gap:12px; margin-bottom:1.5rem; background: var(--paper); padding: 0.8rem 1rem; border-radius: 4px; border: 1px solid var(--ink-faint);">
    <span style="font-size:13.5px; font-weight:500; min-width:90px; color:var(--ink);">Lado A (Corto):</span>
    <input type="range" min="0.5" max="10" step="0.1" value="1.8" id="w-sl" style="flex:1; accent-color:var(--red); height:4px; cursor:pointer;">
    <span id="w-sl-out" style="font-size:18px; font-weight:600; min-width:50px; text-align:right; color:var(--red);">1.80</span>
    <span style="font-size:13px; color:var(--ink-light);">m</span>
</div>

<div class="calc-grid-layout">
    <!-- Columna izquierda: Indicadores verticales -->
    <div style="display:flex; flex-direction:column; gap:10px; justify-content: center;">
        <div style="background:var(--paper); border:1px solid var(--ink-faint); border-left:4px solid #0F6E56; border-radius:2px; padding:0.75rem 1rem;">
            <div style="font-size:9.5px; text-transform:uppercase; color:var(--ink-light); letter-spacing:0.05em; font-family:var(--mono); font-weight:500;">Lado A (base 3)</div>
            <div id="w-rA" style="font-size:20px; font-weight:600; color:#0F6E56; margin:2px 0;">—</div>
            <div id="w-rAsub" style="font-size:10px; color:var(--ink-light);"></div>
        </div>
        <div style="background:var(--paper); border:1px solid var(--ink-faint); border-left:4px solid #185FA5; border-radius:2px; padding:0.75rem 1rem;">
            <div style="font-size:9.5px; text-transform:uppercase; color:var(--ink-light); letter-spacing:0.05em; font-family:var(--mono); font-weight:500;">Lado B (base 4)</div>
            <div id="w-rB" style="font-size:20px; font-weight:600; color:#185FA5; margin:2px 0;">—</div>
            <div id="w-rBsub" style="font-size:10px; color:var(--ink-light);"></div>
        </div>
        <div style="background:var(--paper); border:1px solid var(--ink-faint); border-left:4px solid var(--red); border-radius:2px; padding:0.75rem 1rem;">
            <div style="font-size:9.5px; text-transform:uppercase; color:var(--ink-light); letter-spacing:0.05em; font-family:var(--mono); font-weight:500;">Diagonal C (base 5)</div>
            <div id="w-rC" style="font-size:20px; font-weight:600; color:var(--red); margin:2px 0;">—</div>
            <div id="w-rCsub" style="font-size:10px; color:var(--ink-light);"></div>
        </div>
    </div>

    <!-- Columna derecha: Triángulo SVG interactivo -->
    <div style="display:flex; justify-content:center; align-items:center; background:var(--paper); padding:15px; border-radius:4px; border:1px solid var(--ink-faint); min-height: 220px;">
        <svg id="w-trisvg" viewBox="0 0 440 260" xmlns="http://www.w3.org/2000/svg" style="max-width:380px; width:100%; height:auto; display:block;">
            <defs>
                <marker id="w-mA" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#0F6E56"/>
                </marker>
                <marker id="w-mB" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#185FA5"/>
                </marker>
                <marker id="w-mC" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
                    <path d="M0,0 L8,3 L0,6 Z" fill="var(--red)"/>
                </marker>
            </defs>
            <line id="w-lineA" stroke="#0F6E56" stroke-width="2.5" stroke-linecap="round" marker-end="url(#w-mA)"/>
            <line id="w-lineB" stroke="#185FA5" stroke-width="2.5" stroke-linecap="round" marker-end="url(#w-mB)"/>
            <line id="w-lineC" stroke="var(--red)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="7 4" marker-end="url(#w-mC)"/>
            <rect id="w-sq" fill="none" stroke="var(--ink-light)" stroke-width="1.5"/>
            <circle id="w-dotP" r="5" fill="var(--ink-light)"/>
            <circle id="w-dotQ" r="5" fill="#0F6E56"/>
            <circle id="w-dotR" r="5" fill="#185FA5"/>
            <text id="w-lblA" text-anchor="middle" font-size="15" font-weight="600" fill="#0F6E56" font-family="var(--sans)"/>
            <text id="w-lblB" text-anchor="end"    font-size="15" font-weight="600" fill="#185FA5" font-family="var(--sans)"/>
            <text id="w-lblC" text-anchor="start"  font-size="15" font-weight="600" fill="var(--red)" font-family="var(--sans)"/>
        </svg>
    </div>
</div>

<div style="font-size:11.5px; color:var(--ink-mid); background:rgba(220,47,57,0.05); border-left:3px solid var(--red); padding:0.5rem 0.8rem; border-radius:2px; line-height:1.5;">
    <strong>💡 Consejo de obra:</strong> Clava las estacas del replanteo en el lado A y B con las medidas indicadas. Mueve el cordel hasta que la diagonal entre ambas marcas mida exactamente el valor C para obtener un ángulo de 90° perfecto.
</div>
    </div>
</div>`;

    // Exportar a window para que funcione con onclick en el HTML inyectado
    window.toggleCalculator = function () {
        const content = document.getElementById('calc-content');
        const chevron = document.getElementById('calc-chevron');
        if (content.style.display === 'none') {
            content.style.display = 'block';
            chevron.style.transform = 'rotate(180deg)';
            // Forzar dibujado del SVG al abrirse
            sl.dispatchEvent(new Event('input'));
        } else {
            content.style.display = 'none';
            chevron.style.transform = 'rotate(0deg)';
        }
    };

    const sl = document.getElementById('w-sl');
    const slOut = document.getElementById('w-sl-out');

    function fmt(v) { return v.toFixed(2); }

    function setA(id, attrs) {
        const el = document.getElementById(id);
        for (let k in attrs) el.setAttribute(k, attrs[k]);
    }

    function setText(id, txt) {
        document.getElementById(id).textContent = txt;
    }

    function drawTriangle(a, b) {
        const W = 440, H = 260;
        const padL = 68, padR = 40, padT = 24, padB = 42;
        const maxW = W - padL - padR;
        const maxH = H - padT - padB;
        const sc = Math.min(maxW / a, maxH / b);
        const dA = a * sc;
        const dB = b * sc;
        const ox = padL + (maxW - dA) / 2;
        const oy = padT + (maxH - dB) / 2;

        const Px = ox, Py = oy + dB;
        const Qx = ox + dA, Qy = oy + dB;
        const Rx = ox, Ry = oy;
        const sq = 13;

        setA('w-sq', { x: Px, y: Py - sq, width: sq, height: sq });
        setA('w-lineA', { x1: Px + 6, y1: Py, x2: Qx - 8, y2: Qy });
        setA('w-lineB', { x1: Px, y1: Py - 6, x2: Rx, y2: Ry + 8 });
        setA('w-lineC', { x1: Qx - 6, y1: Qy - 6, x2: Rx + 6, y2: Ry + 6 });
        setA('w-dotP', { cx: Px, cy: Py });
        setA('w-dotQ', { cx: Qx, cy: Qy });
        setA('w-dotR', { cx: Rx, cy: Ry });

        setA('w-lblA', { x: Px + dA / 2, y: Py + 26 });
        setText('w-lblA', 'A: ' + fmt(a) + ' m');

        setA('w-lblB', { x: Px - 12, y: Py - dB / 2 + 5 });
        setText('w-lblB', 'B: ' + fmt(b) + ' m');

        setA('w-lblC', { x: (Qx + Rx) / 2 + 10, y: (Qy + Ry) / 2 - 8 });
        setText('w-lblC', 'C: ' + fmt(Math.sqrt(a * a + b * b)) + ' m');
    }

    function update() {
        const s = parseFloat(sl.value);
        const f = s / 3;
        const a = s, b = 4 * f, c = 5 * f;

        setText('w-sl-out', fmt(s));
        setText('w-rA', fmt(a) + ' m');
        setText('w-rB', fmt(b) + ' m');
        setText('w-rC', fmt(c) + ' m');
        setText('w-rAsub', 'Factor ×' + fmt(f) + ' sobre base 3');
        setText('w-rBsub', 'Factor ×' + fmt(f) + ' sobre base 4');
        setText('w-rCsub', 'Factor ×' + fmt(f) + ' sobre base 5');

        drawTriangle(a, b);
    }

    sl.addEventListener('input', update);
    update();
}

// ─── PRESENTACIÓN (capítulo oculto; se conserva por si se recupera) ──

function buildIntroHTML() {
    return `
    <div class="md-body">
      <h1>Guía de autoconstrucción Guinea Ecuatorial</h1>
      <p style="font-family:var(--mono);font-size:11.5px;color:var(--ink-light);border-bottom:1px solid var(--ink-faint);padding-bottom:1.5rem;margin-bottom:2.5rem">
Proyecto ADSIDEO Cooperación 2024 · Universitat Politècnica de València · Cátedra MADERAMEN
      </p>

      <h2>Contexto y motivación</h2>
      <p>El 7 de marzo de 2021, la explosión del arsenal militar de Bata destruyó más de 700 viviendas y dejó miles de personas sin hogar. Desde entonces, la Cátedra MADERAMEN de la UPV trabaja en colaboración con comunidades locales y actores en Guinea Ecuatorial para responder a esta emergencia habitacional.</p>

      <p>El proyecto ADSIDEO "Autoconstrucción sostenible y participativa de viviendas en Guinea Ecuatorial" es una iniciativa desarrollada en colaboración con instituciones locales: la Universidad Nacional de Guinea Ecuatorial (UNGE) y la ONG REMAR. La metodología combina investigación académica rigurosa con trabajo comunitario participativo basado en Desarrollo Comunitario Basado en Activos (ABCD).</p>

      <p>Esta guía es el resultado de un proceso participativo de cuatro años desarrollado en colaboración directa con comunidades de la etnia fang para garantizar que fuera culturalmente pertinente, técnicamente segura y realmente replicable. No es un manual teórico, sino una herramienta práctica basada en experiencia real de construcción y en las necesidades específicas del contexto local.</p>

      <blockquote><p>⚠️ <strong>Importante:</strong> Todas las recomendaciones estructurales o de seguridad incluidas en esta guía deben ser validadas por profesionales técnicos cualificados antes de su aplicación en proyectos reales. Esta guía proporciona orientaciones de buenas prácticas, pero no sustituye la consulta con arquitectos o ingenieros locales.</p></blockquote>

      <h2>Qué es esta guía</h2>
      <p>Un manual accesible para construir viviendas seguras, sostenibles y dignas usando materiales disponibles localmente, especialmente madera. Está diseñada para:</p>
      <ul>
<li><strong>Comunidades fang</strong> que practican autoconstrucción participativa</li>
<li><strong>Carpinteros locales</strong> que buscan mejorar técnicas tradicionales</li>
<li><strong>Estudiantes de arquitectura</strong> de la UNGE y la AAUCA</li>
<li><strong>Cualquier persona</strong> que quiera entender cómo construir de forma participativa y sostenible</li>
      </ul>

      <p><strong>Principios clave:</strong> Ejecutable sin maquinaria especializada · Utiliza materiales locales · Respeta tradiciones constructivas · Replicable sin dependencia de expertos · Adaptada al clima tropical ecuatorial.</p>

      <!-- LOGOS Y COLABORADORES -->
      <div class="intro-partners">
<p class="intro-partners-label">En colaboración con</p>
<div class="intro-logos">
  <a href="https://www.upv.es/entidades/ccd/" target="_blank" rel="noreferrer noopener" title="UPV + CCD">
    <img src="${RUTA}Imagenes/LOGO_UPV+CCD.jpg" alt="UPV + CCD" loading="lazy">
  </a>
  <a href="https://calab.es/catedra-maderamen/" target="_blank" rel="noreferrer noopener" title="Cátedra MADERAMEN">
    <img src="${RUTA}Imagenes/LOGO_MADERAMEN.png" alt="MADERAMEN" loading="lazy">
  </a>
  <a href="https://ungecampus.com/" target="_blank" rel="noreferrer noopener" title="Universidad Nacional de Guinea Ecuatorial">
    <img src="${RUTA}Imagenes/LOGO_Universidad%20Nacional%20de%20Guinea%20Ecuatorial.png" alt="UNGE" loading="lazy">
  </a>
  <a href="https://remar.org/guinea-ecuatorial/" target="_blank" rel="noreferrer noopener" title="REMAR Guinea Ecuatorial">
    <img src="${RUTA}Imagenes/LOGO_Remar.png" alt="REMAR" loading="lazy">
  </a>
</div>
      </div>

      <!-- WHATSAPP -->
      <div class="intro-whatsapp">
<div class="intro-whatsapp-body">
  <div>
    <div class="intro-whatsapp-label">Canal oficial</div>
    <div class="intro-whatsapp-title">Mantente al día</div>
    <p class="intro-whatsapp-desc">Síguenos en WhatsApp para recibir actualizaciones, nuevo contenido y información de campo en tiempo real.</p>
  </div>
  <a href="https://whatsapp.com/channel/0029VbDVV5lDDmFTkXy1qu0f"
     target="_blank"
     rel="noreferrer noopener"
     class="intro-whatsapp-btn">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/>
    </svg>
    Unirse al canal
  </a>
</div>
      </div>

      <h2>Cómo usar esta guía</h2>
      <p>La guía está organizada en pasos constructivos secuenciales que van desde la preparación del terreno hasta el mantenimiento. Cada paso incluye recomendaciones técnicas, imágenes de referencia, detalles de montaje y errores a evitar.</p>

      <p>Aunque está pensada para leerse de principio a fin, también puedes acceder directamente a cualquier paso desde el menú lateral. Todos los pasos se pueden consultar online o descargar en PDF para imprimir.</p>

      <h2>Pasos de construcción</h2>

      <div class="step-cards">
${VISIBLES.filter(s => !s.intro).map(s => `
  <a class="step-card" data-nav href="${urlDe(s)}">
    <span class="step-card-num">${s.num}</span>
    <span>
      <span class="step-card-label">${s.label}</span>
      ${s.subsections ? '<span class="step-card-sub">' + s.subsections.join(' · ') + '</span>' : ''}
    </span>
  </a>`).join('')}
      </div>
    `;
}

// ─── PORTADA: descargas ───────────────────────────────────

const ICONO_DESCARGA = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

function buildDescargas() {
    const docs = document.getElementById('cover-docs');
    if (!docs || typeof DOCUMENTOS === 'undefined') return;
    docs.innerHTML = DOCUMENTOS.map(d => d.url
        ? `<a class="cover-doc cover-doc-${d.estilo || 'rojo'}" href="${new URL(d.url, BASE).href}" target="_blank" rel="noreferrer noopener">
             <span class="cover-doc-icon">${ICONO_DESCARGA}</span>
             <span class="cover-doc-text"><span class="cover-doc-name">${d.boton}</span><span class="cover-doc-type">${d.tipo}</span></span>
           </a>`
        : `<span class="cover-doc is-pending" aria-disabled="true">
             <span class="cover-doc-icon">${ICONO_DESCARGA}</span>
             <span class="cover-doc-text"><span class="cover-doc-name">${d.boton}</span><span class="cover-doc-type">Próximamente</span></span>
           </span>`).join('');
}

// ─── ARRANQUE ─────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    buildDescargas();
    buildMenu();
    initScrollSpy();

    // Enlaces internos: cambian de modo sin recargar (salvo en file://)
    document.addEventListener('click', e => {
        const a = e.target.closest('a[data-nav]');
        if (a) {
            toggleMenuMovil(false);
            if (LOCAL || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            if (a.href !== location.href) navegar(a.href);
            else irAZona();
            return;
        }
        if (e.target.closest('.sub-nav-item')) toggleMenuMovil(false);
    });
    window.addEventListener('popstate', () => navegar(location.href, { push: false }));

    // Enlaces antiguos (/guia-GE/#paso1) → nueva dirección (/guia-GE/cimentacion/)
    const h = location.hash.slice(1);
    const viejo = !leerRuta(location.href).step && h && STEPS.find(s => s.legacy === h);
    if (viejo) {
        const destino = viejo.oculto ? urlInicio() : urlDe(viejo);
        if (LOCAL) { location.replace(destino); return; }
        history.replaceState(null, '', destino);
    }
    navegar(location.href, { push: false, animar: false, inicial: true });
});
