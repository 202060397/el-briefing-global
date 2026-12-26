/* =========================================================================
   El Briefing Global — Lógica principal (modular, segura y sin duplicados)
   ========================================================================= */
(() => {
    "use strict";

    // ---------------------------------------------------------------------
    // 1. CONSTANTES Y MAPEO DE ESTADOS / REGIONES
    // ---------------------------------------------------------------------
    const STORAGE_KEYS = {
        state: "briefing_global_state",
        theme: "briefing_global_palette",
        fontScale: "briefing_global_font_scale",
        savedIds: "briefing_global_saved",
        savedSnapshots: "briefing_global_saved_snapshots",
        personalNotes: "briefing_global_personal_notes",
        readIds: "briefing_global_read_ids",
        viewMode: "briefing_global_view_mode",
        sortBy: "briefing_global_sort_by",
        watchlist: "briefing_global_watchlist",
        customTickers: "briefing_global_custom_tickers",
        customFeeds: "briefing_global_custom_feeds",
        importedEditions: "briefing_global_imported_editions",
        aiConfig: "briefing_global_ai_config"
    };

    const CATEGORIES = [
        "Todos los temas",
        "Geopolítica",
        "Economía y Bolsas",
        "Políticas Públicas",
        "Empresas",
        "Anuncios Oficiales"
    ];

    const FALLBACK_STATES_META = {
        "Veracruz": { region: "Golfo y Corredor Interoceánico", gazetteName: "Gaceta Oficial de Veracruz", gazetteUrl: "https://www.veracruz.gob.mx/gaceta-oficial/" },
        "Ciudad de México": { region: "Valle de México y Zona Centro", gazetteName: "Gaceta Oficial CDMX", gazetteUrl: "https://data.consejeria.cdmx.gob.mx/" },
        "Nuevo León": { region: "Noreste y Corredor Industrial T-MEC", gazetteName: "Periódico Oficial NL", gazetteUrl: "https://www.nl.gob.mx/" },
        "Jalisco": { region: "Occidente y Pacífico Industrial", gazetteName: "Periódico Oficial de Jalisco", gazetteUrl: "https://periodicooficial.jalisco.gob.mx/" },
        "Puebla": { region: "Centro-Oriente y Eje Automotriz", gazetteName: "Periódico Oficial de Puebla", gazetteUrl: "https://periodicooficial.puebla.gob.mx/" },
        "Yucatán": { region: "Península de Yucatán y Sureste", gazetteName: "Diario Oficial de Yucatán", gazetteUrl: "https://www.yucatan.gob.mx/gobierno/diario_oficial.php" },
        "Guanajuato": { region: "Corredor Industrial del Bajío", gazetteName: "Periódico Oficial de Guanajuato", gazetteUrl: "https://periodico.guanajuato.gob.mx/" },
        "Baja California": { region: "Frontera Noroeste y Pacífico", gazetteName: "Periódico Oficial de Baja California", gazetteUrl: "https://www.bajacalifornia.gob.mx/" },
        "Querétaro": { region: "Bajío Aeroespacial y Centros de Datos", gazetteName: "La Sombra de Arteaga (Qro)", gazetteUrl: "https://lasombradearteaga.segobqueretaro.gob.mx/" },
        "Chihuahua": { region: "Frontera Norte y Manufactura Exportadora", gazetteName: "Periódico Oficial de Chihuahua", gazetteUrl: "https://www.chihuahua.gob.mx/" },
        "Estado de México": { region: "Valle de México y Corredor Logístico", gazetteName: "Gaceta del Gobierno (Edomex)", gazetteUrl: "https://legislacion.edomex.gob.mx/gacetas" },
        "Tabasco": { region: "Sureste Energético y Golfo Sur", gazetteName: "Periódico Oficial de Tabasco", gazetteUrl: "https://tabasco.gob.mx/PeriodicoOficial" }
    };

    const FALLBACK_OFFICIAL_PORTALS = [
        { level: "Internacional", name: "Federal Reserve (EE. UU.)", url: "https://www.federalreserve.gov/newsevents/pressreleases.htm", desc: "Comunicados FOMC y tasas" },
        { level: "Internacional", name: "Banco Central Europeo (BCE)", url: "https://www.ecb.europa.eu/press/html/index.en.html", desc: "Política monetaria eurozona" },
        { level: "Internacional", name: "FMI — Comunicados", url: "https://www.imf.org/es/News", desc: "Perspectivas económicas globales" },
        { level: "Internacional", name: "Reuters Markets", url: "https://www.reuters.com/markets/", desc: "Noticias y precios globales" },
        { level: "Internacional", name: "Financial Times", url: "https://www.ft.com/", desc: "Geopolítica y finanzas" },
        { level: "México", name: "Diario Oficial de la Federación (DOF)", url: "https://www.dof.gob.mx/", desc: "Decretos, leyes y reglas fiscales" },
        { level: "México", name: "Banxico — Comunicados", url: "https://www.banxico.org.mx/publicaciones-y-prensa/comunicados/comunicados-prensa.html", desc: "Política monetaria y FIX" },
        { level: "México", name: "INEGI — Sala de Prensa", url: "https://www.inegi.org.mx/sala-de-prensa/", desc: "Inflación, PIB, empleo e IGAE" },
        { level: "México", name: "SHCP — Prensa y Finanzas Públicas", url: "https://www.gob.mx/shcp", desc: "Presupuesto y deuda pública" },
        { level: "México", name: "Bolsa Mexicana de Valores (BMV)", url: "https://www.bmv.com.mx/", desc: "Eventos relevantes de emisoras" }
    ];

    const DEFAULT_RSS_FEEDS = [
        { id: "dof-sumario", name: "Diario Oficial de la Federación (DOF)", level: "México", category: "Anuncios Oficiales", isOfficial: true, url: "https://dof.gob.mx/sumario.xml", maxItems: 5 },
        { id: "el-economista", name: "El Economista", level: "México", category: "Economía y Bolsas", isOfficial: false, url: "https://www.eleconomista.com.mx/rss/ultimas-noticias", maxItems: 5 },
        { id: "el-financiero", name: "El Financiero", level: "México", category: "Empresas", isOfficial: false, url: "https://www.elfinanciero.com.mx/arc/outboundfeeds/rss/?outputType=xml", maxItems: 5 },
        { id: "bbc-mundo", name: "BBC Mundo", level: "Internacional", category: "Geopolítica", isOfficial: false, url: "https://feeds.bbci.co.uk/mundo/rss.xml", maxItems: 5 },
        { id: "elpais-economia", name: "EL PAÍS Economía", level: "Internacional", category: "Economía y Bolsas", isOfficial: false, url: "https://feeds.elpais.com/mrss-s/pages/elpais/portada/economia", maxItems: 4 },
        { id: "cnbc-economy", name: "CNBC Global Economy", level: "Internacional", category: "Economía y Bolsas", isOfficial: false, url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258", maxItems: 4 }
    ];

    // ---------------------------------------------------------------------
    // 2. HELPERS DE SEGURIDAD Y STORAGE
    // ---------------------------------------------------------------------
    function loadJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return fallback;
            const parsed = JSON.parse(raw);
            return parsed ?? fallback;
        } catch {
            return fallback;
        }
    }

    function saveJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // Quota o modo privado
        }
    }

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function safeUrl(raw) {
        const s = String(raw || "").trim();
        if (!s) return "#";
        try {
            const u = new URL(s, window.location.href);
            if (u.protocol === "https:" || u.protocol === "http:") {
                return u.href;
            }
        } catch {
            // Ignorar URL inválida
        }
        return "#";
    }

    function $(id) {
        return document.getElementById(id);
    }

    function showToast(message, isError = false) {
        const container = $("toastContainer");
        if (!container) return;
        const el = document.createElement("div");
        el.className = `pointer-events-auto px-4 py-2.5 rounded-lg shadow-lg border text-xs font-semibold transition-all duration-200 toast-enter ${
            isError
                ? "bg-red-700 text-white border-red-800"
                : "bg-bgCard text-textMain border-accent"
        }`;
        el.textContent = message;
        container.appendChild(el);
        requestAnimationFrame(() => {
            el.classList.remove("toast-enter");
            el.classList.add("toast-visible");
        });
        setTimeout(() => {
            el.classList.remove("toast-visible");
            el.classList.add("toast-enter");
            setTimeout(() => el.remove(), 220);
        }, 3200);
    }

    // ---------------------------------------------------------------------
    // 3. ESTADO GLOBAL
    // ---------------------------------------------------------------------
    const appState = {
        page: "news",
        selectedState: localStorage.getItem(STORAGE_KEYS.state) || "Veracruz",
        theme: localStorage.getItem(STORAGE_KEYS.theme) || "ft",
        fontScale: parseFloat(localStorage.getItem(STORAGE_KEYS.fontScale) || "1") || 1,
        level: "Todas",
        category: "Todos los temas",
        officialOnly: false,
        search: "",
        showSavedOnly: false,
        viewMode: localStorage.getItem(STORAGE_KEYS.viewMode) || "grid",
        sortBy: localStorage.getItem(STORAGE_KEYS.sortBy) || "recent",

        savedIds: loadJSON(STORAGE_KEYS.savedIds, []),
        savedSnapshots: loadJSON(STORAGE_KEYS.savedSnapshots, {}),
        personalNotes: loadJSON(STORAGE_KEYS.personalNotes, {}),
        readIds: loadJSON(STORAGE_KEYS.readIds, []),

        watchlist: loadJSON(STORAGE_KEYS.watchlist, ["WALMEX.MX", "NVDA"]),
        customTickers: loadJSON(STORAGE_KEYS.customTickers, []),
        customFeeds: loadJSON(STORAGE_KEYS.customFeeds, []),
        importedEditions: loadJSON(STORAGE_KEYS.importedEditions, {}),
        aiConfig: loadJSON(STORAGE_KEYS.aiConfig, { provider: "local", model: "", apiKey: "" }),

        sourcesConfig: null,
        archiveIndex: [],
        activeEditionId: null,
        currentEdition: null,
        marketsData: null,

        exchangeFilter: "Todas",
        stockSearch: "",
        stockSort: { key: "changePct", dir: "desc" },
        activeAssetKey: "IPC",
        timeframe: "6M",

        aiSingleNoteId: null,
        activeModalItemId: null,
        isSpeaking: false
    };

    let historyChartInstance = null;

    // ---------------------------------------------------------------------
    // 4. ACCESO A DATOS (EDITION, ARCHIVE, SOURCES, MARKETS)
    // ---------------------------------------------------------------------
    function getStateMeta(stateName) {
        if (appState.sourcesConfig?.states?.[stateName]) {
            const s = appState.sourcesConfig.states[stateName];
            return {
                region: s.region || stateName,
                gazetteName: s.officialGazette?.name || `Gaceta de ${stateName}`,
                gazetteUrl: s.officialGazette?.url || "#",
                localFeeds: s.localFeeds || [],
                regionalQuery: s.regionalQuery || ""
            };
        }
        return FALLBACK_STATES_META[stateName] || { region: stateName, gazetteName: `Portal oficial ${stateName}`, gazetteUrl: "#", localFeeds: [], regionalQuery: "" };
    }

    function getCurrentEditionNews() {
        return Array.isArray(appState.currentEdition?.news) ? appState.currentEdition.news : [];
    }

    function getAllKnownNewsMap() {
        const map = new Map();
        Object.values(appState.savedSnapshots).forEach((item) => {
            if (item?.id) map.set(item.id, item);
        });
        Object.values(appState.importedEditions).forEach((ed) => {
            (ed?.news || []).forEach((item) => {
                if (item?.id) map.set(item.id, item);
            });
        });
        getCurrentEditionNews().forEach((item) => {
            if (item?.id) map.set(item.id, item);
        });
        return map;
    }

    function findArticleById(id) {
        return getAllKnownNewsMap().get(id) || null;
    }

    function getMarketAssets() {
        return appState.marketsData?.assets || {};
    }

    function getAllStocks() {
        const base = Array.isArray(appState.marketsData?.stocks) ? appState.marketsData.stocks : [];
        return [...base, ...appState.customTickers];
    }

    function findActiveAsset() {
        const assets = getMarketAssets();
        if (assets[appState.activeAssetKey]) return assets[appState.activeAssetKey];
        const st = getAllStocks().find((s) => s.ticker === appState.activeAssetKey);
        if (st) return st;
        const firstKey = Object.keys(assets)[0];
        if (firstKey) return assets[firstKey];
        return null;
    }

    async function fetchJsonSafe(path) {
        if (window.location.protocol === "file:") return null;
        try {
            const res = await fetch(`${path}?_t=${Date.now()}`, { cache: "no-store" });
            if (!res.ok) return null;
            return await res.json();
        } catch {
            return null;
        }
    }

    async function loadInitialData() {
        // 1. Sources config (solo vía http/https)
        const remoteSources = await fetchJsonSafe("data/sources.json");
        if (remoteSources) appState.sourcesConfig = remoteSources;

        // 2. Markets
        const remoteMarkets = await fetchJsonSafe("data/markets.json");
        appState.marketsData = remoteMarkets || window.BRIEFING_LIVE_MARKETS || {
            schemaVersion: "1.0",
            asOfLabel: "Sin datos",
            mode: "reference",
            macroIndicators: [],
            assets: {},
            stocks: []
        };

        // 3. Archive index
        const remoteIndex = await fetchJsonSafe("data/archive/index.json");
        const baseIndex = remoteIndex?.editions || window.BRIEFING_ARCHIVE_INDEX?.editions || [];

        // 4. Latest edition
        const remoteLatest = await fetchJsonSafe("data/latest.json");
        const baseLatest = remoteLatest || window.BRIEFING_LIVE_DATA || {
            schemaVersion: "1.0",
            id: "empty",
            date: "2026-12-25",
            dateLabel: "Viernes, 25 de diciembre de 2026",
            editionType: "demo",
            sourceLabel: "Sin edición cargada",
            briefSubtitle: "Ejecuta actualización o importa desde Claude Pro",
            briefs: [],
            news: []
        };

        // Combinar índice remoto/seed con ediciones importadas localmente
        const mergedMap = new Map();
        Object.values(appState.importedEditions).forEach((ed) => {
            if (ed?.id) {
                mergedMap.set(ed.id, {
                    id: ed.id,
                    label: `${ed.id} (${ed.editionType === "claude-pro" ? "Claude Pro" : ed.editionType === "live-rss" ? "RSS en vivo" : "Importada"})`,
                    dateLabel: ed.dateLabel || ed.id,
                    editionType: ed.editionType || "manual",
                    source: "local"
                });
            }
        });
        baseIndex.forEach((entry) => {
            if (entry?.id && !mergedMap.has(entry.id)) {
                mergedMap.set(entry.id, { ...entry, source: "file" });
            }
        });
        if (baseLatest?.id && !mergedMap.has(baseLatest.id)) {
            mergedMap.set(baseLatest.id, {
                id: baseLatest.id,
                label: `Hoy (${baseLatest.id})`,
                dateLabel: baseLatest.dateLabel,
                editionType: baseLatest.editionType,
                path: "data/latest.json",
                source: "file"
            });
        }

        appState.archiveIndex = Array.from(mergedMap.values()).sort((a, b) => String(b.id).localeCompare(String(a.id)));

        // Elegir la edición más reciente (priorizando importada de hoy si existe y es más nueva)
        const newestEntry = appState.archiveIndex[0];
        if (newestEntry && newestEntry.source === "local" && appState.importedEditions[newestEntry.id]) {
            appState.currentEdition = appState.importedEditions[newestEntry.id];
            appState.activeEditionId = newestEntry.id;
        } else {
            appState.currentEdition = baseLatest;
            appState.activeEditionId = baseLatest.id;
        }
    }

    async function selectEdition(editionId) {
        if (appState.importedEditions[editionId]) {
            appState.currentEdition = appState.importedEditions[editionId];
            appState.activeEditionId = editionId;
        } else {
            const meta = appState.archiveIndex.find((e) => e.id === editionId);
            if (meta?.path && window.location.protocol !== "file:") {
                const loaded = await fetchJsonSafe(meta.path);
                if (loaded) {
                    appState.currentEdition = loaded;
                    appState.activeEditionId = editionId;
                } else {
                    showToast("No se pudo cargar esa edición histórica.", true);
                    return;
                }
            } else if (editionId === window.BRIEFING_LIVE_DATA?.id) {
                appState.currentEdition = window.BRIEFING_LIVE_DATA;
                appState.activeEditionId = editionId;
            } else {
                showToast("Para abrir ediciones históricas usa el servidor local o GitHub Pages.", true);
                if ($("editionSelect")) $("editionSelect").value = appState.activeEditionId;
                return;
            }
        }
        appState.showSavedOnly = false;
        renderEditionSelect();
        updateSavedBadge();
        renderBriefs();
        renderNewsFilters();
        renderNews();
        populateSingleNoteSelect();
        if (appState.page === "markets") renderRelatedAssetNews();
    }

    // ---------------------------------------------------------------------
    // 5. TEMA, FUENTE, NAVEGACIÓN Y TICKER
    // ---------------------------------------------------------------------
    function applyTheme(theme) {
        appState.theme = theme || "ft";
        document.documentElement.setAttribute("data-theme", appState.theme);
        localStorage.setItem(STORAGE_KEYS.theme, appState.theme);
        if ($("themeSelect")) $("themeSelect").value = appState.theme;
        if (appState.page === "markets") renderHistoryChart();
    }

    function applyFontScale(scale) {
        const clamped = Math.min(1.32, Math.max(0.84, Number(scale) || 1));
        appState.fontScale = clamped;
        document.documentElement.style.setProperty("--font-scale", String(clamped));
        localStorage.setItem(STORAGE_KEYS.fontScale, String(clamped));
    }

    function switchPage(page) {
        appState.page = page;
        const newsPage = $("pageNews");
        const marketsPage = $("pageMarkets");
        const tabNews = $("tabNewsBtn");
        const tabMarkets = $("tabMarketsBtn");

        const activeCls = "nav-tab flex items-center gap-2 px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider border-t-4 transition rounded-t-md bg-bgCard text-textMain border-accent -mb-[2px]";
        const idleCls = "nav-tab flex items-center gap-2 px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-bold uppercase tracking-wider border-t-4 border-transparent text-textMuted hover:text-textMain hover:bg-bgSub/60 transition rounded-t-md -mb-[2px]";

        if (page === "markets") {
            newsPage.classList.add("hidden");
            marketsPage.classList.remove("hidden");
            tabNews.setAttribute("aria-selected", "false");
            tabMarkets.setAttribute("aria-selected", "true");
            tabNews.className = idleCls;
            tabMarkets.className = activeCls;
            renderMarketsPage();
        } else {
            marketsPage.classList.add("hidden");
            newsPage.classList.remove("hidden");
            tabNews.setAttribute("aria-selected", "true");
            tabMarkets.setAttribute("aria-selected", "false");
            tabNews.className = activeCls;
            tabMarkets.className = idleCls;
        }
    }

    function updateAiProviderLabels() {
        const { provider, model } = appState.aiConfig;
        let label = "Modo local";
        if (provider === "gemini") label = `Gemini (${model || "gemini-2.5-flash"})`;
        if (provider === "claude") label = `Claude (${model || "claude-sonnet-4-20250514"})`;

        const drawerLabel = $("aiDrawerProviderLabel");
        if (drawerLabel) drawerLabel.textContent = provider === "local" ? "Modo local · configurable en ⚙" : `${label} · activo`;

        const panelTitle = $("analysisPanelTitle");
        if (panelTitle) {
            panelTitle.textContent = provider === "gemini"
                ? "Análisis y Proyección — Gemini"
                : provider === "claude"
                    ? "Análisis y Proyección — Claude"
                    : "Análisis y Proyección — IA";
        }
    }

    function renderEditionSelect() {
        const sel = $("editionSelect");
        if (!sel) return;
        sel.innerHTML = appState.archiveIndex.map((ed) => {
            const selected = ed.id === appState.activeEditionId ? "selected" : "";
            return `<option value="${escapeHtml(ed.id)}" ${selected}>${escapeHtml(ed.label || ed.id)}</option>`;
        }).join("");
    }

    function renderTicker() {
        const track = $("tickerTrack");
        const dot = $("tickerDot");
        const assets = getMarketAssets();
        if (!track) return;

        const isLive = appState.marketsData?.mode === "live";
        if (dot) {
            dot.className = `w-1.5 h-1.5 rounded-full ${isLive ? "bg-emerald-400 animate-pulse" : "bg-amber-300"}`;
        }

        const keys = ["SPX", "IXIC", "IPC", "SSE", "XAU", "XAG", "USDMXN", "WTI"];
        const items = keys
            .filter((k) => assets[k])
            .map((k) => {
                const a = assets[k];
                const up = Number(a.changePct) >= 0;
                const price = Number(a.price).toLocaleString("en-US", {
                    minimumFractionDigits: a.price < 2.5 ? 4 : 2,
                    maximumFractionDigits: a.price < 2.5 ? 4 : 2
                });
                return `<span class="inline-flex items-center gap-1.5 px-4 py-1.5 font-mono text-[11px] whitespace-nowrap">
                    <span class="font-bold opacity-80">${escapeHtml(a.ticker)}</span>
                    <span>${escapeHtml(a.currency || "")}${price}</span>
                    <span class="${up ? "text-emerald-400" : "text-rose-400"} font-bold">${up ? "▲" : "▼"} ${up ? "+" : ""}${Number(a.changePct).toFixed(2)}%</span>
                </span>`;
            })
            .join("");

        track.innerHTML = items + items;
    }

    function buildSparklineSVG(data, isUp) {
        if (!Array.isArray(data) || data.length < 2) return "";
        const w = 64, h = 24;
        const min = Math.min(...data);
        const max = Math.max(...data);
        const span = max - min || 1;
        const pts = data
            .map((v, i) => {
                const x = (i / (data.length - 1)) * w;
                const y = h - ((v - min) / span) * (h - 4) - 2;
                return `${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
        const color = isUp ? "var(--pos)" : "var(--neg)";
        return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="shrink-0 overflow-visible"><polyline fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
    }

    function getBiasBadgeClass(bias) {
        const b = String(bias || "").toLowerCase();
        if (b.includes("alcista")) return "bias-pos";
        if (b.includes("bajista") || b.includes("cauteloso")) return "bias-neg";
        return "bias-neu";
    }

    function updateSavedBadge() {
        const badge = $("savedCountBadge");
        if (badge) badge.textContent = String(appState.savedIds.length);
        const btn = $("toggleSavedBtn");
        if (btn) {
            btn.classList.toggle("border-accent", appState.showSavedOnly);
            btn.classList.toggle("bg-bgSub", appState.showSavedOnly);
        }
    }

    // ---------------------------------------------------------------------
    // 6. PÁGINA 1: EDICIÓN DIARIA
    // ---------------------------------------------------------------------
    function renderDataStatusPill() {
        const pill = $("dataStatusPill");
        if (!pill || !appState.currentEdition) return;
        const ed = appState.currentEdition;
        pill.textContent = ed.sourceLabel || (ed.editionType === "demo" ? "Edición demo" : "Edición cargada");
        if (ed.editionType === "automated" || ed.editionType === "live-rss") {
            pill.className = "px-2 py-0.5 rounded-full text-[10px] font-bold border badge-official";
        } else if (ed.editionType === "claude-pro") {
            pill.className = "px-2 py-0.5 rounded-full text-[10px] font-bold border bias-pos";
        } else {
            pill.className = "px-2 py-0.5 rounded-full text-[10px] font-bold border border-borderCol bg-bgCard text-textMuted";
        }
    }

    function renderBriefs() {
        const ed = appState.currentEdition;
        if (!ed) return;
        const meta = getStateMeta(appState.selectedState);
        $("currentDateLabel").textContent = ed.dateLabel || ed.date || "";
        const providerNote = ed.aiProviderUsed ? ` • Resumen: ${ed.aiProviderUsed}` : "";
        $("briefSubtitle").textContent = `${ed.briefSubtitle || "3 claves ejecutivas"} • ${appState.selectedState} (${meta.region})${providerNote}`;
        renderDataStatusPill();

        const briefs = Array.isArray(ed.briefs) && ed.briefs.length > 0
            ? ed.briefs
            : [{ tag: "Info", text: "Haz clic en Actualizar RSS o importa una edición desde Claude Pro para poblar el resumen ejecutivo." }];

        $("executiveBriefList").innerHTML = briefs.map((b) => {
            const tagText = b.tag === "Estatal" ? appState.selectedState : b.tag;
            return `<li class="flex items-start gap-2.5">
                <span class="mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-bgSub text-accent shrink-0 border border-borderCol">${escapeHtml(tagText)}</span>
                <span>${escapeHtml(b.text)}</span>
            </li>`;
        }).join("");
    }

    function matchesSelectedState(item) {
        if (item.level !== "Estatal" && item.level !== "Regional") return true;
        if (!item.stateName) return true; // Notas importadas sin stateName se muestran en cualquier estado
        return item.stateName === appState.selectedState;
    }

    function getEditionVisibleNews() {
        return getCurrentEditionNews().filter(matchesSelectedState);
    }

    function getFilteredNews() {
        const sourceList = appState.showSavedOnly
            ? appState.savedIds.map((id) => findArticleById(id)).filter(Boolean)
            : getEditionVisibleNews();

        const q = appState.search.trim().toLowerCase();

        const filtered = sourceList.filter((item) => {
            const okLvl = appState.showSavedOnly || appState.level === "Todas" || item.level === appState.level;
            const okCat = appState.category === "Todos los temas" || item.category === appState.category;
            const okOff = !appState.officialOnly || Boolean(item.isOfficial) || item.category === "Anuncios Oficiales";
            const okQ = !q ||
                (item.title || "").toLowerCase().includes(q) ||
                (item.summary || "").toLowerCase().includes(q) ||
                (item.source || "").toLowerCase().includes(q) ||
                (item.category || "").toLowerCase().includes(q) ||
                (item.tags || []).some((t) => String(t).toLowerCase().includes(q));
            return okLvl && okCat && okOff && okQ;
        });

        const sorted = [...filtered];
        if (appState.sortBy === "official") {
            sorted.sort((a, b) => Number(Boolean(b.isOfficial)) - Number(Boolean(a.isOfficial)) || String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
        } else if (appState.sortBy === "source") {
            sorted.sort((a, b) => String(a.source || "").localeCompare(String(b.source || ""), "es"));
        } else {
            sorted.sort((a, b) => String(b.publishedAt || "").localeCompare(String(a.publishedAt || "")));
        }
        return sorted;
    }

    function renderNewsFilters() {
        const meta = getStateMeta(appState.selectedState);
        const zoneOptions = [
            { key: "Todas", label: "Todas" },
            { key: "Internacional", label: "Internacional" },
            { key: "México", label: "México" },
            { key: "Estatal", label: `Estatal (${appState.selectedState})` },
            { key: "Regional", label: `Regional (${meta.region.split(" y ")[0]})` }
        ];

        $("levelFilters").innerHTML = zoneOptions.map((z) => {
            const active = appState.level === z.key && !appState.showSavedOnly;
            return `<button type="button" data-level="${escapeHtml(z.key)}" class="level-btn px-3 py-1.5 rounded-md text-xs font-bold border transition cursor-pointer ${
                active ? "bg-accent text-accentText border-accent" : "bg-bgSub/60 text-textMain border-borderCol hover:border-textMain"
            }">${escapeHtml(z.label)}</button>`;
        }).join("");

        $("categoryFilters").innerHTML = CATEGORIES.map((cat) => {
            const active = appState.category === cat;
            return `<button type="button" data-category="${escapeHtml(cat)}" class="cat-btn px-3 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer ${
                active ? "bg-accent2 text-white border-accent2" : "bg-bgCard text-textMuted border-borderCol hover:border-textMain hover:text-textMain"
            }">${escapeHtml(cat)}</button>`;
        }).join("");

        const isGrid = appState.viewMode === "grid";
        $("viewGridBtn").className = `px-2 py-1 text-[11px] font-bold ${isGrid ? "bg-accent text-accentText" : "bg-bgCard text-textMuted hover:bg-bgSub"}`;
        $("viewListBtn").className = `px-2 py-1 text-[11px] font-bold ${!isGrid ? "bg-accent text-accentText" : "bg-bgCard text-textMuted hover:bg-bgSub"}`;
        $("sortSelect").value = appState.sortBy;
        $("officialOnlyToggle").checked = appState.officialOnly;
    }

    function renderNews() {
        const filtered = getFilteredNews();
        const readInView = filtered.filter((n) => appState.readIds.includes(n.id)).length;

        $("resultsCount").textContent = appState.showSavedOnly
            ? `${filtered.length} guardada(s)`
            : `${filtered.length} nota(s) · ${readInView} leída(s)`;

        const grid = $("newsGrid");
        const empty = $("emptyState");

        if (filtered.length === 0) {
            grid.innerHTML = "";
            empty.classList.remove("hidden");
            updateAIContextSummary();
            return;
        }
        empty.classList.add("hidden");

        if (appState.viewMode === "list") {
            grid.className = "flex flex-col gap-2.5";
            grid.innerHTML = filtered.map((item) => {
                const isSaved = appState.savedIds.includes(item.id);
                const isRead = appState.readIds.includes(item.id);
                const hasNote = Boolean((appState.personalNotes[item.id] || "").trim());
                const levelLabel = item.level === "Estatal" ? `Estatal · ${item.stateName || appState.selectedState}` : item.level;
                const url = safeUrl(item.url);

                return `<article class="bg-bgCard border border-borderCol rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-textMain transition ${isRead ? "article-read" : ""}">
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 flex-wrap mb-1">
                            <span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-bgSub text-accent border border-borderCol">${escapeHtml(levelLabel)}</span>
                            ${item.isOfficial ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border badge-official">Oficial</span>` : ""}
                            <span class="text-[11px] text-textMuted">${escapeHtml(item.category)}</span>
                            <span class="text-[10px] font-mono text-textMuted">· ${escapeHtml(item.source)} (${escapeHtml(item.time || "")})</span>
                            ${hasNote ? `<span class="text-[10px] font-bold text-accent2">• Nota</span>` : ""}
                        </div>
                        <h3 class="font-serif font-bold text-textMain text-base leading-snug hover:text-accent transition cursor-pointer" data-action="preview" data-id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</h3>
                        <p class="print-url">${escapeHtml(url)}</p>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0 no-print">
                        <button type="button" data-action="read" data-id="${escapeHtml(item.id)}" class="p-1.5 rounded border border-borderCol text-xs ${isRead ? "text-emerald-500 border-emerald-500/40" : "text-textMuted hover:text-textMain"}" title="${isRead ? "Marcar no leída" : "Marcar leída"}">✓</button>
                        <button type="button" data-action="save" data-id="${escapeHtml(item.id)}" class="p-1.5 rounded border border-borderCol ${isSaved ? "text-accent border-accent/50" : "text-textMuted hover:text-textMain"}" title="${isSaved ? "Quitar de guardadas" : "Guardar"}">
                            <svg class="w-3.5 h-3.5" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/></svg>
                        </button>
                        <button type="button" data-action="analyze" data-id="${escapeHtml(item.id)}" class="px-2 py-1 rounded bg-bgSub hover:bg-accent2 hover:text-white text-accent2 font-bold text-[11px] transition">IA</button>
                        <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded bg-bgSub hover:bg-accent hover:text-accentText text-textMain font-bold text-[11px] transition">Fuente ↗</a>
                    </div>
                </article>`;
            }).join("");
        } else {
            grid.className = "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6";
            grid.innerHTML = filtered.map((item) => {
                const isSaved = appState.savedIds.includes(item.id);
                const isRead = appState.readIds.includes(item.id);
                const hasNote = Boolean((appState.personalNotes[item.id] || "").trim());
                const levelLabel = item.level === "Estatal"
                    ? `Estatal · ${item.stateName || appState.selectedState}`
                    : item.level === "Regional" && item.regionLabel
                        ? `Regional · ${item.regionLabel.split(" y ")[0]}`
                        : item.level;
                const url = safeUrl(item.url);

                return `<article class="bg-bgCard border border-borderCol rounded-lg p-5 flex flex-col justify-between shadow-sm hover:shadow-md hover:border-textMain transition group ${isRead ? "article-read" : ""}">
                    <div>
                        <div class="flex items-center justify-between gap-2 mb-2.5">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-bgSub text-accent border border-borderCol">${escapeHtml(levelLabel)}</span>
                                ${item.isOfficial ? `<span class="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase border badge-official">Oficial</span>` : ""}
                                <span class="text-[11px] font-medium text-textMuted">${escapeHtml(item.category)}</span>
                            </div>
                            <div class="flex items-center gap-1 shrink-0 no-print">
                                <button type="button" data-action="read" data-id="${escapeHtml(item.id)}" class="p-1 rounded text-xs transition ${isRead ? "text-emerald-500" : "text-textMuted hover:text-textMain"}" title="${isRead ? "Marcar no leída" : "Marcar como leída"}" aria-label="Marcar como leída">✓</button>
                                <button type="button" data-action="save" data-id="${escapeHtml(item.id)}" class="p-1 rounded transition ${isSaved ? "text-accent" : "text-textMuted hover:text-textMain"}" title="${isSaved ? "Quitar de guardadas" : "Guardar nota"}" aria-label="Guardar nota">
                                    <svg class="w-4 h-4" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" viewBox="0 0 24 24">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                        <h3 class="font-serif scaled-headline font-bold text-textMain mb-2 group-hover:text-accent transition cursor-pointer" data-action="preview" data-id="${escapeHtml(item.id)}">
                            ${escapeHtml(item.title)}
                        </h3>
                        <p class="scaled-body text-textMuted mb-3">${escapeHtml(item.summary)}</p>
                        ${hasNote ? `<p class="text-[11px] px-2.5 py-1.5 mb-3 rounded bg-bgSub/70 border-l-2 border-accent2 text-textMain italic">Nota: ${escapeHtml(appState.personalNotes[item.id])}</p>` : ""}
                        <p class="print-url">${escapeHtml(url)}</p>
                    </div>
                    <div class="pt-3 border-t border-borderCol flex items-center justify-between gap-2 text-xs">
                        <div class="truncate">
                            <span class="font-bold text-accent2">${escapeHtml(item.source)}</span>
                            <span class="text-textMuted mx-1">·</span>
                            <span class="text-textMuted font-mono">${escapeHtml(item.time || "")}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0 no-print">
                            <button type="button" data-action="analyze" data-id="${escapeHtml(item.id)}" class="inline-flex items-center gap-1 px-2 py-1 rounded bg-bgSub hover:bg-accent2 hover:text-white text-accent2 font-bold transition text-[11px]" title="Analizar esta nota con IA">
                                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"/></svg>
                                <span>Analizar</span>
                            </button>
                            <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-bgSub hover:bg-accent hover:text-accentText text-textMain font-bold transition text-[11px]">
                                <span>Fuente</span>
                                <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>
                            </a>
                        </div>
                    </div>
                </article>`;
            }).join("");
        }

        updateAIContextSummary();
    }

    function toggleSaveNews(id) {
        const item = findArticleById(id);
        if (appState.savedIds.includes(id)) {
            appState.savedIds = appState.savedIds.filter((x) => x !== id);
            delete appState.savedSnapshots[id];
            showToast("Nota quitada de guardadas.");
        } else {
            appState.savedIds.unshift(id);
            if (item) appState.savedSnapshots[id] = item;
            showToast("Nota guardada para leer luego.");
        }
        saveJSON(STORAGE_KEYS.savedIds, appState.savedIds);
        saveJSON(STORAGE_KEYS.savedSnapshots, appState.savedSnapshots);
        updateSavedBadge();
        renderNews();
        if (appState.activeModalItemId === id) updateModalButtons(id);
    }

    function toggleReadNews(id) {
        if (appState.readIds.includes(id)) {
            appState.readIds = appState.readIds.filter((x) => x !== id);
        } else {
            appState.readIds.push(id);
            if (appState.readIds.length > 600) appState.readIds = appState.readIds.slice(-600);
        }
        saveJSON(STORAGE_KEYS.readIds, appState.readIds);
        renderNews();
        if (appState.activeModalItemId === id) updateModalButtons(id);
    }

    // ---------------------------------------------------------------------
    // 7. MODAL DE VISTA PREVIA
    // ---------------------------------------------------------------------
    function updateModalButtons(id) {
        const isSaved = appState.savedIds.includes(id);
        const isRead = appState.readIds.includes(id);
        $("modalSaveBtn").textContent = isSaved ? "★ Guardada" : "Guardar nota";
        $("modalReadBtn").textContent = isRead ? "✓ Leída" : "Marcar leída";
    }

    function openPreview(id) {
        const item = findArticleById(id);
        if (!item) return;
        appState.activeModalItemId = id;
        $("modalBadges").innerHTML = `
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-bgSub text-accent border border-borderCol">${escapeHtml(item.level)}</span>
            ${item.isOfficial ? `<span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase border badge-official">Oficial</span>` : ""}
            <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-bgSub text-textMuted">${escapeHtml(item.category)}</span>
        `;
        $("modalTitle").textContent = item.title;
        $("modalSource").textContent = item.source;
        $("modalTime").textContent = item.time || "";
        $("modalWhat").textContent = item.what || item.summary || "";
        $("modalWhy").textContent = item.why || "";
        $("modalExternalLink").href = safeUrl(item.url);
        $("modalPersonalNote").value = appState.personalNotes[id] || "";
        updateModalButtons(id);

        const modal = $("previewModal");
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        document.body.style.overflow = "hidden";
    }

    function closePreview() {
        const modal = $("previewModal");
        modal.classList.add("hidden");
        modal.classList.remove("flex");
        document.body.style.overflow = "";
        appState.activeModalItemId = null;
    }

    // ---------------------------------------------------------------------
    // 8. AUDIO BRIEFING, COPIAR DIGEST E IMPRIMIR
    // ---------------------------------------------------------------------
    function toggleAudioBrief() {
        if (!("speechSynthesis" in window)) {
            showToast("Tu navegador no soporta lectura en voz alta.", true);
            return;
        }
        if (appState.isSpeaking) {
            window.speechSynthesis.cancel();
            appState.isSpeaking = false;
            $("audioBriefLabel").textContent = "Escuchar";
            return;
        }
        const ed = appState.currentEdition;
        const briefs = (ed?.briefs || []).map((b) => `${b.tag}: ${b.text}`).join(". ");
        const topHeadlines = getFilteredNews().slice(0, 5).map((n, i) => `Nota ${i + 1}, ${n.level}: ${n.title}.`).join(" ");
        const text = `El Briefing Global. ${ed?.dateLabel || ""}. Claves ejecutivas. ${briefs}. Principales titulares. ${topHeadlines}`;

        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "es-MX";
        utter.rate = 1.03;
        utter.onend = () => {
            appState.isSpeaking = false;
            $("audioBriefLabel").textContent = "Escuchar";
        };
        utter.onerror = () => {
            appState.isSpeaking = false;
            $("audioBriefLabel").textContent = "Escuchar";
        };
        appState.isSpeaking = true;
        $("audioBriefLabel").textContent = "Detener";
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utter);
    }

    async function copyDigestToClipboard() {
        const ed = appState.currentEdition;
        const list = getFilteredNews().slice(0, 10);
        const lines = [
            `*El Briefing Global* — ${ed?.dateLabel || ""}`,
            `Estado: ${appState.selectedState}`,
            "",
            "*Lo que define el día:*",
            ...(ed?.briefs || []).map((b) => `• *${b.tag}:* ${b.text}`),
            "",
            `*Titulares destacados (${list.length}):*`,
            ...list.map((n, i) => `${i + 1}. [${n.level}] ${n.title} — ${n.source}\n   ${safeUrl(n.url)}`)
        ];
        const text = lines.join("\n");
        try {
            await navigator.clipboard.writeText(text);
            showToast("Resumen con enlaces copiado al portapapeles.");
        } catch {
            showToast("No se pudo copiar automáticamente.", true);
        }
    }

    // ---------------------------------------------------------------------
    // 9. PÁGINA 2: BOLSA DE VALORES Y MERCADOS
    // ---------------------------------------------------------------------
    function renderMacroPolicyStrip() {
        const strip = $("macroPolicyStrip");
        if (!strip) return;
        const rows = appState.marketsData?.macroIndicators || [];
        if (rows.length === 0) {
            strip.classList.add("hidden");
            return;
        }
        strip.classList.remove("hidden");
        strip.innerHTML = rows.map((m) => `
            <div class="bg-bgCard border border-borderCol rounded-lg px-3.5 py-2.5 shadow-sm">
                <div class="text-[10px] font-bold uppercase tracking-wider text-textMuted">${escapeHtml(m.label)}</div>
                <div class="font-mono text-lg font-bold text-textMain mt-0.5">${escapeHtml(m.value)}</div>
                <div class="text-[10px] text-textMuted truncate">${escapeHtml(m.note || "")}</div>
            </div>
        `).join("");
    }

    function renderMacroCards(containerId, keys) {
        const assets = getMarketAssets();
        const container = $(containerId);
        if (!container) return;
        container.innerHTML = keys.filter((k) => assets[k]).map((k) => {
            const a = assets[k];
            const up = Number(a.changePct) >= 0;
            const active = appState.activeAssetKey === k;
            const dec = a.price < 2.5 ? 4 : 2;
            const formatted = `${a.currency || ""}${Number(a.price).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${a.unit || ""}`;
            return `<button type="button" data-asset-key="${escapeHtml(k)}" class="asset-card-btn text-left bg-bgCard border ${active ? "border-accent ring-1 ring-accent" : "border-borderCol hover:border-textMain"} rounded-lg p-3 transition shadow-sm cursor-pointer w-full">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <div class="text-[10px] font-bold uppercase tracking-wider text-textMuted truncate">${escapeHtml(a.name)}</div>
                        <div class="font-mono text-base font-bold text-textMain mt-0.5">${escapeHtml(formatted)}</div>
                        <div class="font-mono text-[11px] font-bold ${up ? "pos-color" : "neg-color"} mt-0.5">
                            ${up ? "▲" : "▼"} ${up ? "+" : ""}${Number(a.changePct).toFixed(2)}%
                        </div>
                    </div>
                    ${buildSparklineSVG(a.spark, up)}
                </div>
            </button>`;
        }).join("");
    }

    function renderStocksTable() {
        const q = appState.stockSearch.trim().toLowerCase();
        let list = getAllStocks().filter((s) => {
            const okEx = appState.exchangeFilter === "Todas"
                || (appState.exchangeFilter === "FAV" ? appState.watchlist.includes(s.ticker) : s.exchange === appState.exchangeFilter);
            const okQ = !q || s.name.toLowerCase().includes(q) || s.ticker.toLowerCase().includes(q);
            return okEx && okQ;
        });

        const { key, dir } = appState.stockSort;
        list = [...list].sort((a, b) => {
            let va = a[key], vb = b[key];
            if (typeof va === "string") {
                return dir === "asc" ? va.localeCompare(String(vb || "")) : String(vb || "").localeCompare(va);
            }
            va = Number(va) || 0;
            vb = Number(vb) || 0;
            return dir === "asc" ? va - vb : vb - va;
        });

        const tbody = $("stocksTableBody");
        if (list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" class="py-8 text-center text-xs text-textMuted">No hay emisoras que coincidan con el filtro.</td></tr>`;
            return;
        }

        tbody.innerHTML = list.map((s) => {
            const up = Number(s.changePct) >= 0;
            const active = appState.activeAssetKey === s.ticker;
            const isFav = appState.watchlist.includes(s.ticker);
            return `<tr data-ticker="${escapeHtml(s.ticker)}" class="stock-row cursor-pointer transition ${active ? "bg-bgSub font-semibold" : "hover:bg-bgSub/50"}">
                <td class="py-3 px-3 text-center">
                    <button type="button" data-fav="${escapeHtml(s.ticker)}" class="fav-btn text-base leading-none ${isFav ? "text-amber-500" : "text-textMuted hover:text-amber-500"}" title="${isFav ? "Quitar de favoritos" : "Agregar a favoritos"}">${isFav ? "★" : "☆"}</button>
                </td>
                <td class="py-3 px-3">
                    <div class="font-bold text-textMain">${escapeHtml(s.name)}</div>
                    <div class="font-mono text-[11px] text-textMuted">${escapeHtml(s.ticker)}${s.isCustom ? " · personalizada" : ""}</div>
                </td>
                <td class="py-3 px-3">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-bgSub border border-borderCol text-textMain">${escapeHtml(s.exchange)}</span>
                </td>
                <td class="py-3 px-3 text-right font-mono font-bold text-textMain">
                    ${escapeHtml(s.currency || "$")}${Number(s.price).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td class="py-3 px-3 text-right font-mono font-bold ${up ? "pos-color" : "neg-color"}">
                    ${up ? "▲" : "▼"} ${up ? "+" : ""}${Number(s.changePct).toFixed(2)}%
                </td>
                <td class="py-3 px-3 hidden sm:table-cell">
                    <div class="flex justify-center">${buildSparklineSVG(s.spark, up)}</div>
                </td>
                <td class="py-3 px-3 hidden md:table-cell text-right font-mono text-xs text-textMuted">${escapeHtml(s.cap || "—")}</td>
                <td class="py-3 px-4 hidden lg:table-cell">
                    <span class="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${getBiasBadgeClass(s.bias)}">${escapeHtml(s.bias || "Neutral")}</span>
                </td>
            </tr>`;
        }).join("");
    }

    function generateHistoricalSeriesFallback(basePrice, tf) {
        const configs = {
            "1M": { count: 22, vol: 0.012, prefix: "D" },
            "3M": { count: 24, vol: 0.02, prefix: "S" },
            "6M": { count: 26, vol: 0.032, prefix: "S" },
            "1A": { count: 12, vol: 0.045, prefix: "M" },
            "5A": { count: 20, vol: 0.08, prefix: "T" }
        };
        const cfg = configs[tf] || configs["6M"];
        let seed = 0;
        const key = `${appState.activeAssetKey}-${tf}`;
        for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 10000;
        const rand = () => {
            seed = (seed * 16807) % 2147483647;
            return (seed - 1) / 2147483646;
        };

        const values = new Array(cfg.count);
        values[cfg.count - 1] = Number(basePrice) || 100;
        for (let i = cfg.count - 2; i >= 0; i--) {
            const drift = (rand() - 0.46) * cfg.vol;
            values[i] = Math.max(0.01, values[i + 1] / (1 + drift));
        }
        const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
        const labels = Array.from({ length: cfg.count }, (_, i) => {
            if (tf === "1M") return `D-${cfg.count - 1 - i}`;
            if (tf === "1A") return months[i % 12];
            return `${cfg.prefix}${i + 1}`;
        });
        return { labels, values: values.map((v) => Number(v.toFixed(v < 2.5 ? 4 : 2))), isReal: false };
    }

    function renderHistoryChart() {
        const asset = findActiveAsset();
        if (!asset) return;
        const canvas = $("historyChart");
        const fallbackMsg = $("chartFallbackMsg");
        if (!canvas) return;

        const realSeries = asset.history?.[appState.timeframe];
        const series = (realSeries && Array.isArray(realSeries.values) && realSeries.values.length >= 2)
            ? { labels: realSeries.labels, values: realSeries.values, isReal: true }
            : generateHistoricalSeriesFallback(asset.price, appState.timeframe);

        const originTag = $("chartOriginTag");
        if (originTag) {
            originTag.textContent = series.isReal ? "Histórico Yahoo Finance" : "Serie ilustrativa";
            originTag.className = `px-1.5 py-0.5 text-[9px] font-mono rounded border ${series.isReal ? "badge-official" : "bg-bgSub text-textMuted border-borderCol"}`;
        }

        const first = Number(series.values[0]);
        const last = Number(series.values[series.values.length - 1]);
        const periodPct = first > 0 ? ((last - first) / first) * 100 : 0;
        const pBadge = $("periodReturnBadge");
        if (pBadge) {
            pBadge.textContent = `${appState.timeframe}: ${periodPct >= 0 ? "+" : ""}${periodPct.toFixed(2)}%`;
            pBadge.className = `font-mono text-xs font-bold px-2 py-0.5 rounded border ${periodPct >= 0 ? "bias-pos" : "bias-neg"}`;
        }

        if (typeof Chart === "undefined") {
            canvas.classList.add("hidden");
            if (fallbackMsg) fallbackMsg.classList.remove("hidden");
            return;
        }
        canvas.classList.remove("hidden");
        if (fallbackMsg) fallbackMsg.classList.add("hidden");

        const cs = getComputedStyle(document.documentElement);
        const lineColor = Number(asset.changePct) >= 0 ? cs.getPropertyValue("--pos").trim() : cs.getPropertyValue("--neg").trim();
        const textColor = cs.getPropertyValue("--text-muted").trim();
        const gridColor = cs.getPropertyValue("--border-col").trim();

        if (historyChartInstance) historyChartInstance.destroy();

        historyChartInstance = new Chart(canvas.getContext("2d"), {
            type: "line",
            data: {
                labels: series.labels,
                datasets: [{
                    label: asset.name,
                    data: series.values,
                    borderColor: lineColor,
                    backgroundColor: `${lineColor}22`,
                    borderWidth: 2.2,
                    fill: true,
                    tension: 0.3,
                    pointRadius: 0,
                    pointHoverRadius: 5,
                    pointHoverBackgroundColor: lineColor
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: { mode: "index", intersect: false },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: "#111111",
                        titleFont: { family: "Inter", size: 11 },
                        bodyFont: { family: "JetBrains Mono", size: 12, weight: "bold" },
                        padding: 10,
                        cornerRadius: 6
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: textColor, font: { family: "JetBrains Mono", size: 10 }, maxTicksLimit: 7 }
                    },
                    y: {
                        position: "right",
                        grid: { color: `${gridColor}55` },
                        ticks: { color: textColor, font: { family: "JetBrains Mono", size: 10 } }
                    }
                }
            }
        });
    }

    function renderRelatedAssetNews() {
        const asset = findActiveAsset();
        const listEl = $("relatedAssetNewsList");
        const labelEl = $("relatedAssetLabel");
        if (!asset || !listEl || !labelEl) return;

        labelEl.textContent = `${asset.name} (${asset.ticker})`;
        const tokens = new Set([
            asset.ticker.toLowerCase().replace(".mx", "").replace(".ss", "").replace("/usd", "").replace("/mxn", ""),
            asset.name.toLowerCase().split(" ")[0],
            asset.exchange.toLowerCase()
        ]);
        if (asset.ticker === "IPC") { tokens.add("bmv"); tokens.add("banxico"); }
        if (asset.ticker === "XAU/USD") tokens.add("oro");
        if (asset.ticker === "XAG/USD") tokens.add("plata");
        if (asset.ticker === "USD/MXN") { tokens.add("peso"); tokens.add("dólar"); }

        const matches = getEditionVisibleNews().filter((n) => {
            const blob = `${n.title} ${n.summary} ${(n.tags || []).join(" ")}`.toLowerCase();
            for (const tok of tokens) {
                if (tok && tok.length >= 2 && blob.includes(tok)) return true;
            }
            return false;
        }).slice(0, 3);

        if (matches.length === 0) {
            listEl.innerHTML = `<p class="text-textMuted col-span-full">No hay menciones directas de ${escapeHtml(asset.name)} en la edición seleccionada.</p>`;
            return;
        }

        listEl.innerHTML = matches.map((n) => `
            <div class="bg-bgSub/50 border border-borderCol rounded-md p-3 hover:border-accent transition cursor-pointer" data-action="preview" data-id="${escapeHtml(n.id)}">
                <div class="text-[10px] font-bold uppercase text-accent mb-1">${escapeHtml(n.level)} · ${escapeHtml(n.source)}</div>
                <div class="font-serif font-bold text-textMain leading-snug mb-1">${escapeHtml(n.title)}</div>
                <a href="${escapeHtml(safeUrl(n.url))}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-accent2 hover:underline" data-stop-prop="1">Fuente ↗</a>
            </div>
        `).join("");
    }

    function renderDetailPanel() {
        const a = findActiveAsset();
        if (!a) return;
        const up = Number(a.changePct) >= 0;
        $("activeAssetExchange").textContent = a.exchange;
        $("activeAssetTicker").textContent = a.ticker;
        $("activeAssetName").textContent = a.name;

        const dec = a.price < 2.5 ? 4 : 2;
        $("activeAssetPrice").textContent = `${a.currency || ""}${Number(a.price).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${a.unit || ""}`;

        const chEl = $("activeAssetChange");
        chEl.textContent = `${up ? "▲" : "▼"} ${up ? "+" : ""}${Number(a.changePct).toFixed(2)}% hoy`;
        chEl.className = `font-mono text-xs font-bold ${up ? "pos-color" : "neg-color"}`;

        $("metricHigh52").textContent = a.high52 || "—";
        $("metricLow52").textContent = a.low52 || "—";
        $("metricCap").textContent = a.cap || "—";
        $("metricVolPe").textContent = a.volPe || "—";

        const badge = $("geminiBiasBadge");
        badge.textContent = `Sesgo: ${a.bias || "Neutral"}`;
        badge.className = `inline-flex items-center px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider border ${getBiasBadgeClass(a.bias)}`;

        $("geminiSummaryText").textContent = a.analysis || "Activo en seguimiento personalizado. Conecta Gemini/Claude en ⚙ Configurar o ejecuta el actualizador diario para obtener datos y análisis.";
        $("geminiCatalysts").innerHTML = (a.catalysts || ["Monitorear reportes trimestrales y tasas"]).map((c) => `<li>${escapeHtml(c)}</li>`).join("");
        $("geminiRisks").innerHTML = (a.risks || ["Volatilidad macroeconómica y tipo de cambio"]).map((r) => `<li>${escapeHtml(r)}</li>`).join("");
        $("geminiUpdatedTag").textContent = appState.marketsData?.asOfLabel || "Referencia";

        renderHistoryChart();
        renderRelatedAssetNews();
    }

    function renderMarketsPage() {
        $("marketsAsOfTag").textContent = appState.marketsData?.asOfLabel || "Referencia";
        renderMacroPolicyStrip();
        renderMacroCards("macroIndicesGrid", ["SPX", "IXIC", "IPC", "DJI", "SSE"]);
        renderMacroCards("macroMetalsGrid", ["XAU", "XAG", "XAU_XAG"]);
        renderMacroCards("macroCommoditiesGrid", ["WTI", "MME", "HG", "NG"]);
        renderMacroCards("macroBondsGrid", ["US10Y", "MX10Y", "USDMXN", "EURUSD"]);
        renderStocksTable();
        renderDetailPanel();
    }

    // ---------------------------------------------------------------------
    // 10. CLIENTE DE IA UNIFICADO (GEMINI API / CLAUDE API / MODO LOCAL)
    // ---------------------------------------------------------------------
    async function callConfiguredAI(prompt) {
        const { provider, apiKey, model } = appState.aiConfig;
        if (!apiKey || provider === "local") {
            return { text: null, used: "local" };
        }

        if (provider === "gemini") {
            const m = (model || "gemini-2.5-flash").trim();
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
            const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
            });
            if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
            const data = await res.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!text) throw new Error("Respuesta vacía de Gemini");
            return { text: text.trim(), used: `Gemini (${m})` };
        }

        if (provider === "claude") {
            const m = (model || "claude-sonnet-4-20250514").trim();
            const res = await fetch("https://api.anthropic.com/v1/messages", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-api-key": apiKey,
                    "anthropic-version": "2023-06-01",
                    "anthropic-dangerous-direct-browser-access": "true"
                },
                body: JSON.stringify({
                    model: m,
                    max_tokens: 900,
                    messages: [{ role: "user", content: prompt }]
                })
            });
            if (!res.ok) throw new Error(`Claude HTTP ${res.status}`);
            const data = await res.json();
            const text = data?.content?.[0]?.text;
            if (!text) throw new Error("Respuesta vacía de Claude");
            return { text: text.trim(), used: `Claude (${m})` };
        }

        return { text: null, used: "local" };
    }

    async function refreshAssetAIAnalysis() {
        const asset = findActiveAsset();
        if (!asset) return;
        const btn = $("refreshGeminiBtn");
        const spinner = $("geminiSpinner");
        const label = $("refreshGeminiLabel");
        const statusNote = $("geminiStatusNote");

        btn.disabled = true;
        spinner.classList.remove("hidden");
        label.textContent = "Analizando…";

        const prompt = `Actúa como analista financiero senior. Redacta en español un análisis editorial conciso (máximo 4 líneas) sobre "${asset.name} (${asset.ticker}, ${asset.exchange})", precio actual ${asset.currency || ""}${asset.price}${asset.unit || ""} (${asset.changePct}% hoy), temporalidad ${appState.timeframe}. Menciona el sesgo ("Alcista moderado", "Neutral" o "Cauteloso") y el principal factor a vigilar. No constituye asesoría financiera.`;

        try {
            const result = await callConfiguredAI(prompt);
            if (result.text) {
                $("geminiSummaryText").textContent = result.text;
                $("geminiUpdatedTag").textContent = `En vivo · ${result.used}`;
                statusNote.textContent = `Análisis generado en vivo mediante ${result.used}.`;
            } else {
                const now = new Date();
                const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
                $("geminiSummaryText").textContent = `${asset.analysis || "Activo en seguimiento."} (Revisión local ${hhmm} hrs: rango 52 sem. ${asset.low52 || "—"} – ${asset.high52 || "—"}; tendencia enfocada en ${appState.timeframe}.)`;
                $("geminiUpdatedTag").textContent = `Local ${hhmm} hrs`;
                statusNote.textContent = "Modo local activo. Conecta tu API Key de Gemini o Claude en ⚙ Configurar para respuestas en vivo.";
            }
        } catch (err) {
            statusNote.textContent = `Error al consultar la IA (${err.message}). Revisa tu API key o modelo en ⚙ Configurar.`;
            showToast("No se pudo conectar con el proveedor de IA.", true);
        } finally {
            btn.disabled = false;
            spinner.classList.add("hidden");
            label.textContent = "Generar análisis actualizado";
        }
    }

    // ---------------------------------------------------------------------
    // 11. CHATBOT FLOTANTE: PREGÚNTALE A LA IA (XSS-SAFE)
    // ---------------------------------------------------------------------
    function populateSingleNoteSelect() {
        const select = $("aiSingleNoteSelect");
        if (!select) return;
        const list = getEditionVisibleNews();
        select.innerHTML = list.map((n) => {
            const lbl = n.level === "Estatal" ? appState.selectedState : n.level;
            const shortTitle = n.title.length > 64 ? `${n.title.slice(0, 64)}…` : n.title;
            return `<option value="${escapeHtml(n.id)}">${escapeHtml(lbl)} — ${escapeHtml(shortTitle)}</option>`;
        }).join("");
        if (appState.aiSingleNoteId && list.some((n) => n.id === appState.aiSingleNoteId)) {
            select.value = appState.aiSingleNoteId;
        } else if (list.length > 0) {
            appState.aiSingleNoteId = list[0].id;
        }
    }

    function getSelectedAIContextNotes() {
        const mode = $("aiContextMode").value;
        if (mode === "single") {
            const id = $("aiSingleNoteSelect").value;
            const found = findArticleById(id);
            return found ? [found] : [];
        }
        if (mode === "saved") {
            return appState.savedIds.map((id) => findArticleById(id)).filter(Boolean);
        }
        if (mode === "topics") {
            const checked = Array.from(document.querySelectorAll(".ai-topic-cb:checked")).map((el) => el.value);
            return getEditionVisibleNews().filter((n) => checked.includes(n.category));
        }
        return getFilteredNews();
    }

    function updateAIContextSummary() {
        const modeEl = $("aiContextMode");
        if (!modeEl) return;
        const mode = modeEl.value;
        $("aiSingleNoteWrap").classList.toggle("hidden", mode !== "single");
        $("aiTopicsWrap").classList.toggle("hidden", mode !== "topics");
        const notes = getSelectedAIContextNotes();
        $("aiContextSummary").textContent = `Contexto activo: ${notes.length} nota(s) • Estado: ${appState.selectedState}`;
    }

    function openGeminiDrawer() {
        populateSingleNoteSelect();
        updateAIContextSummary();
        $("geminiDrawerBackdrop").classList.remove("hidden");
        const drawer = $("geminiDrawer");
        drawer.classList.remove("translate-y-6", "opacity-0", "pointer-events-none");
        drawer.classList.add("translate-y-0", "opacity-100");
    }

    function openGeminiDrawerWithNote(noteId) {
        appState.aiSingleNoteId = noteId;
        $("aiContextMode").value = "single";
        openGeminiDrawer();
        $("aiSingleNoteSelect").value = noteId;
        updateAIContextSummary();
    }

    function closeGeminiDrawer() {
        $("geminiDrawerBackdrop").classList.add("hidden");
        const drawer = $("geminiDrawer");
        drawer.classList.add("translate-y-6", "opacity-0", "pointer-events-none");
        drawer.classList.remove("translate-y-0", "opacity-100");
    }

    function appendAIChatMessage(role, text) {
        const box = $("aiChatMessages");
        const div = document.createElement("div");
        if (role === "user") {
            div.className = "ml-6 bg-accent text-accentText rounded-xl p-2.5 font-medium whitespace-pre-wrap break-words";
        } else {
            div.className = "mr-2 bg-bgSub/70 border border-borderCol rounded-xl p-2.5 text-textMain whitespace-pre-wrap break-words";
        }
        div.textContent = text;
        box.appendChild(div);
        box.scrollTop = box.scrollHeight;
        return div;
    }

    async function askAIDrawer(question) {
        const q = String(question || "").trim();
        if (!q) return;
        const notes = getSelectedAIContextNotes();
        appendAIChatMessage("user", q);

        if (notes.length === 0) {
            appendAIChatMessage("assistant", "No hay notas en el contexto seleccionado. Ajusta los filtros, elige una nota específica o guarda algunas noticias primero.");
            return;
        }

        const pending = appendAIChatMessage("assistant", `Analizando ${notes.length} nota(s)…`);
        const contextText = notes.slice(0, 10).map((n, i) =>
            `${i + 1}. [${n.level} | ${n.category}] ${n.title}. Resumen: ${n.summary} (Fuente: ${n.source})`
        ).join("\n");

        const meta = getStateMeta(appState.selectedState);
        const prompt = `Actúa como editor jefe de un periódico geopolítico y financiero en español. El lector está en ${appState.selectedState} (región ${meta.region}), México.\n\nNOTAS DE CONTEXTO:\n${contextText}\n\nPREGUNTA DEL LECTOR:\n${q}\n\nResponde de forma clara, concreta y estructurada con viñetas cortas.`;

        try {
            const res = await callConfiguredAI(prompt);
            if (res.text) {
                pending.textContent = res.text;
            } else {
                const titles = notes.slice(0, 4).map((n) => `• ${n.title} (${n.source})`).join("\n");
                const cats = [...new Set(notes.map((n) => n.category))].join(", ");
                pending.textContent =
                    `Síntesis local (${notes.length} nota(s) · ${cats}):\n\n` +
                    `${titles}\n\n` +
                    `Enfoque para "${q}":\n` +
                    `• Vigila el impacto en tipo de cambio USD/MXN, tasas y anuncios oficiales.\n` +
                    `• Revisa implicaciones logísticas y presupuestales en ${appState.selectedState} (${meta.region}).\n\n` +
                    `(Tip: activa Gemini o Claude API en ⚙ Configurar para respuestas generadas en vivo.)`;
            }
        } catch (err) {
            pending.textContent = `No se pudo obtener respuesta de la IA (${err.message}). Verifica tu API Key en ⚙ Configurar.`;
        }
    }

    // ---------------------------------------------------------------------
    // 12. ACTUALIZACIÓN RSS EN VIVO DESDE EL NAVEGADOR (via rss2json CORS)
    // ---------------------------------------------------------------------
    async function refreshLiveRSS() {
        const btn = $("refreshLiveBtn");
        const icon = $("refreshLiveIcon");
        btn.disabled = true;
        icon.classList.add("animate-spin");

        const meta = getStateMeta(appState.selectedState);
        const baseFeeds = (appState.sourcesConfig?.feeds || DEFAULT_RSS_FEEDS).filter((f) => f.enabled !== false).slice(0, 6);
        const stateFeeds = (meta.localFeeds && meta.localFeeds.length > 0)
            ? meta.localFeeds.slice(0, 2).map((lf, idx) => ({
                id: `state-${idx}`,
                name: lf.name,
                level: "Estatal",
                stateName: appState.selectedState,
                regionLabel: meta.region,
                category: lf.category || "Políticas Públicas",
                isOfficial: Boolean(lf.isOfficial),
                url: lf.url,
                maxItems: 3
            }))
            : [{
                id: "state-gnews-fallback",
                name: `Noticias ${appState.selectedState}`,
                level: "Estatal",
                stateName: appState.selectedState,
                regionLabel: meta.region,
                category: "Políticas Públicas",
                isOfficial: false,
                url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${appState.selectedState}" (economia OR gobierno OR inversion OR gaceta)`)}&hl=es-419&gl=MX&ceid=MX:es-419`,
                maxItems: 3
            }];
        const custom = appState.customFeeds.map((cf, idx) => ({
            ...cf,
            id: cf.id || `custom-${idx}`,
            stateName: (cf.level === "Estatal" || cf.level === "Regional") ? appState.selectedState : null,
            regionLabel: (cf.level === "Estatal" || cf.level === "Regional") ? meta.region : null,
            maxItems: 4
        }));

        const targets = [...baseFeeds, ...stateFeeds, ...custom];
        const logLines = [`[${new Date().toLocaleTimeString("es-MX")}] Consultando ${targets.length} feeds RSS…`];
        const collected = [];
        const seenUrls = new Set();
        let okCount = 0;

        for (const feed of targets) {
            try {
                const api = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
                const res = await fetch(api);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const data = await res.json();
                if (data.status !== "ok" || !Array.isArray(data.items)) {
                    throw new Error(data.message || "Sin items");
                }
                let added = 0;
                for (const item of data.items) {
                    const url = safeUrl(item.link);
                    if (url === "#" || seenUrls.has(url)) continue;
                    seenUrls.add(url);
                    const cleanDesc = String(item.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 240);
                    const title = String(item.title || "").trim();
                    if (!title) continue;
                    collected.push({
                        id: `live-${Date.now()}-${collected.length}`,
                        level: feed.level || "México",
                        stateName: feed.stateName || null,
                        regionLabel: feed.regionLabel || null,
                        category: feed.category || "Economía y Bolsas",
                        isOfficial: Boolean(feed.isOfficial),
                        title,
                        summary: cleanDesc || `Nota reportada por ${feed.name}.`,
                        what: cleanDesc || title,
                        why: "Actualización obtenida directamente del feed RSS. Abre la fuente original para el detalle completo.",
                        source: data.feed?.title || feed.name,
                        time: item.pubDate ? item.pubDate.slice(11, 16) + " hrs" : "Reciente",
                        publishedAt: item.pubDate || new Date().toISOString(),
                        url,
                        tags: [(feed.level || "").toLowerCase()]
                    });
                    added++;
                    if (added >= (feed.maxItems || 4)) break;
                }
                okCount++;
                logLines.push(`OK (${added}): ${feed.name}`);
            } catch (err) {
                logLines.push(`FAIL: ${feed.name} (${err.message})`);
            }
        }

        $("rssRefreshLogWrap").classList.remove("hidden");
        $("rssRefreshLog").textContent = logLines.join("\n");

        if (collected.length > 0) {
            const today = new Date();
            const isoDay = today.toISOString().slice(0, 10);
            const dateLabel = today.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
            const capDate = dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

            const edition = {
                schemaVersion: "1.0",
                id: `${isoDay}-rss`,
                date: isoDay,
                dateLabel: capDate,
                generatedAt: today.toISOString(),
                editionType: "live-rss",
                sourceLabel: `RSS en vivo · ${okCount} fuentes`,
                briefSubtitle: `Actualizada desde navegador · ${collected.length} notas`,
                briefs: [
                    { tag: "Global", text: (collected.find((n) => n.level === "Internacional")?.title) || "Consulta los titulares internacionales más recientes." },
                    { tag: "México", text: (collected.find((n) => n.level === "México")?.title) || "Consulta los anuncios nacionales más recientes." },
                    { tag: "Estatal", text: (collected.find((n) => n.level === "Estatal")?.title) || `Actualización para ${appState.selectedState}.` }
                ],
                news: collected
            };

            appState.importedEditions[edition.id] = edition;
            saveJSON(STORAGE_KEYS.importedEditions, appState.importedEditions);
            appState.archiveIndex = [
                { id: edition.id, label: `En vivo (${isoDay})`, dateLabel: capDate, editionType: "live-rss", source: "local" },
                ...appState.archiveIndex.filter((e) => e.id !== edition.id)
            ];
            appState.currentEdition = edition;
            appState.activeEditionId = edition.id;

            renderEditionSelect();
            renderBriefs();
            renderNewsFilters();
            renderNews();
            populateSingleNoteSelect();
            showToast(`Edición actualizada: ${collected.length} notas de ${okCount} feeds.`);
        } else {
            showToast("No se pudieron leer feeds RSS en vivo (revisa conexión o registro en ⚙ Configurar).", true);
        }

        btn.disabled = false;
        icon.classList.remove("animate-spin");
    }

    // ---------------------------------------------------------------------
    // 13. MODALES: FUENTES OFICIALES & CONFIGURACIÓN / CLAUDE PRO
    // ---------------------------------------------------------------------
    function openSourcesModal() {
        const meta = getStateMeta(appState.selectedState);
        const portals = appState.sourcesConfig?.officialPortals || FALLBACK_OFFICIAL_PORTALS;
        const grouped = { Internacional: [], México: [] };
        portals.forEach((p) => {
            if (!grouped[p.level]) grouped[p.level] = [];
            grouped[p.level].push(p);
        });

        const stateCards = Object.entries(appState.sourcesConfig?.states || FALLBACK_STATES_META).map(([st, cfg]) => {
            const url = safeUrl(cfg.officialGazette?.url || cfg.gazetteUrl);
            const name = cfg.officialGazette?.name || cfg.gazetteName;
            const isActive = st === appState.selectedState;
            return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="block p-2.5 rounded-lg border ${isActive ? "border-accent bg-bgSub" : "border-borderCol bg-bgCard hover:border-textMain"} transition">
                <div class="font-bold text-textMain">${escapeHtml(st)} ${isActive ? `<span class="text-[9px] text-accent uppercase ml-1">Activo</span>` : ""}</div>
                <div class="text-[11px] text-accent2 truncate">${escapeHtml(name)} ↗</div>
                <div class="text-[10px] text-textMuted truncate">${escapeHtml(cfg.region || "")}</div>
            </a>`;
        }).join("");

        $("sourcesModalBody").innerHTML = `
            <div>
                <h4 class="font-bold uppercase tracking-wider text-accent mb-2">Organismos Internacionales y Medios</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${grouped.Internacional.map((p) => `<a href="${escapeHtml(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer" class="p-2.5 rounded-lg border border-borderCol bg-bgSub/40 hover:border-accent2 transition block">
                        <div class="font-bold text-textMain">${escapeHtml(p.name)} ↗</div>
                        <div class="text-textMuted text-[11px]">${escapeHtml(p.desc || "")}</div>
                    </a>`).join("")}
                </div>
            </div>
            <div>
                <h4 class="font-bold uppercase tracking-wider text-accent mb-2">Instituciones Federales y Mercados (México)</h4>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    ${grouped.México.map((p) => `<a href="${escapeHtml(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer" class="p-2.5 rounded-lg border border-borderCol bg-bgSub/40 hover:border-accent2 transition block">
                        <div class="font-bold text-textMain">${escapeHtml(p.name)} ↗</div>
                        <div class="text-textMuted text-[11px]">${escapeHtml(p.desc || "")}</div>
                    </a>`).join("")}
                </div>
            </div>
            <div>
                <h4 class="font-bold uppercase tracking-wider text-accent mb-2">Gacetas y Periódicos Oficiales Estatales (seleccionado: ${escapeHtml(appState.selectedState)} · ${escapeHtml(meta.region)})</h4>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">${stateCards}</div>
            </div>
        `;

        const modal = $("sourcesModal");
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        document.body.style.overflow = "hidden";
    }

    function closeSourcesModal() {
        const modal = $("sourcesModal");
        modal.classList.add("hidden");
        modal.classList.remove("flex");
        document.body.style.overflow = "";
    }

    function buildClaudeProPrompt() {
        const today = new Date();
        const isoDate = today.toISOString().slice(0, 10);
        const dateLabel = today.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        const meta = getStateMeta(appState.selectedState);
        return `Actúa como Editor Jefe de "El Briefing Global". Hoy es ${dateLabel} (${isoDate}).
Estado: ${appState.selectedState} | Región: ${meta.region}.

Busca en la web las noticias más relevantes de las últimas 24 horas en los 4 niveles:
1. Internacional (4 notas): geopolítica, Fed/BCE, comercio, materias primas, bolsas (S&P 500, NASDAQ, Shanghái), empresas globales.
2. México (4 notas): DOF, Banxico, INEGI, SHCP, políticas públicas, BMV/IPC, empresas mexicanas.
3. Estatal — ${appState.selectedState} (2-3 notas): ${meta.gazetteName}, obras, presupuesto, empresas locales.
4. Regional — ${meta.region} (2 notas): corredores comerciales, puertos, energía, acuerdos estatales.

Categorías válidas: "Geopolítica", "Economía y Bolsas", "Políticas Públicas", "Empresas", "Anuncios Oficiales".
Niveles válidos: "Internacional", "México", "Estatal", "Regional".
Incluye SOLO URLs reales verificadas. Marca "isOfficial": true en comunicados oficiales.

Responde EXCLUSIVAMENTE con JSON válido:
{
  "schemaVersion": "1.0",
  "id": "${isoDate}",
  "date": "${isoDate}",
  "dateLabel": "${dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1)}",
  "editionType": "claude-pro",
  "sourceLabel": "Curada con Claude Pro",
  "briefSubtitle": "3 claves ejecutivas de la edición",
  "aiProviderUsed": "Claude Pro",
  "briefs": [
    {"tag": "Global", "text": "..."},
    {"tag": "México", "text": "..."},
    {"tag": "Estatal", "text": "..."}
  ],
  "news": [
    {
      "id": "cp-1",
      "level": "Internacional",
      "stateName": null,
      "regionLabel": null,
      "category": "Economía y Bolsas",
      "isOfficial": false,
      "title": "...",
      "summary": "1-2 oraciones concretas.",
      "what": "Qué pasó exactamente.",
      "why": "Por qué importa.",
      "source": "Medio u organismo",
      "time": "08:00 hrs",
      "publishedAt": "${isoDate}T08:00:00-06:00",
      "url": "https://...",
      "tags": ["clave"]
    }
  ]
}`;
    }

    function renderCustomFeedsList() {
        const container = $("customFeedsList");
        if (!container) return;
        if (appState.customFeeds.length === 0) {
            container.innerHTML = `<p class="text-textMuted text-[11px]">No has agregado feeds RSS personalizados todavía.</p>`;
            return;
        }
        container.innerHTML = appState.customFeeds.map((f, idx) => `
            <div class="flex items-center justify-between gap-2 p-2 rounded border border-borderCol bg-bgSub/40">
                <div class="min-w-0">
                    <div class="font-bold text-textMain truncate">${escapeHtml(f.name)} <span class="text-[10px] text-accent2">[${escapeHtml(f.level)}]</span></div>
                    <div class="font-mono text-[10px] text-textMuted truncate">${escapeHtml(f.url)}</div>
                </div>
                <button type="button" data-del-feed="${idx}" class="del-feed-btn px-2 py-1 rounded text-red-600 hover:bg-red-500/10 font-bold text-xs">Eliminar</button>
            </div>
        `).join("");
    }

    function openSettingsModal(defaultTab = "ai") {
        $("aiProviderSelect").value = appState.aiConfig.provider || "local";
        $("aiModelInput").value = appState.aiConfig.model || "";
        $("aiApiKeyInput").value = appState.aiConfig.apiKey || "";
        $("claudePromptPreview").value = buildClaudeProPrompt();
        renderCustomFeedsList();
        switchSettingsTab(defaultTab);

        const modal = $("settingsModal");
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        document.body.style.overflow = "hidden";
    }

    function closeSettingsModal() {
        const modal = $("settingsModal");
        modal.classList.add("hidden");
        modal.classList.remove("flex");
        document.body.style.overflow = "";
    }

    function switchSettingsTab(tab) {
        document.querySelectorAll(".stab-btn").forEach((btn) => {
            const active = btn.dataset.stab === tab;
            btn.className = `stab-btn px-3 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap ${
                active ? "border-accent text-textMain" : "border-transparent text-textMuted hover:text-textMain"
            }`;
        });
        document.querySelectorAll(".stab-panel").forEach((panel) => {
            panel.classList.toggle("hidden", panel.id !== `stab-${tab}`);
        });
    }

    function importEditionFromJsonString(rawText) {
        const status = $("importJsonStatus");
        try {
            const cleaned = rawText.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
            const parsed = JSON.parse(cleaned);
            if (!parsed || !Array.isArray(parsed.news) || parsed.news.length === 0) {
                throw new Error("El JSON debe incluir un arreglo 'news' con al menos 1 noticia.");
            }
            const iso = parsed.date || new Date().toISOString().slice(0, 10);
            const id = String(parsed.id || `${iso}-custom`);
            const normalizedNews = parsed.news.map((n, i) => ({
                id: String(n.id || `${id}-${i}`),
                level: ["Internacional", "México", "Estatal", "Regional"].includes(n.level) ? n.level : "México",
                stateName: n.stateName || (n.level === "Estatal" ? appState.selectedState : null),
                regionLabel: n.regionLabel || null,
                category: CATEGORIES.slice(1).includes(n.category) ? n.category : "Economía y Bolsas",
                isOfficial: Boolean(n.isOfficial),
                title: String(n.title || "Sin título").trim(),
                summary: String(n.summary || "").trim(),
                what: String(n.what || n.summary || "").trim(),
                why: String(n.why || "").trim(),
                source: String(n.source || "Fuente").trim(),
                time: String(n.time || "08:00 hrs").trim(),
                publishedAt: n.publishedAt || new Date().toISOString(),
                url: safeUrl(n.url),
                tags: Array.isArray(n.tags) ? n.tags : []
            }));

            const edition = {
                schemaVersion: "1.0",
                id,
                date: iso,
                dateLabel: parsed.dateLabel || iso,
                generatedAt: parsed.generatedAt || new Date().toISOString(),
                editionType: parsed.editionType || "claude-pro",
                sourceLabel: parsed.sourceLabel || "Importada (JSON)",
                briefSubtitle: parsed.briefSubtitle || `${normalizedNews.length} notas importadas`,
                aiProviderUsed: parsed.aiProviderUsed || "Claude Pro",
                briefs: Array.isArray(parsed.briefs) && parsed.briefs.length > 0
                    ? parsed.briefs.slice(0, 3).map((b) => ({ tag: String(b.tag || "Clave"), text: String(b.text || "") }))
                    : [{ tag: "Clave", text: normalizedNews[0].title }],
                news: normalizedNews
            };

            appState.importedEditions[id] = edition;
            saveJSON(STORAGE_KEYS.importedEditions, appState.importedEditions);
            appState.archiveIndex = [
                { id, label: `${iso} (${edition.editionType})`, dateLabel: edition.dateLabel, editionType: edition.editionType, source: "local" },
                ...appState.archiveIndex.filter((e) => e.id !== id)
            ];
            appState.currentEdition = edition;
            appState.activeEditionId = id;
            appState.showSavedOnly = false;

            renderEditionSelect();
            updateSavedBadge();
            renderBriefs();
            renderNewsFilters();
            renderNews();
            populateSingleNoteSelect();

            status.textContent = `✓ Importadas ${normalizedNews.length} noticias.`;
            showToast(`Edición "${id}" cargada con éxito.`);
        } catch (err) {
            status.textContent = `Error: ${err.message}`;
            showToast("JSON inválido. Revisa el formato.", true);
        }
    }

    function downloadJsonFile(filename, data) {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    // ---------------------------------------------------------------------
    // 14. EVENT LISTENERS (ÚNICOS, SIN DUPLICADOS)
    // ---------------------------------------------------------------------
    function bindEvents() {
        $("stateSelect").addEventListener("change", (e) => {
            appState.selectedState = e.target.value;
            localStorage.setItem(STORAGE_KEYS.state, appState.selectedState);
            renderBriefs();
            renderNewsFilters();
            renderNews();
            populateSingleNoteSelect();
            updateAIContextSummary();
            if ($("claudePromptPreview")) $("claudePromptPreview").value = buildClaudeProPrompt();
        });

        $("themeSelect").addEventListener("change", (e) => applyTheme(e.target.value));
        $("fontDecBtn").addEventListener("click", () => applyFontScale(appState.fontScale - 0.08));
        $("fontResetBtn").addEventListener("click", () => applyFontScale(1));
        $("fontIncBtn").addEventListener("click", () => applyFontScale(appState.fontScale + 0.08));
        $("editionSelect").addEventListener("change", (e) => selectEdition(e.target.value));
        $("refreshLiveBtn").addEventListener("click", refreshLiveRSS);
        $("openSettingsBtn").addEventListener("click", () => openSettingsModal("ai"));

        $("tabNewsBtn").addEventListener("click", () => switchPage("news"));
        $("tabMarketsBtn").addEventListener("click", () => switchPage("markets"));

        $("searchInput").addEventListener("input", (e) => {
            appState.search = e.target.value;
            if (appState.page !== "news") switchPage("news");
            renderNews();
        });

        $("toggleSavedBtn").addEventListener("click", () => {
            appState.showSavedOnly = !appState.showSavedOnly;
            if (appState.page !== "news") switchPage("news");
            updateSavedBadge();
            renderNewsFilters();
            renderNews();
        });

        $("audioBriefBtn").addEventListener("click", toggleAudioBrief);
        $("copyDigestBtn").addEventListener("click", copyDigestToClipboard);
        $("printEditionBtn").addEventListener("click", () => window.print());
        $("openSourcesBtn").addEventListener("click", openSourcesModal);
        $("footerSourcesBtn").addEventListener("click", openSourcesModal);
        $("footerSettingsBtn").addEventListener("click", () => openSettingsModal("automation"));
        $("footerExportBtn").addEventListener("click", () => downloadJsonFile(`el-briefing-${appState.activeEditionId || "edicion"}.json`, appState.currentEdition));

        // Delegación para filtros
        $("levelFilters").addEventListener("click", (e) => {
            const btn = e.target.closest(".level-btn");
            if (!btn) return;
            appState.showSavedOnly = false;
            appState.level = btn.dataset.level;
            updateSavedBadge();
            renderNewsFilters();
            renderNews();
        });

        $("categoryFilters").addEventListener("click", (e) => {
            const btn = e.target.closest(".cat-btn");
            if (!btn) return;
            appState.category = btn.dataset.category;
            renderNewsFilters();
            renderNews();
        });

        $("officialOnlyToggle").addEventListener("change", (e) => {
            appState.officialOnly = e.target.checked;
            renderNews();
        });

        $("sortSelect").addEventListener("change", (e) => {
            appState.sortBy = e.target.value;
            localStorage.setItem(STORAGE_KEYS.sortBy, appState.sortBy);
            renderNews();
        });

        $("viewGridBtn").addEventListener("click", () => {
            appState.viewMode = "grid";
            localStorage.setItem(STORAGE_KEYS.viewMode, "grid");
            renderNewsFilters();
            renderNews();
        });
        $("viewListBtn").addEventListener("click", () => {
            appState.viewMode = "list";
            localStorage.setItem(STORAGE_KEYS.viewMode, "list");
            renderNewsFilters();
            renderNews();
        });

        $("resetFiltersBtn").addEventListener("click", () => {
            appState.level = "Todas";
            appState.category = "Todos los temas";
            appState.officialOnly = false;
            appState.search = "";
            appState.showSavedOnly = false;
            $("searchInput").value = "";
            updateSavedBadge();
            renderNewsFilters();
            renderNews();
        });

        // Delegación para tarjetas de noticias y noticias relacionadas
        const handleNewsAction = (e) => {
            if (e.target.closest("[data-stop-prop='1']")) return;
            const act = e.target.closest("[data-action]");
            if (!act) return;
            const id = act.dataset.id;
            if (act.dataset.action === "preview") openPreview(id);
            if (act.dataset.action === "save") toggleSaveNews(id);
            if (act.dataset.action === "read") toggleReadNews(id);
            if (act.dataset.action === "analyze") openGeminiDrawerWithNote(id);
        };
        $("newsGrid").addEventListener("click", handleNewsAction);
        $("relatedAssetNewsList").addEventListener("click", handleNewsAction);

        // Modal de vista previa
        $("closeModalBtn").addEventListener("click", closePreview);
        $("previewModal").addEventListener("click", (e) => {
            if (e.target.id === "previewModal") closePreview();
        });
        $("modalSaveBtn").addEventListener("click", () => {
            if (appState.activeModalItemId) toggleSaveNews(appState.activeModalItemId);
        });
        $("modalReadBtn").addEventListener("click", () => {
            if (appState.activeModalItemId) toggleReadNews(appState.activeModalItemId);
        });
        $("modalAnalyzeBtn").addEventListener("click", () => {
            const id = appState.activeModalItemId;
            if (id) {
                closePreview();
                openGeminiDrawerWithNote(id);
            }
        });
        $("modalPersonalNote").addEventListener("input", (e) => {
            const id = appState.activeModalItemId;
            if (!id) return;
            appState.personalNotes[id] = e.target.value;
            saveJSON(STORAGE_KEYS.personalNotes, appState.personalNotes);
            renderNews();
        });

        // Modal de fuentes
        $("closeSourcesModalBtn").addEventListener("click", closeSourcesModal);
        $("sourcesModal").addEventListener("click", (e) => {
            if (e.target.id === "sourcesModal") closeSourcesModal();
        });

        // Modal de configuración
        $("closeSettingsModalBtn").addEventListener("click", closeSettingsModal);
        $("settingsModal").addEventListener("click", (e) => {
            if (e.target.id === "settingsModal") closeSettingsModal();
        });
        document.querySelectorAll(".stab-btn").forEach((btn) => {
            btn.addEventListener("click", () => switchSettingsTab(btn.dataset.stab));
        });

        $("saveAiConfigBtn").addEventListener("click", () => {
            appState.aiConfig = {
                provider: $("aiProviderSelect").value,
                model: $("aiModelInput").value.trim(),
                apiKey: $("aiApiKeyInput").value.trim()
            };
            saveJSON(STORAGE_KEYS.aiConfig, appState.aiConfig);
            updateAiProviderLabels();
            $("aiConfigStatus").textContent = "✓ Configuración guardada localmente.";
            showToast("Configuración de IA actualizada.");
        });
        $("clearAiKeyBtn").addEventListener("click", () => {
            appState.aiConfig = { provider: "local", model: "", apiKey: "" };
            saveJSON(STORAGE_KEYS.aiConfig, appState.aiConfig);
            $("aiProviderSelect").value = "local";
            $("aiModelInput").value = "";
            $("aiApiKeyInput").value = "";
            updateAiProviderLabels();
            $("aiConfigStatus").textContent = "API Key eliminada.";
        });

        $("copyClaudePromptBtn").addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText($("claudePromptPreview").value);
                showToast("Prompt Maestro copiado para Claude Pro.");
            } catch {
                showToast("Selecciona y copia el texto manualmente.", true);
            }
        });
        $("importJsonBtn").addEventListener("click", () => importEditionFromJsonString($("importJsonInput").value));
        $("importJsonFile").addEventListener("change", (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                $("importJsonInput").value = String(reader.result || "");
                importEditionFromJsonString(String(reader.result || ""));
            };
            reader.readAsText(file, "utf-8");
        });

        $("exportCurrentEditionBtn").addEventListener("click", () => downloadJsonFile(`el-briefing-${appState.activeEditionId || "edicion"}.json`, appState.currentEdition));
        $("downloadTemplateBtn").addEventListener("click", () => {
            downloadJsonFile("plantilla-el-briefing.json", {
                schemaVersion: "1.0",
                id: "YYYY-MM-DD",
                date: "YYYY-MM-DD",
                dateLabel: "Fecha legible",
                editionType: "claude-pro",
                sourceLabel: "Curada manualmente",
                briefs: [{ tag: "Global", text: "Resumen 1" }, { tag: "México", text: "Resumen 2" }, { tag: "Estatal", text: "Resumen 3" }],
                news: [{ id: "n-1", level: "México", stateName: null, category: "Anuncios Oficiales", isOfficial: true, title: "Titular", summary: "Resumen", what: "Qué pasó", why: "Por qué importa", source: "DOF", time: "07:00 hrs", url: "https://www.dof.gob.mx/", tags: ["dof"] }]
            });
        });

        $("addFeedForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const name = $("customFeedName").value.trim();
            const url = safeUrl($("customFeedUrl").value.trim());
            if (!name || url === "#") {
                showToast("Ingresa un nombre y una URL http/https válida.", true);
                return;
            }
            appState.customFeeds.push({
                id: `cf-${Date.now()}`,
                name,
                url,
                level: $("customFeedLevel").value,
                category: $("customFeedCategory").value,
                isOfficial: $("customFeedCategory").value === "Anuncios Oficiales"
            });
            saveJSON(STORAGE_KEYS.customFeeds, appState.customFeeds);
            $("customFeedName").value = "";
            $("customFeedUrl").value = "";
            renderCustomFeedsList();
            showToast("Feed RSS personalizado agregado.");
        });

        $("customFeedsList").addEventListener("click", (e) => {
            const btn = e.target.closest(".del-feed-btn");
            if (!btn) return;
            const idx = Number(btn.dataset.delFeed);
            appState.customFeeds.splice(idx, 1);
            saveJSON(STORAGE_KEYS.customFeeds, appState.customFeeds);
            renderCustomFeedsList();
        });

        $("exportBackupBtn").addEventListener("click", () => {
            downloadJsonFile("respaldo-briefing-global.json", {
                exportedAt: new Date().toISOString(),
                savedIds: appState.savedIds,
                savedSnapshots: appState.savedSnapshots,
                personalNotes: appState.personalNotes,
                readIds: appState.readIds,
                watchlist: appState.watchlist,
                customTickers: appState.customTickers,
                customFeeds: appState.customFeeds,
                importedEditions: appState.importedEditions
            });
        });

        $("importBackupFile").addEventListener("change", (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const b = JSON.parse(String(reader.result || "{}"));
                    if (Array.isArray(b.savedIds)) appState.savedIds = b.savedIds;
                    if (b.savedSnapshots && typeof b.savedSnapshots === "object") appState.savedSnapshots = b.savedSnapshots;
                    if (b.personalNotes && typeof b.personalNotes === "object") appState.personalNotes = b.personalNotes;
                    if (Array.isArray(b.readIds)) appState.readIds = b.readIds;
                    if (Array.isArray(b.watchlist)) appState.watchlist = b.watchlist;
                    if (Array.isArray(b.customTickers)) appState.customTickers = b.customTickers;
                    if (Array.isArray(b.customFeeds)) appState.customFeeds = b.customFeeds;
                    if (b.importedEditions && typeof b.importedEditions === "object") appState.importedEditions = b.importedEditions;

                    saveJSON(STORAGE_KEYS.savedIds, appState.savedIds);
                    saveJSON(STORAGE_KEYS.savedSnapshots, appState.savedSnapshots);
                    saveJSON(STORAGE_KEYS.personalNotes, appState.personalNotes);
                    saveJSON(STORAGE_KEYS.readIds, appState.readIds);
                    saveJSON(STORAGE_KEYS.watchlist, appState.watchlist);
                    saveJSON(STORAGE_KEYS.customTickers, appState.customTickers);
                    saveJSON(STORAGE_KEYS.customFeeds, appState.customFeeds);
                    saveJSON(STORAGE_KEYS.importedEditions, appState.importedEditions);

                    Object.values(appState.importedEditions).forEach((ed) => {
                        if (ed?.id && !appState.archiveIndex.some((e) => e.id === ed.id)) {
                            appState.archiveIndex.unshift({
                                id: ed.id,
                                label: `${ed.id} (Importada)`,
                                dateLabel: ed.dateLabel || ed.id,
                                editionType: ed.editionType || "manual",
                                source: "local"
                            });
                        }
                    });
                    appState.archiveIndex.sort((a, b) => String(b.id).localeCompare(String(a.id)));
                    renderEditionSelect();
                    updateSavedBadge();
                    renderCustomFeedsList();
                    renderNews();
                    if (appState.page === "markets") renderMarketsPage();
                    showToast("Respaldo restaurado correctamente.");
                } catch {
                    showToast("Archivo de respaldo inválido.", true);
                }
            };
            reader.readAsText(file, "utf-8");
        });

        $("clearLocalDataBtn").addEventListener("click", () => {
            Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
            showToast("Caché local restablecida. Recargando…");
            setTimeout(() => window.location.reload(), 650);
        });

        // Chatbot flotante IA
        $("openGeminiDrawerBtn").addEventListener("click", openGeminiDrawer);
        $("closeGeminiDrawerBtn").addEventListener("click", closeGeminiDrawer);
        $("geminiDrawerBackdrop").addEventListener("click", closeGeminiDrawer);
        $("clearAiChatBtn").addEventListener("click", () => {
            $("aiChatMessages").innerHTML = `<div class="bg-bgSub/70 border border-borderCol rounded-xl p-2.5 text-textMain"><p class="font-bold text-accent2 mb-0.5">Conversación reiniciada</p><p class="text-textMuted text-[11px]">Selecciona el contexto y realiza tu pregunta.</p></div>`;
        });
        $("aiContextMode").addEventListener("change", updateAIContextSummary);
        $("aiSingleNoteSelect").addEventListener("change", updateAIContextSummary);
        document.querySelectorAll(".ai-topic-cb").forEach((cb) => cb.addEventListener("change", updateAIContextSummary));
        document.querySelectorAll(".ai-chip").forEach((btn) => {
            btn.addEventListener("click", () => askAIDrawer(btn.dataset.prompt));
        });
        $("aiChatForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const input = $("aiQuestionInput");
            const val = input.value;
            input.value = "";
            askAIDrawer(val);
        });

        // Mercados: tarjetas macro, temporalidad, tabs de bolsa, ordenamiento, favoritos y ticker custom
        $("pageMarkets").addEventListener("click", (e) => {
            const card = e.target.closest(".asset-card-btn");
            if (card) {
                appState.activeAssetKey = card.dataset.assetKey;
                renderMarketsPage();
                $("detailPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
                return;
            }
            const favBtn = e.target.closest(".fav-btn");
            if (favBtn) {
                e.stopPropagation();
                const t = favBtn.dataset.fav;
                if (appState.watchlist.includes(t)) {
                    appState.watchlist = appState.watchlist.filter((x) => x !== t);
                } else {
                    appState.watchlist.push(t);
                }
                saveJSON(STORAGE_KEYS.watchlist, appState.watchlist);
                renderStocksTable();
                return;
            }
            const row = e.target.closest(".stock-row");
            if (row) {
                appState.activeAssetKey = row.dataset.ticker;
                renderMarketsPage();
                $("detailPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
        });

        document.querySelectorAll(".tf-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                appState.timeframe = btn.dataset.tf;
                document.querySelectorAll(".tf-btn").forEach((b) => {
                    const active = b.dataset.tf === appState.timeframe;
                    b.className = `tf-btn px-3 py-1 rounded text-xs font-mono font-bold border transition ${
                        active ? "border-accent bg-accent text-accentText" : "border-borderCol text-textMuted hover:text-textMain"
                    }`;
                });
                renderHistoryChart();
            });
        });

        document.querySelectorAll(".ex-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                appState.exchangeFilter = btn.dataset.ex;
                document.querySelectorAll(".ex-btn").forEach((b) => {
                    const active = b.dataset.ex === appState.exchangeFilter;
                    b.className = `ex-btn py-3 px-3 text-xs font-bold uppercase tracking-wider transition ${
                        active ? "bg-accent text-accentText" : "text-textMain hover:bg-bgSub"
                    }`;
                });
                renderStocksTable();
            });
        });

        document.querySelectorAll(".sort-th").forEach((th) => {
            th.addEventListener("click", () => {
                const k = th.dataset.sort;
                if (appState.stockSort.key === k) {
                    appState.stockSort.dir = appState.stockSort.dir === "asc" ? "desc" : "asc";
                } else {
                    appState.stockSort = { key: k, dir: k === "name" ? "asc" : "desc" };
                }
                renderStocksTable();
            });
        });

        $("stockSearchInput").addEventListener("input", (e) => {
            appState.stockSearch = e.target.value;
            renderStocksTable();
        });

        $("addTickerForm").addEventListener("submit", (e) => {
            e.preventDefault();
            const symbol = $("newTickerSymbol").value.trim().toUpperCase();
            const name = $("newTickerName").value.trim() || symbol;
            const exchange = $("newTickerExchange").value;
            if (!symbol) return;
            if (getAllStocks().some((s) => s.ticker === symbol)) {
                showToast("Ese ticker ya está en la tabla.", true);
                return;
            }
            const cur = exchange === "SSE" ? "¥" : "$";
            appState.customTickers.push({
                ticker: symbol,
                name,
                exchange,
                price: 0,
                changePct: 0,
                currency: cur,
                cap: "—",
                capValue: 0,
                high52: "—",
                low52: "—",
                volPe: "—",
                spark: [100, 100],
                bias: "Neutral",
                analysis: "Emisora agregada manualmente. Al incluirla en data/markets.json y ejecutar fetch_daily_briefing.py obtendrá precio real diario.",
                catalysts: ["Seguimiento personalizado"],
                risks: ["Sin cotización histórica local aún"],
                isCustom: true
            });
            appState.watchlist.push(symbol);
            saveJSON(STORAGE_KEYS.customTickers, appState.customTickers);
            saveJSON(STORAGE_KEYS.watchlist, appState.watchlist);
            $("newTickerSymbol").value = "";
            $("newTickerName").value = "";
            renderStocksTable();
            showToast(`${symbol} agregado a tu seguimiento.`);
        });

        $("refreshGeminiBtn").addEventListener("click", refreshAssetAIAnalysis);

        // Atajos de teclado
        document.addEventListener("keydown", (e) => {
            const tag = (e.target.tagName || "").toLowerCase();
            const typing = tag === "input" || tag === "textarea" || tag === "select";

            if (e.key === "Escape") {
                closePreview();
                closeSourcesModal();
                closeSettingsModal();
                closeGeminiDrawer();
                return;
            }
            if (!typing && e.key === "/") {
                e.preventDefault();
                $("searchInput").focus();
            } else if (!typing && e.key === "1") {
                switchPage("news");
            } else if (!typing && e.key === "2") {
                switchPage("markets");
            }
        });
    }

    // ---------------------------------------------------------------------
    // 15. INICIALIZACIÓN
    // ---------------------------------------------------------------------
    async function init() {
        await loadInitialData();
        $("stateSelect").value = appState.selectedState;
        applyTheme(appState.theme);
        applyFontScale(appState.fontScale);
        updateAiProviderLabels();
        updateSavedBadge();
        renderEditionSelect();
        renderTicker();
        renderBriefs();
        renderNewsFilters();
        renderNews();
        populateSingleNoteSelect();
        bindEvents();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
