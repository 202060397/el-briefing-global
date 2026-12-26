# El Briefing Global — Periódico Geopolítico, Económico y de Mercados

Aplicación web interactiva diseñada para leer cada mañana un resumen concreto de noticias **internacionales, nacionales (México), estatales y regionales**, con anuncios oficiales (**DOF, Banxico, INEGI, Gacetas estatales**), seguimiento de **bolsas y mercados**, lectura en voz alta, archivo histórico y automatización diaria.

---

## Estructura del proyecto

```text
El Briefing Global/
├── index.html                           # Interfaz principal (mejorada y sin errores)
├── el_briefing_global_...html           # Respaldo original sin modificar
├── data/
│   ├── sources.json                     # Fuentes RSS y portales oficiales (12 estados)
│   ├── latest.json / latest.js          # Edición más reciente
│   ├── markets.json / markets.js        # Macro-indicadores, metales, divisas y acciones
│   └── archive/
│       ├── index.json / index.js        # Índice de ediciones históricas (hasta 90 días)
│       └── YYYY-MM-DD.json              # Ediciones guardadas por fecha
├── scripts/
│   ├── fetch_daily_briefing.py          # Script Python sin dependencias externas (RSS + Yahoo + IA opcional)
│   └── run_local_server.ps1             # Servidor local Windows PowerShell (sin instalar Python ni Node)
├── .github/workflows/
│   └── daily-briefing.yml               # Automatización diaria gratuita en GitHub Actions + GitHub Pages
└── docs/
    └── prompt_claude_pro.md             # Prompt maestro para usar tu suscripción Claude Pro
```

---

## Opción 1: Abrirlo hoy mismo en tu PC

- **Forma rápida:** haz doble clic en [index.html](index.html). Gracias a los archivos `data/*.js`, carga incluso desde `file://` sin errores de CORS.
- **Forma recomendada (servidor local):** ejecuta en PowerShell dentro de esta carpeta:
  ```powershell
  .\scripts\run_local_server.ps1
  ```
  Esto abre `http://localhost:8080/` y te permite cargar `data/*.json` frescos cada vez que actualices.

---

## Opción 2: Automatizarlo gratis todos los días (Recomendado)

Con **GitHub Actions + GitHub Pages** tu periódico se actualiza **todos los días a las 06:00 AM (hora del centro de México)** sin dejar tu computadora prendida, y lo puedes leer desde tu PC o celular con un enlace privado/público.

1. Crea un repositorio en GitHub (puede ser público para GitHub Pages gratuito en cualquier plan).
2. Sube los archivos de esta carpeta:
   ```powershell
   git init
   git add .
   git commit -m "Versión inicial El Briefing Global"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/el-briefing-global.git
   git push -u origin main
   ```
3. En GitHub, ve a **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. *(Opcional, para resúmenes redactados por IA y datos oficiales de Banxico)* ve a **Settings → Secrets and variables → Actions** y agrega cualquiera de estos secretos:
   - `GEMINI_API_KEY`: clave gratuita de [Google AI Studio](https://aistudio.google.com/).
   - `ANTHROPIC_API_KEY`: clave de [Anthropic Console](https://console.anthropic.com/) (pago por uso, distinta de Claude Pro).
   - `BANXICO_TOKEN`: token gratuito del [Sistema de Información Económica (SIE) de Banxico](https://www.banxico.org.mx/SieAPIRest/service/v1/) para FIX, Tasa objetivo y CETES 28 días.
   - *(Variable opcional)* `BRIEFING_STATES`: por ejemplo `Veracruz,Ciudad de México,Nuevo León` si quieres limitar la descarga estatal.
5. Ve a **Actions → Actualizar El Briefing Global → Run workflow** para ejecutar la primera edición real al instante.

> **Seguridad:** Nunca pegues tus API keys dentro de `index.html` ni las subas al repositorio. Úsalas en **GitHub Secrets** (para automatización) o en el modal **Configurar → IA** de tu navegador (solo se guardan en tu `localStorage` local).

---

## Opción 3: Usarlo con tu suscripción de Claude Pro (sin costo extra de API)

1. En `index.html`, haz clic en **Configurar (⚙) → Claude Pro**.
2. Pulsa **Copiar Prompt Maestro** (se personaliza automáticamente con tu estado y región).
3. Pégalo en **Claude Pro** (con búsqueda web activada). También puedes guardarlo como *Project* en Claude Pro o ejecutarlo a diario.
4. Copia el JSON que devuelve Claude y pégalo en el recuadro **Importar edición JSON** → **Cargar edición**.
5. La edición quedará guardada en tu archivo histórico local y podrás leerla, filtrarla, escucharla en audio o imprimirla en PDF.

---

## Opción 4: Actualizar noticias en vivo desde el navegador

Haz clic en el botón **Actualizar RSS** en la barra superior de la aplicación. Intentará leer los feeds públicos definidos en `data/sources.json` (plus cualquier feed RSS personalizado que agregues en **Configurar → Fuentes y RSS**) usando un conversor JSON público compatible con CORS (`api.rss2json.com`) y combinará los resultados en tu edición actual.

*Nota:* algunos portales gubernamentales o periódicos bloquean lectores externos por CORS o rate limits; por eso la **Opción 2 (GitHub Actions + Python)** es la más confiable para uso diario.

---

## Funcionalidades incluidas

- **5 paletas editoriales** (*Financial Times*, *The Economist*, *New York Times*, *Bloomberg Terminal*, *Monocle / Nórdico*) y ajuste de fuente (`A− / A / A+`).
- **4 niveles geográficos reales** (*Internacional*, *México*, *Estatal*, *Regional*) con **12 estados** y sus regiones/gacetas oficiales reales.
- **5 temas**: *Geopolítica*, *Economía y Bolsas*, *Políticas Públicas*, *Empresas* y *Anuncios Oficiales*, más filtro rápido **"Solo Oficiales"**.
- **Progreso de lectura** (marcar notas como leídas), **vista cuadrícula / lista compacta**, **ordenamiento** y **notas personales** en artículos guardados (persisten entre ediciones).
- **Resumen matutino en audio** (Web Speech API en español), **copiar digest para WhatsApp/Markdown** e **impresión limpia en PDF**.
- **Bolsa de Valores y Mercados**: índices (BMV, EE. UU., Shanghái), metales, energía, bonos, divisas, macro-indicadores monetarios, tabla ordenable, **favoritos (★)**, **agregar emisoras personalizadas**, noticias relacionadas por activo y gráficas históricas (`1M/3M/6M/1A/5A`) con métricas del periodo.
- **Asistente IA flotante** (*Pregúntale a la IA*) compatible con **Gemini API**, **Claude API** o modo local inteligente, con protección contra XSS y contexto dinámico (notas filtradas, nota específica, guardadas o por temas).
