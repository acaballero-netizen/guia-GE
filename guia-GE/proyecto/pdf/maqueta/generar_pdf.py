"""
Genera la guía en PDF (A4) a partir de los .md de docs/, con el diseño de la maqueta de Affinity.

    python generar_pdf.py            → guia.html + ../Guia_autoconstruccion_Guinea_Ecuatorial.pdf

Proceso:
  1. Lee paso00_presentacion.md y paso01…paso06_*.md (la misma fuente que la web).
  2. Construye guia.html (estilos en guia.css) y lo imprime con Chrome sin cabeceras.
  3. Primera pasada: localiza en qué página cae cada apartado y rellena el índice.
  4. Segunda pasada: PDF definitivo. La página 1 se sustituye por la portada.
"""
import html
import re
import subprocess
import sys
from pathlib import Path

import fitz  # PyMuPDF
import markdown

AQUI = Path(__file__).resolve().parent
DOCS = AQUI.parent.parent / "docs"
PORTADA = AQUI.parent / "Portada · Guía MADERAMEN JULIO.pdf"
SALIDA = AQUI.parent / "Guia_autoconstruccion_Guinea_Ecuatorial.pdf"
HTML = AQUI / "guia.html"
CHROME_CANDIDATOS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
]

CAPITULOS = [
    "paso01_pasos_previos.md",
    "paso02_fundamentos.md",
    "paso03_cerramiento.md",
    "paso04_cubierta.md",
    "paso05_interiores.md",
    "paso06_mantenimiento.md",
]

AVISOS = {
    "REGLA DE ORO": "regla",
    "RECOMENDACIÓN": "recomendacion",
    "ATENCIÓN": "atencion",
    "ALTERNATIVA LOCAL": "alternativa",
}


# ─── Markdown ──────────────────────────────────────────────────
def preparar(md: str) -> str:
    """Limpia el .md antes de convertirlo."""
    md = re.sub(r"<!--.*?-->", "", md, flags=re.S)
    md = md.replace("\r\n", "\n")
    md = re.sub(r"^(\s*)- \[[ xX]\] ", r"\1- ", md, flags=re.M)  # casillas → viñetas
    md = re.sub(r"^ {1,3}(?=([-*+]|\d+\.) )", "    ", md, flags=re.M)  # sublistas: sangría de 4
    # python-markdown necesita una línea en blanco antes de una lista
    lineas, out = md.split("\n"), []
    for i, l in enumerate(lineas):
        es_lista = re.match(r"^\s*([-*+]|\d+\.)\s", l)
        if es_lista and out and out[-1].strip() and not re.match(r"^\s*([-*+]|\d+\.)\s", out[-1]) \
                and not out[-1].startswith(" ") and not out[-1].startswith("#"):
            out.append("")
        out.append(l)
    return "\n".join(out)


def md_html(md: str) -> str:
    h = markdown.markdown(preparar(md), extensions=["tables", "sane_lists"])
    h = re.sub(r'<ol start="(\d+)">', lambda m: f'<ol style="counter-reset:item {int(m.group(1)) - 1}">', h)
    # Avisos: <blockquote><p><strong>ETIQUETA:</strong> texto</p>…</blockquote>
    def aviso(m):
        cuerpo = m.group(1).strip()
        e = re.match(r"<p><strong>([^<:]+):?</strong>:?\s*", cuerpo)
        if e and e.group(1).strip().upper() in AVISOS:
            etq = e.group(1).strip().upper()
            # La etiqueta va dentro del primer párrafo (como primera línea) para no quedarse sola al pie
            cuerpo = f'<p><span class="aviso-etq">{etq.capitalize()}</span><br>' + cuerpo[e.end():]
            return f'<div class="aviso aviso-{AVISOS[etq]}">{cuerpo}</div>'
        return f'<div class="aviso">{cuerpo}</div>'
    h = re.sub(r"<blockquote>(.*?)</blockquote>", aviso, h, flags=re.S)
    h = h.replace("<hr />", "")
    return h


def esc(t: str) -> str:
    return html.escape(t, quote=True)


def inline(t: str) -> str:
    """Markdown en línea (negrita, cursiva) sin párrafo."""
    return re.sub(r"^<p>|</p>$", "", markdown.markdown(t).strip())


# ─── Lectura de capítulos ──────────────────────────────────────
def leer_capitulo(nombre: str) -> dict:
    md = (DOCS / nombre).read_text(encoding="utf-8")
    md = re.sub(r"<!--.*?-->", "", md, flags=re.S).replace("\r\n", "\n")
    m = re.search(r"^# (\d+) · (.+)$", md, flags=re.M)
    num, titulo = m.group(1), m.group(2).strip()
    resto = md[m.end():]
    partes = re.split(r"^## (.+)$", resto, flags=re.M)
    intro = partes[0].strip()
    secciones = [(partes[i].strip(), partes[i + 1].strip()) for i in range(1, len(partes), 2)]
    return {"num": num, "titulo": titulo, "intro": intro, "secciones": secciones, "archivo": nombre}


def corto(t: str, n: int = 46) -> str:
    return t if len(t) <= n else t[: n - 1].rsplit(" ", 1)[0] + "…"


# ─── Construcción del HTML ─────────────────────────────────────
class Maqueta:
    def __init__(self, paginas: dict, blancos=frozenset(), despues=frozenset()):
        self.paginas = paginas          # marca → nº de página (de la pasada anterior)
        self.blancos = blancos          # capítulos que necesitan una página en blanco delante
        self.despues = despues          # capítulos con «Estructura general» detrás de la apertura
        self.reglas_page = []           # @page con nombre para cabeceras
        self.n_pag = 0

    def pagina_con_cabecera(self, izq: str, der: str) -> str:
        self.n_pag += 1
        nombre = f"p{self.n_pag}"
        self.reglas_page.append(
            f'@page {nombre} {{ @top-left {{ content: "{izq}"; }} @top-right {{ content: "{der}"; }} }}')
        return nombre

    def marca(self, clave: str) -> str:
        return f'<span class="marca">§{clave}§</span>'

    # Página izquierda de la apertura
    def estructura(self, cap, cuerpo_md) -> str:
        items, resto = [], []
        for l in cuerpo_md.split("\n"):
            if re.match(r"^\d+\.\s", l):
                items.append([l])
            elif items and not resto and (l.startswith(" ") or not l.strip()):
                items[-1].append(l)
            elif l.strip() and l.strip() != "---":
                resto.append(l)
        cajas = ""
        for i, it in enumerate(items, 1):
            m = re.match(r"^\d+\.\s+\*\*(.+?)\*\*\s*[—–-]\s*(.+)$", it[0])
            sub = "\n".join(x[3:] if x.startswith("   ") else x for x in it[1:]).strip()
            cajas += (f'<div class="estr-caja"><span class="num">{i}</span><div class="nom">{esc(m.group(1))}</div>'
                      f"<p>{inline(m.group(2))}</p>{md_html(sub) if sub else ''}</div>")
        if resto:
            cajas += f'<div class="estr-nota">{md_html(chr(10).join(resto))}</div>'
        pg = self.pagina_con_cabecera(cap["titulo"], "Estructura general")
        return (f'<section class="cuerpo estructura salto" style="page:{pg}">'
                f'<h2 class="titulo">Estructura general</h2>{cajas}</section>')

    def apertura(self, cap, n_total, tiene_estructura) -> str:
        intro = md_html(cap["intro"])
        pasos = [t for t, _ in cap["secciones"] if re.match(r"^\d+\.\d+ · ", t)]
        toc = "".join(
            f'<li><a href="#{ancla(t.split(" · ")[0])}"><span class="tn">{t.split(" · ")[0]}</span>{esc(t.split(" · ", 1)[1])}</a></li>' for t in pasos)
        pestanas = "".join(
            f'<div class="pestana{" activa" if str(i) == cap["num"] else ""}">{i}</div>'
            for i in range(1, n_total + 1))
        salto = "" if tiene_estructura else " salto"
        if self.paginas.get("cap-" + cap["num"], 1) % 2 == 0:
            salto += " izq"   # página izquierda: las pestañas van al borde izquierdo
        return f"""
<section class="apertura{salto}" id="cap-{cap["num"]}">
  <div class="pestanas">{pestanas}</div>
  <div class="ap-dentro">
    {self.marca("cap-" + cap["num"])}
    <div class="ap-etq">CAPÍTULO</div>
    <div class="ap-num">{int(cap["num"]):02d}</div>
    <h1 class="ap-tit">{esc(cap["titulo"])}</h1>
    <div class="ap-intro">{intro}</div>
    <div class="ap-toc"><div class="etq">EN ESTE CAPÍTULO</div><ul style="grid-template-rows: repeat({(len(pasos) + 1) // 2}, auto)">{toc}</ul></div>
  </div>
</section>"""

    def herramientas(self, cap, cuerpo_md) -> str:
        grupos = re.split(r"^### (.+)$", cuerpo_md, flags=re.M)
        antes = md_html(grupos[0]) if grupos[0].strip() else ""
        cajas = []
        for i in range(1, len(grupos), 2):
            nombre, cont = grupos[i].strip(), grupos[i + 1]
            ancha = ""
            # avisos dentro del grupo van fuera de la caja, debajo de la rejilla
            lista = re.sub(r"^>.*$", "", cont, flags=re.M)
            cajas.append(f'<div class="herr-caja{ancha}"><h3>{esc(nombre)}</h3>{md_html(lista)}</div>')
        avisos = "".join(md_html(b) for b in re.findall(r"(?:^>.*\n?)+", cuerpo_md, flags=re.M))
        # Reparto en dos columnas: cada caja va a la columna más corta (altura estimada por líneas)
        def alto(c):
            txt = re.sub(r"<[^>]+>", "", c)
            items = c.count("<li>")
            return 3 + items * 0.6 + len(txt) / 48
        cols, altos = [[], []], [0.0, 0.0]
        for c in cajas:
            k = 0 if altos[0] <= altos[1] else 1
            cols[k].append(c); altos[k] += alto(c)
        rejilla = "".join(f'<div class="herr-col">{"".join(col)}</div>' for col in cols)
        return (f'<section class="cuerpo seguido herramientas" style="page:{self.pg_cap}">'
                f'<h2 class="titulo">Herramientas y materiales</h2>{antes}'
                f'<div class="herr">{rejilla}</div>{avisos}</section>')

    def paso(self, cap, titulo, cuerpo_md) -> str:
        n, nombre = titulo.split(" · ", 1)
        cuerpo = md_html(cuerpo_md)
        # El lema del Cuaderno (párrafo en cursiva justo tras el título)
        cuerpo = re.sub(r"^<p><em>(.+?)</em></p>", r'<p class="lema"><em>\1</em></p>', cuerpo)
        # El título nunca se queda solo al pie: va unido al lema, al primer subtítulo y al primer párrafo
        m = re.match(r'\s*((?:<p class="lema">.*?</p>\s*)?(?:<h3>.*?</h3>\s*)?<p>.*?</p>)', cuerpo, flags=re.S)
        cabeza, resto = (m.group(1), cuerpo[m.end():]) if m else ("", cuerpo)
        return (f'<section class="cuerpo seguido" style="page:{self.pg_cap}">'
                f'<div class="cabeza"><h2 class="titulo" id="{ancla(n)}">{self.marca("s-" + n)}<span class="n">{n} ·</span> {esc(nombre)}</h2>'
                f"{cabeza}</div>{resto}</section>")

    def cierre(self, cap, secciones) -> str:
        bloques = []
        for titulo, cuerpo_md in secciones:
            primero = not bloques
            cls = "titulo" + ("" if primero else " segundo")
            if titulo.startswith("Consejos"):
                partes = re.split(r"^### (.+)$", cuerpo_md, flags=re.M)
                consejos = "".join(
                    f'<div class="consejo"><h3>{esc(partes[i].strip())}</h3>{md_html(partes[i + 1])}</div>'
                    for i in range(1, len(partes), 2))
                bloques.append(f'<h2 class="{cls}">{esc(titulo)}</h2>{md_html(partes[0])}'
                               f'<div class="consejos">{consejos}</div>')
            elif titulo.startswith("Comprobaciones"):
                bloques.append(f'<h2 class="{cls}">{esc(titulo)}</h2><div class="comprobaciones">{md_html(cuerpo_md)}</div>')
            elif titulo.startswith(("Siguiente paso", "Fin de la guía")):
                bloques.append(f'<div class="siguiente"><div class="aviso-etq">{esc(titulo)}</div>{md_html(cuerpo_md)}</div>')
            else:
                bloques.append(f'<h2 class="{cls}">{esc(titulo)}</h2>{md_html(cuerpo_md)}')
        h = "".join(bloques)
        # «Siguiente paso» no puede quedarse solo en una página: va unido al último punto de la lista anterior
        m = re.search(r'(<li>(?:(?!<li>).)*?</li>\s*)</ul>(\s*</div>)?\s*(<div class="siguiente">.*</div>)\s*$', h, flags=re.S)
        if m:
            cola = f'</ul>{m.group(2) or ""}<div class="junto"><ul>{m.group(1)}</ul>{m.group(3)}</div>'
            h = h[:m.start()] + cola
        return f'<section class="cuerpo seguido" style="page:{self.pg_cap}">{h}</section>'

    def capitulo(self, cap, n_total) -> str:
        # Todo el texto del capítulo fluye seguido en un mismo tipo de página (sin saltos entre apartados)
        self.pg_cap = self.pagina_con_cabecera(cap["titulo"], f"Capítulo {cap['num']}")
        secs = cap["secciones"]
        out = [self.apertura(cap, n_total, False)]
        cierre = []
        for t, c in secs:
            if t == "Estructura general":
                continue
            if t.startswith("Herramientas"):
                out.append(self.herramientas(cap, c))
            elif re.match(r"^\d+\.\d+ · ", t):
                out.append(self.paso(cap, t, c))
            else:
                cierre.append((t, c))
        if cierre:
            out.append(self.cierre(cap, cierre))
        return "\n".join(out)

    # ─── Páginas preliminares ──
    def preliminares(self, caps) -> str:
        md = (DOCS / "paso00_presentacion.md").read_text(encoding="utf-8").replace("\r\n", "\n")
        md = re.sub(r"<!--.*?-->", "", md, flags=re.S)
        pres, cred = md.split("# Créditos", 1)
        pres = re.sub(r"^# Presentación\s*", "", pres.strip()).replace("\n---", "")
        cred, agradec = cred.split("## Agradecimientos", 1)

        # Créditos: bloques "**Rol**\nnombres…" y después el texto legal
        bloques, legal = [], []
        for parr in [p.strip() for p in cred.strip().split("\n\n") if p.strip()]:
            m = re.match(r"^\*\*(.+?)\*\*\n(.+)$", parr, flags=re.S)
            if m:
                bloques.append(f'<div class="bloque"><strong>{esc(m.group(1))}</strong>'
                               + "<br>".join(esc(x) for x in m.group(2).split("\n")) + "</div>")
            else:
                legal.append(md_html(parr))
        indice = self.indice(caps)
        return f"""
<section class="portada">
  <div class="por-etq">Proyecto ADSIDEO · UPV / UNGE · Cátedra MADERAMEN</div>
  <h1 class="por-tit">Guía de autoconstrucción<br>de viviendas con madera<br><span>en Guinea Ecuatorial</span></h1>
  <div class="por-pie">
    <p>Un manual práctico, participativo y adaptado al clima tropical. Diseñado junto a comunidades locales en Bata y Malabo para construir viviendas seguras, sostenibles y dignas.</p>
    <div class="por-logos"><img src="logo_upv_t.png" alt=""><img src="logo_maderamen.png" alt=""><img src="logo_unge_t.png" alt=""><img src="logo_remar.png" alt=""></div>
  </div>
</section>
<section class="limpia cuerpo salto">
  <div class="pre-tit">{self.marca("creditos")}Créditos</div>
  <div class="creditos">{''.join(bloques)}</div>
  <div class="legal">{''.join(legal)}</div>
  <div class="agradec"><h3>Agradecimientos</h3>{md_html(agradec)}</div>
  <div class="logos">
    <img src="logo_upv.jpg" alt="UPV · CCD"><img src="logo_maderamen.png" alt="Cátedra MADERAMEN">
    <img src="logo_unge.png" alt="UNGE"><img src="logo_remar.png" alt="REMAR">
  </div>
</section>
<section class="limpia cuerpo salto presentacion">
  <div class="pre-tit">{self.marca("presentacion")}Presentación</div>
  {md_html(pres)}
</section>
{indice}"""

    def indice(self, caps) -> str:
        bloques = []
        for cap in caps:
            pc = self.paginas.get("cap-" + cap["num"], "")
            lineas = ""
            for t, _ in cap["secciones"]:
                if not re.match(r"^\d+\.\d+ · ", t):
                    continue
                n, nom = t.split(" · ", 1)
                lineas += (f'<a class="linea" href="#{ancla(n)}"><span class="sn">{n}</span><span class="st">{esc(nom)}</span>'
                           f'<span class="pt"></span><span class="sp">{self.paginas.get("s-" + n, "")}</span></a>')
            bloques.append(f'<div class="indice-cap"><a class="cab" href="#cap-{cap["num"]}"><span class="cn">{int(cap["num"]):02d}</span>'
                           f'<span class="ct">{esc(cap["titulo"])}</span><span class="cp">{pc}</span></a>{lineas}</div>')
        return f'<section class="limpia cuerpo salto indice"><div class="pre-tit">{self.marca("indice")}Índice</div>{"".join(bloques)}</section>'

    def documento(self) -> str:
        caps = [leer_capitulo(n) for n in CAPITULOS]
        prelim = self.preliminares(caps)
        cuerpo = "\n".join(self.capitulo(c, len(caps)) for c in caps)
        reglas = "\n".join(self.reglas_page)
        return f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<title>Guía de autoconstrucción de viviendas con madera en Guinea Ecuatorial</title>
<link rel="stylesheet" href="guia.css">
<style>
@page {{ @top-left {{ font: 300 7.5pt Montserrat, sans-serif; vertical-align: bottom; padding-bottom: 12.6mm; }}
        @top-right {{ font: 300 7.5pt Montserrat, sans-serif; color: #DC2F39; vertical-align: bottom; padding-bottom: 12.6mm; }} }}
{reglas}
</style></head>
<body>
{prelim}
{cuerpo}
</body></html>"""


def ancla(n: str) -> str:
    return "s-" + n.replace(".", "-")


# ─── Impresión ─────────────────────────────────────────────────
def chrome() -> str:
    for c in CHROME_CANDIDATOS:
        if Path(c).exists():
            return c
    sys.exit("No se encuentra Chrome ni Edge.")


def imprimir(html_txt: str, destino: Path):
    HTML.write_text(html_txt, encoding="utf-8")
    subprocess.run([chrome(), "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                    "--run-all-compositor-stages-before-draw", "--virtual-time-budget=8000",
                    f"--print-to-pdf={destino}", HTML.as_uri()],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def localizar_marcas(pdf: Path) -> dict:
    res = {}
    with fitz.open(pdf) as d:
        for i, p in enumerate(d):
            for m in re.findall(r"§([^§]+)§", p.get_text()):
                res.setdefault(m.lower(), i + 1)   # los títulos en mayúsculas cambian el texto de la marca
    return res


def main():
    tmp = AQUI / "_pasada.pdf"
    caps = [leer_capitulo(n)["num"] for n in CAPITULOS]
    blancos, despues, paginas = set(), set(), {}
    # Las aperturas caen en la página que toque (sin páginas en blanco); una pasada para localizar
    # páginas (índice y lado de las pestañas) y otra final. Quitar las marcas no mueve nada.
    for _ in range(2):
        imprimir(Maqueta(paginas, frozenset(blancos), frozenset(despues)).documento(), tmp)
        paginas = localizar_marcas(tmp)
    # Pasada final con el índice ya numerado. Las marcas solo sirven para localizar
    # páginas (van en posición absoluta: quitarlas no mueve nada)
    final_html = re.sub(r'<span class="marca">§[^§]+§</span>', "", Maqueta(paginas, frozenset(blancos), frozenset(despues)).documento())
    imprimir(final_html, tmp)

    caps_d = [leer_capitulo(n) for n in CAPITULOS]
    with fitz.open(tmp) as out:
        out.set_metadata({"title": "Guía de autoconstrucción de viviendas con madera en Guinea Ecuatorial",
                          "author": "Cátedra MADERAMEN · Universitat Politècnica de València"})
        # Marcadores (panel lateral del lector de PDF)
        toc = []
        for nombre, marca in (("Créditos", "creditos"), ("Presentación", "presentacion"), ("Índice", "indice")):
            if marca in paginas:
                toc.append([1, nombre, paginas[marca]])
        for c in caps_d:
            toc.append([1, f'{c["num"]} · {c["titulo"]}', paginas["cap-" + c["num"]]])
            for t, _ in c["secciones"]:
                if re.match(r"^\d+\.\d+ · ", t) and "s-" + t.split(" · ")[0] in paginas:
                    toc.append([2, t, paginas["s-" + t.split(" · ")[0]]])
        out.set_toc(toc)
        destino = SALIDA
        try:
            out.save(destino, garbage=3, deflate=True)
        except Exception:
            # El PDF está abierto en un visor (Windows lo bloquea): se guarda con otro nombre
            destino = SALIDA.with_name(SALIDA.stem + "_nuevo.pdf")
            out.save(destino, garbage=3, deflate=True)
            print(f"AVISO: {SALIDA.name} está abierto; guardado como {destino.name}")
        n = out.page_count
    # Copia para la descarga de la web (guia-GE/documentos/)
    web = AQUI.parents[2] / "documentos" / SALIDA.name
    if web.parent.is_dir():
        import shutil
        shutil.copyfile(destino, web)
        print(f"Copiado a {web.relative_to(AQUI.parents[3])}")
    tmp.unlink(missing_ok=True)
    print(f"{SALIDA.name}: {n} páginas")
    for k in sorted(paginas, key=lambda k: paginas[k]):
        print(f"  {k:10s} p. {paginas[k]}")


if __name__ == "__main__":
    main()
