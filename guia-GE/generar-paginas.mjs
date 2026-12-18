// Genera, a partir de plantilla.html:
//   · index.html                → la portada
//   · <capitulo>/index.html     → una página por capítulo visible (p. ej. /cimentacion/)
//   · textos.js                 → copia de los textos .md, solo para abrir la web sin servidor (file://)
// Todas las páginas contienen la web completa; solo cambia el modo con el que arrancan.
//
// Uso (desde la raíz del repo):  node guia-GE/generar-paginas.mjs
// Ejecutarlo al cambiar plantilla.html, al añadir/renombrar capítulos en guia.js
// o (si se quiere ver sin servidor) al cambiar los .md.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));

// Leer STEPS y CONTENIDO de guia.js sin duplicarlos aquí
const ctx = {
    location: { protocol: 'http:', href: 'http://x/' },
    document: { documentElement: { dataset: {} }, addEventListener() {} },
    matchMedia: () => ({ matches: false }),
    URL, window: {}
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'guia.js'), 'utf8') +
    '\n;this.STEPS = STEPS; this.CONTENIDO = CONTENIDO; this.TITULO_GUIA = TITULO_GUIA;', ctx);
const { STEPS, CONTENIDO, TITULO_GUIA } = ctx;

const plantilla = fs.readFileSync(path.join(dir, 'plantilla.html'), 'utf8');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function pagina({ raiz, titulo, descripcion, vista }) {
    return plantilla
        .replace(/{{RAIZ}}/g, raiz)
        .replace(/{{CONT}}/g, raiz + CONTENIDO)
        .replace(/{{TITULO}}/g, esc(titulo))
        .replace(/{{DESCRIPCION}}/g, esc(descripcion))
        .replace(/{{MODO}}/g, vista === 'guia' ? 'capitulo' : 'contexto');
}

// Portada
fs.writeFileSync(path.join(dir, 'index.html'), pagina({
    raiz: '', vista: 'inicio',
    titulo: TITULO_GUIA + ' · MADERAMEN',
    descripcion: 'Guía práctica y participativa de autoconstrucción de viviendas en madera en Guinea Ecuatorial. Documentos para descargar y guía en línea por capítulos.'
}));
console.log('  /');

// Capítulos + textos de respaldo
const textos = {};
for (const s of STEPS.filter(s => !s.oculto)) {
    const desc = (s.desc || (s.subsections ? `${s.label}: ${s.subsections.join(', ')}.` : s.label))
        + ' Guía de autoconstrucción en Guinea Ecuatorial · Cátedra MADERAMEN.';
    fs.mkdirSync(path.join(dir, s.slug), { recursive: true });
    fs.writeFileSync(path.join(dir, s.slug, 'index.html'),
        pagina({ raiz: '../', vista: 'guia', titulo: s.label + ' · ' + TITULO_GUIA, descripcion: desc }));
    console.log('  /' + s.slug + '/');
    if (s.file) {
        const f = path.join(dir, CONTENIDO, s.file);
        if (fs.existsSync(f)) textos[s.slug] = fs.readFileSync(f, 'utf8');
        else console.warn('  ! no encontrado: ' + f);
    }
}
// Quitar páginas de capítulos que ya no se muestran (solo si son las que genera este script)
for (const s of STEPS.filter(s => s.oculto)) {
    const f = path.join(dir, s.slug, 'index.html');
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('Plantilla de TODAS las páginas de la guía')) {
        fs.rmSync(path.join(dir, s.slug), { recursive: true });
        console.log('  (quitada /' + s.slug + '/)');
    }
}
fs.writeFileSync(path.join(dir, 'textos.js'),
    '// Generado por generar-paginas.mjs: NO editar. Copia de los .md para abrir la web sin servidor.\n' +
    'window.TEXTOS = ' + JSON.stringify(textos) + ';\n');
console.log('  textos.js');
