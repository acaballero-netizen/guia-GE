/* ═══════════════════════════════════════════════════════════
   DOCUMENTOS DE LA PORTADA (botones de descarga)
   - El orden de esta lista es el orden de los botones.
   - url vacía ('') → el botón aparece desactivado como «Próximamente».
   - boton: texto del botón · tipo: línea pequeña bajo el texto.
   - url relativa (documentos/…) → archivo dentro de la carpeta de la guía.
   - estilo: 'rojo' (fondo rojo) o 'blanco' (fondo blanco y borde rojo).
   ═══════════════════════════════════════════════════════════ */

const DOCUMENTOS = [
    {
        boton: 'Documento de diagnóstico',
        tipo: 'Investigación previa · PDF',
        url: 'documentos/Diagnostico_2025.pdf',
        estilo: 'blanco'
    },
    {
        boton: 'Guía visual',
        tipo: 'Cuaderno ilustrado paso a paso · PDF',
        url: 'documentos/Cuaderno_autoconstruccion_Guinea_Ecuatorial.pdf',
        estilo: 'rojo'
    },
    {
        boton: 'Guía de texto completo',
        tipo: 'Versión completa · PDF',
        url: 'documentos/Guia_autoconstruccion_Guinea_Ecuatorial.pdf',
        estilo: 'blanco'
    }
];
