#!/usr/bin/env python3
"""
El Briefing Global — Generador diario automatizado (sin dependencias externas).

Fuentes:
  - RSS/Atom reales definidos en data/sources.json (DOF, Banxico, INEGI,
    El Economista, El Financiero, Expansión, BBC Mundo, EL PAÍS, CNBC,
    y búsquedas estatales/regionales).
  - Precios y series históricas desde Yahoo Finance v8 Chart API (sin API key).
  - Opcional: Banxico SIE API (si se configura BANXICO_TOKEN).
  - Opcional: Enriquecimiento editorial con Gemini API (GEMINI_API_KEY)
    o Anthropic Claude API (ANTHROPIC_API_KEY).

Salida:
  - data/latest.json y data/latest.js
  - data/markets.json y data/markets.js
  - data/archive/YYYY-MM-DD.json, data/archive/index.json y data/archive/index.js
"""

from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

try:
    from zoneinfo import ZoneInfo

    MX_TZ = ZoneInfo("America/Mexico_City")
except Exception:
    MX_TZ = dt.timezone(dt.timedelta(hours=-6))

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ARCHIVE_DIR = DATA_DIR / "archive"
SOURCES_PATH = DATA_DIR / "sources.json"
MARKETS_PATH = DATA_DIR / "markets.json"
LATEST_PATH = DATA_DIR / "latest.json"
ARCHIVE_INDEX_PATH = ARCHIVE_DIR / "index.json"

USER_AGENT = (
    "Mozilla/5.0 (compatible; ElBriefingGlobalBot/1.0; "
    "+https://github.com/el-briefing-global)"
)
MAX_ARCHIVE_DAYS = 90

DAYS_ES = [
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
]
MONTHS_ES = [
    "",
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
]
MONTHS_SHORT_ES = [
    "",
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
]


def log(msg: str) -> None:
    print(f"[briefing] {msg}", flush=True)


def http_get_bytes(
    url: str, timeout: int = 18, headers: dict[str, str] | None = None
) -> bytes:
    req_headers = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def http_post_json(
    url: str,
    payload: dict[str, Any],
    headers: dict[str, str] | None = None,
    timeout: int = 45,
) -> dict[str, Any]:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req_headers = {
        "User-Agent": USER_AGENT,
        "Content-Type": "application/json",
    }
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=body, headers=req_headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def decode_xml_bytes(raw: bytes) -> str:
    # Detectar declaración encoding en el prólogo XML (DOF suele usar ISO-8859-1)
    head = raw[:200].decode("ascii", errors="ignore").lower()
    m = re.search(r'encoding=["\']([^"\']+)["\']', head)
    candidates = []
    if m:
        candidates.append(m.group(1))
    candidates.extend(["utf-8-sig", "utf-8", "iso-8859-1", "latin-1"])
    for enc in candidates:
        try:
            return raw.decode(enc)
        except Exception:
            continue
    return raw.decode("utf-8", errors="replace")


def clean_text(raw: str | None, max_len: int = 360) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<script[^>]*>.*?</script>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<style[^>]*>.*?</style>", " ", text, flags=re.S | re.I)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > max_len:
        cut = text[:max_len].rsplit(" ", 1)[0]
        text = (cut if len(cut) > max_len * 0.6 else text[:max_len]).rstrip(".,;:") + "…"
    return text


def local_tag(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    return tag.lower()


def parse_pub_datetime(raw: str | None, fallback_now: dt.datetime) -> dt.datetime:
    if not raw:
        return fallback_now
    raw = raw.strip()
    try:
        parsed = email.utils.parsedate_to_datetime(raw)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(MX_TZ)
    except Exception:
        pass
    try:
        iso = raw.replace("Z", "+00:00")
        parsed = dt.datetime.fromisoformat(iso)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(MX_TZ)
    except Exception:
        return fallback_now


def normalize_url(url: str) -> str:
    u = (url or "").strip()
    if not u:
        return ""
    try:
        p = urllib.parse.urlparse(u)
        if p.scheme not in ("http", "https"):
            return ""
        # Limpiar utm_* para deduplicar
        qs = [
            (k, v)
            for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True)
            if not k.lower().startswith("utm_")
        ]
        clean_q = urllib.parse.urlencode(qs)
        return urllib.parse.urlunparse((p.scheme, p.netloc.lower(), p.path, p.params, clean_q, ""))
    except Exception:
        return u


def title_fingerprint(title: str) -> str:
    t = re.sub(r"[^a-záéíóúüñ0-9]+", " ", title.lower())
    words = [w for w in t.split() if len(w) > 3]
    return " ".join(words[:7])


def classify_category(title: str, summary: str, default_cat: str, is_official: bool) -> str:
    blob = f"{title} {summary}".lower()
    if is_official or any(
        k in blob
        for k in (
            "dof",
            "diario oficial",
            "gaceta oficial",
            "decreto",
            "licitación",
            "licitacion",
            "comunicado oficial",
            "inegi",
            "acuerdo por el que",
            "reglas de operación",
        )
    ):
        return "Anuncios Oficiales"
    if any(
        k in blob
        for k in (
            "política pública",
            "politica publica",
            "reforma",
            "presupuesto",
            "ley ",
            "congreso",
            "senado",
            "diputados",
            "tasa de interés",
            "política monetaria",
            "banxico",
            "arancel",
            "estímulo fiscal",
            "impuesto",
            "shcp",
            "hacienda",
            "fed ",
            "bce ",
            "subsidio",
            "regulación",
        )
    ):
        return "Políticas Públicas"
    if any(
        k in blob
        for k in (
            "bmv",
            "ipc",
            "bolsa",
            "nasdaq",
            "s&p",
            "dow jones",
            "wall street",
            "acciones",
            "oro ",
            "plata ",
            "dólar",
            "peso mexicano",
            "tipo de cambio",
            "inflación",
            "pib",
            "bonos",
            "cetes",
            "petróleo",
            "cobre",
            "mercado",
            "tasas",
            "divisas",
            "shanghai",
        )
    ):
        return "Economía y Bolsas"
    if any(
        k in blob
        for k in (
            "empresa",
            "nvidia",
            "apple",
            "microsoft",
            "walmart",
            "walmex",
            "femsa",
            "banorte",
            "grupo méxico",
            "pemex",
            "trimestral",
            "utilidades",
            "fusión",
            "adquisición",
            "planta",
            "fábrica",
            "parque industrial",
            "inversión privada",
            "nearshoring",
            "ceo",
            "emisora",
        )
    ):
        return "Empresas"
    if any(
        k in blob
        for k in (
            "geopolít",
            "geopolit",
            "china",
            "ee. uu.",
            "estados unidos",
            "rusia",
            "ucrania",
            "europa",
            "medio oriente",
            "t-mec",
            "aduana",
            "frontera",
            "comercio exterior",
            "exportaci",
            "cumbre",
            "otan",
            "semiconductor",
            "puerto",
        )
    ):
        return "Geopolítica"
    return default_cat


def extract_tags(title: str, summary: str, source: str, level: str) -> list[str]:
    blob = f"{title} {summary} {source}".lower()
    keywords = [
        ("oro", ["oro", "gold", "xau"]),
        ("plata", ["plata", "silver", "xag"]),
        ("cobre", ["cobre", "copper"]),
        ("petroleo", ["petróleo", "petroleo", "wti", "crudo", "pemex"]),
        ("gas", ["gas natural", "gnl"]),
        ("usdmxn", ["peso mexicano", "dólar", "dolar", "usd/mxn", "tipo de cambio"]),
        ("eurusd", ["euro", "eur/usd", "bce"]),
        ("ipc", ["ipc", "bmv", "bolsa mexicana"]),
        ("spx", ["s&p", "wall street"]),
        ("ixic", ["nasdaq", "tech"]),
        ("sse", ["shanghái", "shanghai", "china"]),
        ("us10y", ["tesoro", "us10y", "bono"]),
        ("mx10y", ["cetes", "bonos m", "udibono", "deuda"]),
        ("banxico", ["banxico", "banco de méxico"]),
        ("fed", ["fed ", "reserva federal", "fomc", "powell"]),
        ("dof", ["dof", "diario oficial"]),
        ("inegi", ["inegi"]),
        ("shcp", ["shcp", "hacienda"]),
        ("nvda", ["nvidia", "nvda"]),
        ("aapl", ["apple", "aapl"]),
        ("msft", ["microsoft", "msft"]),
        ("walmex", ["walmex", "walmart"]),
        ("gmexicob", ["grupo méxico", "gmexico"]),
        ("gfnorteo", ["banorte", "gfnorte"]),
        ("femsaubd", ["femsa", "oxxo"]),
        ("ia", ["inteligencia artificial", " ia ", "semiconductor", "chips"]),
        ("nearshoring", ["nearshoring", "corredor", "parque industrial"]),
    ]
    tags = [level.lower()]
    for tag, needles in keywords:
        if any(n in blob for n in needles):
            tags.append(tag)
    return list(dict.fromkeys(tags))[:8]


def strip_gnews_suffix(title: str) -> tuple[str, str | None]:
    # Google News RSS agrega " - Nombre del Medio" al final del título
    if " - " in title:
        parts = title.rsplit(" - ", 1)
        if len(parts[1]) <= 48 and len(parts[0]) >= 18:
            return parts[0].strip(), parts[1].strip()
    return title, None


def parse_feed_items(
    xml_text: str,
    feed_name: str,
    level: str,
    default_cat: str,
    is_official: bool,
    state_name: str | None,
    region_label: str | None,
    max_items: int,
    now: dt.datetime,
    is_google_news: bool = False,
) -> list[dict[str, Any]]:
    # Limpiar caracteres de control inválidos en XML 1.0
    xml_text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", xml_text)
    root = ET.fromstring(xml_text)

    entries: list[ET.Element] = []
    for elem in root.iter():
        lt = local_tag(elem.tag)
        if lt in ("item", "entry"):
            entries.append(elem)

    items: list[dict[str, Any]] = []
    for entry in entries:
        raw_title = ""
        raw_link = ""
        raw_desc = ""
        raw_date = ""
        entry_source = ""

        for child in entry:
            lt = local_tag(child.tag)
            if lt == "title" and not raw_title:
                raw_title = child.text or ""
            elif lt == "link":
                href = child.attrib.get("href")
                rel = child.attrib.get("rel", "alternate")
                if href and rel in ("alternate", ""):
                    raw_link = href
                elif not raw_link and child.text:
                    raw_link = child.text.strip()
            elif lt in ("description", "summary", "content", "encoded") and not raw_desc:
                raw_desc = "".join(child.itertext())
            elif lt in ("pubdate", "published", "updated", "date") and not raw_date:
                raw_date = child.text or ""
            elif lt == "source" and child.text:
                entry_source = child.text.strip()

        title = clean_text(raw_title, max_len=190)
        if not title or len(title) < 12:
            continue

        source = entry_source or feed_name
        if is_google_news:
            stripped_title, suffix_src = strip_gnews_suffix(title)
            title = stripped_title
            if suffix_src and not entry_source:
                source = suffix_src

        summary = clean_text(raw_desc, max_len=280)
        if not summary or summary.lower() == title.lower():
            summary = f"Nota reportada por {source}. Abre la fuente original para consultar el comunicado o artículo completo."

        url = normalize_url(raw_link)
        if not url:
            continue

        pub_dt = parse_pub_datetime(raw_date, now)
        # Ignorar notas muy viejas (> 14 días) en feeds RSS si traen fecha válida
        if (now - pub_dt).days > 14:
            continue

        cat = classify_category(title, summary, default_cat, is_official)
        item_id = "rss-" + hashlib.sha1(f"{url}|{title}".encode("utf-8")).hexdigest()[:12]
        items.append(
            {
                "id": item_id,
                "level": level,
                "stateName": state_name,
                "regionLabel": region_label,
                "category": cat,
                "isOfficial": bool(is_official),
                "title": title,
                "summary": summary,
                "what": summary,
                "why": default_why_text(level, cat, state_name, region_label, source),
                "source": source,
                "time": pub_dt.strftime("%H:%M hrs"),
                "publishedAt": pub_dt.isoformat(),
                "url": url,
                "tags": extract_tags(title, summary, source, level),
            }
        )
        if len(items) >= max_items:
            break

    return items


def default_why_text(
    level: str,
    category: str,
    state_name: str | None,
    region_label: str | None,
    source: str,
) -> str:
    if category == "Anuncios Oficiales":
        scope = f"en {state_name}" if state_name else "en el ámbito federal"
        return (
            f"Publicación o comunicado oficial ({source}) con posible impacto normativo, "
            f"presupuestal o regulatorio {scope}."
        )
    if category == "Políticas Públicas":
        return (
            "Incidencia directa en reglas económicas, tasas, gasto público o incentivos "
            "de inversión para empresas y ciudadanos."
        )
    if category == "Economía y Bolsas":
        return (
            "Señal relevante para valuaciones bursátiles, tasas de interés, materias primas "
            "o tipo de cambio USD/MXN."
        )
    if category == "Empresas":
        return (
            "Indicador del desempeño corporativo, cadenas de suministro, empleo o flujos "
            "de capital sectorial."
        )
    if level == "Regional" and region_label:
        return f"Afecta la dinámica logística, energética o comercial de la región {region_label}."
    return (
        "Contexto estratégico que conviene seguir para anticipar ajustes económicos, "
        "comerciales o regulatorios."
    )


def fetch_all_news(
    sources_cfg: dict[str, Any], states_filter: list[str], now: dt.datetime
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    all_items: list[dict[str, Any]] = []
    seen_urls: set[str] = set()
    seen_fps: set[str] = set()
    ok_feeds = 0
    failed_feeds: list[str] = []

    def add_unique(candidates: list[dict[str, Any]]) -> None:
        for it in candidates:
            fp = title_fingerprint(it["title"])
            if it["url"] in seen_urls or (fp and fp in seen_fps):
                continue
            seen_urls.add(it["url"])
            if fp:
                seen_fps.add(fp)
            all_items.append(it)

    # 1. Feeds generales (Internacional + México)
    for feed in sources_cfg.get("feeds", []):
        if not feed.get("enabled", True):
            continue
        url = feed["url"]
        name = feed["name"]
        try:
            raw = http_get_bytes(url, timeout=18)
            xml_text = decode_xml_bytes(raw)
            parsed = parse_feed_items(
                xml_text=xml_text,
                feed_name=name,
                level=feed.get("level", "México"),
                default_cat=feed.get("category", "Economía y Bolsas"),
                is_official=bool(feed.get("isOfficial", False)),
                state_name=None,
                region_label=None,
                max_items=int(feed.get("maxItems", 5)),
                now=now,
                is_google_news="news.google.com" in url,
            )
            add_unique(parsed)
            ok_feeds += 1
            log(f"RSS OK ({len(parsed)}): {name}")
        except Exception as exc:
            failed_feeds.append(f"{name}: {exc}")
            log(f"RSS FAIL: {name} -> {exc}")

    # 2. Feeds estatales y regionales
    states_map = sources_cfg.get("states", {})
    selected_states = states_filter or list(states_map.keys())
    for st_name in selected_states:
        st_cfg = states_map.get(st_name)
        if not st_cfg:
            continue
        region_label = st_cfg.get("region", st_name)
        for lf in st_cfg.get("localFeeds", []):
            try:
                raw = http_get_bytes(lf["url"], timeout=16)
                xml_text = decode_xml_bytes(raw)
                parsed = parse_feed_items(
                    xml_text=xml_text,
                    feed_name=lf["name"],
                    level="Estatal",
                    default_cat=lf.get("category", "Políticas Públicas"),
                    is_official=bool(lf.get("isOfficial", False)),
                    state_name=st_name,
                    region_label=region_label,
                    max_items=3,
                    now=now,
                    is_google_news="news.google.com" in lf["url"],
                )
                add_unique(parsed)
                ok_feeds += 1
                log(f"Estatal OK ({len(parsed)}): {st_name} / {lf['name']}")
            except Exception as exc:
                failed_feeds.append(f"{st_name} - {lf['name']}: {exc}")
                log(f"Estatal FAIL: {st_name} / {lf['name']} -> {exc}")

        reg_q = st_cfg.get("regionalQuery")
        if reg_q:
            encoded = urllib.parse.quote_plus(reg_q)
            reg_url = (
                f"https://news.google.com/rss/search?q={encoded}"
                "&hl=es-419&gl=MX&ceid=MX:es-419"
            )
            try:
                raw = http_get_bytes(reg_url, timeout=16)
                xml_text = decode_xml_bytes(raw)
                parsed = parse_feed_items(
                    xml_text=xml_text,
                    feed_name=f"Regional · {region_label}",
                    level="Regional",
                    default_cat="Geopolítica",
                    is_official=False,
                    state_name=st_name,
                    region_label=region_label,
                    max_items=3,
                    now=now,
                    is_google_news=True,
                )
                add_unique(parsed)
                ok_feeds += 1
                log(f"Regional OK ({len(parsed)}): {st_name} ({region_label})")
            except Exception as exc:
                failed_feeds.append(f"Regional {st_name}: {exc}")
                log(f"Regional FAIL: {st_name} -> {exc}")

    all_items.sort(key=lambda x: x.get("publishedAt", ""), reverse=True)
    meta = {
        "okFeeds": ok_feeds,
        "failedFeedsCount": len(failed_feeds),
        "failedFeeds": failed_feeds[:15],
    }
    return all_items, meta


def fmt_num(val: float, currency: str = "", unit: str = "", decimals: int = 2) -> str:
    return f"{currency}{val:,.{decimals}f}{unit}"


def fmt_cap(val: float | None, exchange: str) -> str:
    if not val or val <= 0:
        return "—"
    suffix = "MXN" if exchange == "BMV" else ("CNY" if exchange == "SSE" else "USD")
    sym = "¥" if exchange == "SSE" else "$"
    if exchange == "BMV":
        # En español, 1 billón = 10^12 (trillion en inglés)
        if val >= 1e12:
            return f"{sym}{val / 1e12:.2f}B {suffix}"
        if val >= 1e9:
            return f"{sym}{val / 1e9:.0f}MM {suffix}"
        return f"{sym}{val:,.0f} {suffix}"
    if val >= 1e12:
        return f"{sym}{val / 1e12:.2f}T {suffix}"
    if val >= 1e9:
        return f"{sym}{val / 1e9:.0f}B {suffix}"
    return f"{sym}{val:,.0f} {suffix}"


def yahoo_fetch_series(symbol: str, range_str: str, interval: str) -> dict[str, Any] | None:
    encoded = urllib.parse.quote(symbol, safe="")
    url = (
        f"https://query1.finance.yahoo.com/v8/finance/chart/{encoded}"
        f"?range={range_str}&interval={interval}&includePrePost=false"
    )
    try:
        raw = http_get_bytes(url, timeout=15)
        data = json.loads(raw.decode("utf-8", errors="replace"))
        result = data["chart"]["result"][0]
        meta = result.get("meta", {})
        timestamps = result.get("timestamp") or []
        closes = (result.get("indicators", {}).get("quote") or [{}])[0].get("close") or []
        points = [
            (int(ts), float(cl))
            for ts, cl in zip(timestamps, closes)
            if ts is not None and cl is not None
        ]
        if not points:
            return None
        return {"meta": meta, "points": points}
    except Exception as exc:
        log(f"Yahoo FAIL ({symbol}, {range_str}): {exc}")
        return None


def build_tf_dict(points_1y: list[tuple[int, float]], points_5y: list[tuple[int, float]]) -> dict[str, Any]:
    def to_xy(pts: list[tuple[int, float]], mode: str) -> dict[str, list[Any]]:
        labels: list[str] = []
        values: list[float] = []
        for ts, val in pts:
            d = dt.datetime.fromtimestamp(ts, tz=MX_TZ)
            if mode == "day":
                labels.append(f"{d.day} {MONTHS_SHORT_ES[d.month]}")
            elif mode == "month":
                labels.append(f"{MONTHS_SHORT_ES[d.month]} {str(d.year)[2:]}")
            else:
                q = (d.month - 1) // 3 + 1
                labels.append(f"T{q} '{str(d.year)[2:]}")
            values.append(round(val, 4 if val < 10 else 2))
        return {"labels": labels, "values": values}

    # Muestrear 1A -> ~24 puntos, 6M -> ~26, 3M -> ~24, 1M -> ~22
    def sample(pts: list[tuple[int, float]], target: int) -> list[tuple[int, float]]:
        if len(pts) <= target:
            return pts
        step = (len(pts) - 1) / (target - 1)
        idxs = sorted({round(i * step) for i in range(target)})
        return [pts[i] for i in idxs]

    history: dict[str, Any] = {}
    if points_1y:
        history["1M"] = to_xy(points_1y[-22:], "day")
        history["3M"] = to_xy(sample(points_1y[-65:], 24), "day")
        history["6M"] = to_xy(sample(points_1y[-130:], 26), "day")
        history["1A"] = to_xy(sample(points_1y, 12), "month")
    if points_5y:
        history["5A"] = to_xy(sample(points_5y, 20), "quarter")
    return history


def fetch_banxico_indicators(token: str) -> list[dict[str, str]]:
    series_map = [
        ("BANXICO_RATE", "SF61745", "Tasa Banxico", "%", "Objetivo oficial SIE"),
        ("CETES_28D", "SF43936", "CETES 28d", "%", "Tasa anual SIE"),
        ("FIX_USDMXN", "SF43718", "FIX USD/MXN", "", "Banxico oficial"),
    ]
    out: list[dict[str, str]] = []
    ids = ",".join(s[1] for s in series_map)
    url = f"https://www.banxico.org.mx/SieAPIRest/service/v1/series/{ids}/datos/oportuno"
    try:
        raw = http_get_bytes(url, timeout=15, headers={"Bmx-Token": token})
        data = json.loads(raw.decode("utf-8", errors="replace"))
        bmx_series = {
            item["idSerie"]: item.get("datos", [{}])[0]
            for item in data.get("bmx", {}).get("series", [])
        }
        for ind_id, bmx_id, label, suffix, note in series_map:
            row = bmx_series.get(bmx_id)
            if row and row.get("dato") and row["dato"] != "N/E":
                val = row["dato"]
                fecha = row.get("fecha", "")
                out.append(
                    {
                        "id": ind_id,
                        "label": label,
                        "value": f"{val}{suffix}" if not label.startswith("FIX") else f"${val}",
                        "note": f"{note} ({fecha})",
                    }
                )
        log(f"Banxico SIE OK: {len(out)} indicadores")
    except Exception as exc:
        log(f"Banxico SIE FAIL: {exc}")
    return out


def fetch_markets(now: dt.datetime) -> dict[str, Any]:
    with MARKETS_PATH.open("r", encoding="utf-8") as f:
        snapshot = json.load(f)

    assets: dict[str, dict[str, Any]] = snapshot.get("assets", {})
    stocks: list[dict[str, Any]] = snapshot.get("stocks", [])
    updated_count = 0

    def update_entry(entry: dict[str, Any], symbol: str, is_stock: bool = False) -> None:
        nonlocal updated_count
        s1y = yahoo_fetch_series(symbol, "1y", "1d")
        if not s1y:
            return
        s5y = yahoo_fetch_series(symbol, "5y", "1mo")
        meta = s1y["meta"]
        pts = s1y["points"]
        price = float(meta.get("regularMarketPrice") or pts[-1][1])
        prev_close = None
        if len(pts) >= 2:
            prev_close = pts[-2][1]
        if prev_close is None or prev_close == 0:
            prev_close = float(meta.get("chartPreviousClose") or price)
        change_pct = ((price - prev_close) / prev_close * 100.0) if prev_close else 0.0

        decimals = 4 if (not is_stock and price < 2.5) else 2
        entry["price"] = round(price, decimals)
        entry["changePct"] = round(change_pct, 2)

        closes_only = [p[1] for p in pts]
        hi = float(meta.get("fiftyTwoWeekHigh") or max(closes_only))
        lo = float(meta.get("fiftyTwoWeekLow") or min(closes_only))
        cur = entry.get("currency", "")
        unit = entry.get("unit", "")
        entry["high52"] = fmt_num(hi, cur, unit, decimals)
        entry["low52"] = fmt_num(lo, cur, unit, decimals)
        entry["spark"] = [round(v, decimals) for v in closes_only[-7:]]
        entry["history"] = build_tf_dict(pts, s5y["points"] if s5y else [])
        updated_count += 1

    for key, asset in assets.items():
        sym = asset.get("yahooSymbol")
        if sym:
            update_entry(asset, sym, is_stock=False)
            log(f"Mercado OK: {key} ({sym}) -> {asset['price']} ({asset['changePct']:+.2f}%)")

    # Recalcular Ratio Oro / Plata si ambos tienen datos
    xau = assets.get("XAU", {})
    xag = assets.get("XAG", {})
    if xau.get("price") and xag.get("price"):
        ratio = xau["price"] / xag["price"]
        r_spark = [
            round(a / b, 2)
            for a, b in zip(xau.get("spark", []), xag.get("spark", []))
            if b
        ]
        prev_r = r_spark[-2] if len(r_spark) >= 2 else ratio
        assets["XAU_XAG"]["price"] = round(ratio, 2)
        assets["XAU_XAG"]["changePct"] = round(((ratio - prev_r) / prev_r * 100.0) if prev_r else 0.0, 2)
        if r_spark:
            assets["XAU_XAG"]["spark"] = r_spark
            assets["XAU_XAG"]["high52"] = f"{max(r_spark):.2f}x"
            assets["XAU_XAG"]["low52"] = f"{min(r_spark):.2f}x"

    for stock in stocks:
        sym = stock.get("ticker")
        if sym:
            update_entry(stock, sym, is_stock=True)
            log(f"Acción OK: {sym} -> {stock['price']} ({stock['changePct']:+.2f}%)")

    bmx_token = os.environ.get("BANXICO_TOKEN", "").strip()
    if bmx_token:
        bmx_rows = fetch_banxico_indicators(bmx_token)
        if bmx_rows:
            existing = {x["id"]: x for x in snapshot.get("macroIndicators", [])}
            for row in bmx_rows:
                existing[row["id"]] = row
            snapshot["macroIndicators"] = list(existing.values())

    if updated_count > 0:
        snapshot["mode"] = "live"
        snapshot["asOf"] = now.isoformat()
        snapshot["asOfLabel"] = f"Yahoo Finance · {now.strftime('%d %b %Y, %H:%M hrs')}"
    else:
        log("ADVERTENCIA: No se obtuvieron cotizaciones en vivo; se conservan datos previos.")

    return snapshot


def build_default_briefs(news: list[dict[str, Any]]) -> list[dict[str, str]]:
    def pick(level: str) -> dict[str, Any] | None:
        return next((n for n in news if n.get("level") == level), None)

    out = []
    g = pick("Internacional")
    if g:
        out.append({"tag": "Global", "text": f"{g['title']} ({g['source']})."})
    m = pick("México")
    if m:
        out.append({"tag": "México", "text": f"{m['title']} ({m['source']})."})
    s = pick("Estatal") or pick("Regional")
    if s:
        out.append({"tag": "Estatal", "text": f"{s['title']} ({s['source']})."})
    while len(out) < 3 and len(news) > len(out):
        cand = news[len(out)]
        out.append({"tag": cand["level"], "text": f"{cand['title']} ({cand['source']})."})
    return out[:3]


def enrich_with_ai(
    news: list[dict[str, Any]], markets: dict[str, Any], now: dt.datetime
) -> tuple[list[dict[str, str]] | None, str | None]:
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    claude_key = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    if not gemini_key and not claude_key:
        return None, None

    top_notes = news[:14]
    notes_block = "\n".join(
        f"- id={n['id']} | [{n['level']} / {n['category']}] {n['title']} — {n['summary']} (Fuente: {n['source']})"
        for n in top_notes
    )
    market_line = ""
    assets = markets.get("assets", {})
    for k in ("IPC", "SPX", "XAU", "XAG", "USDMXN", "WTI"):
        a = assets.get(k)
        if a:
            market_line += f"{a['ticker']}={a['price']} ({a['changePct']:+.2f}%), "

    prompt = (
        f"Eres el editor jefe de 'El Briefing Global' (periódico geopolítico y financiero en español). "
        f"Hoy es {now.strftime('%Y-%m-%d')}.\n\n"
        f"Mercados de hoy: {market_line}\n\n"
        f"Noticias principales:\n{notes_block}\n\n"
        "Devuelve EXCLUSIVAMENTE un JSON válido (sin markdown ni texto extra) con esta estructura exacta:\n"
        "{\n"
        '  "briefs": [\n'
        '    {"tag": "Global", "text": "Resumen ejecutivo en 1 oración concreta"},\n'
        '    {"tag": "México", "text": "Resumen ejecutivo en 1 oración concreta"},\n'
        '    {"tag": "Estatal", "text": "Resumen ejecutivo en 1 oración concreta"}\n'
        "  ],\n"
        '  "enrichments": {\n'
        '    "<id>": {"summary": "1-2 oraciones concretas", "what": "Qué pasó exactamente", "why": "Por qué importa económicamente/políticamente"}\n'
        "  }\n"
        "}\n"
        "Usa solo los hechos presentes en las noticias y mercados; no inventes cifras."
    )

    raw_text = ""
    provider = None
    try:
        if gemini_key:
            model = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent?key={urllib.parse.quote(gemini_key)}"
            )
            res = http_post_json(
                url,
                {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {"responseMimeType": "application/json"},
                },
            )
            raw_text = res["candidates"][0]["content"]["parts"][0]["text"]
            provider = f"Gemini ({model})"
        elif claude_key:
            model = os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-4-20250514").strip()
            res = http_post_json(
                "https://api.anthropic.com/v1/messages",
                {
                    "model": model,
                    "max_tokens": 1800,
                    "messages": [{"role": "user", "content": prompt}],
                },
                headers={
                    "x-api-key": claude_key,
                    "anthropic-version": "2023-06-01",
                },
            )
            raw_text = res["content"][0]["text"]
            provider = f"Claude ({model})"

        m = re.search(r"\{.*\}", raw_text, flags=re.S)
        if not m:
            raise ValueError("La IA no devolvió JSON parseable")
        parsed = json.loads(m.group(0))

        enrichments = parsed.get("enrichments", {})
        if isinstance(enrichments, dict):
            for item in news:
                en = enrichments.get(item["id"])
                if isinstance(en, dict):
                    if en.get("summary"):
                        item["summary"] = str(en["summary"]).strip()
                    if en.get("what"):
                        item["what"] = str(en["what"]).strip()
                    if en.get("why"):
                        item["why"] = str(en["why"]).strip()

        briefs = parsed.get("briefs")
        if isinstance(briefs, list) and len(briefs) >= 2:
            clean_briefs = [
                {"tag": str(b.get("tag", "Clave"))[:18], "text": str(b.get("text", "")).strip()}
                for b in briefs[:3]
                if b.get("text")
            ]
            log(f"Enriquecimiento IA OK: {provider}")
            return clean_briefs, provider
    except Exception as exc:
        log(f"Enriquecimiento IA omitido/falló: {exc}")

    return None, None


def format_date_es(now: dt.datetime) -> str:
    return f"{DAYS_ES[now.weekday()]}, {now.day} de {MONTHS_ES[now.month]} de {now.year}"


def write_json_and_js(json_path: Path, js_path: Path, var_name: str, data: Any) -> None:
    json_path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(data, ensure_ascii=False, indent=2)
    json_path.write_text(serialized + "\n", encoding="utf-8")
    js_path.write_text(f"window.{var_name} = {serialized};\n", encoding="utf-8")


def update_archive_index(edition: dict[str, Any], now: dt.datetime) -> dict[str, Any]:
    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
    if ARCHIVE_INDEX_PATH.exists():
        try:
            index_data = json.loads(ARCHIVE_INDEX_PATH.read_text(encoding="utf-8"))
        except Exception:
            index_data = {"schemaVersion": "1.0", "editions": []}
    else:
        index_data = {"schemaVersion": "1.0", "editions": []}

    editions: list[dict[str, Any]] = index_data.get("editions", [])
    ed_id = edition["id"]
    short_label = f"{now.day} {MONTHS_SHORT_ES[now.month]} {now.year}"

    # Quitar entrada duplicada del mismo día
    editions = [e for e in editions if e.get("id") != ed_id]
    editions.insert(
        0,
        {
            "id": ed_id,
            "label": f"Hoy ({short_label})",
            "dateLabel": edition["dateLabel"],
            "editionType": edition["editionType"],
            "path": f"data/archive/{ed_id}.json",
        },
    )

    # Renombrar etiquetas antiguas a fechas limpias
    for idx, ed in enumerate(editions):
        if idx > 0 and ed.get("label", "").startswith("Hoy ("):
            ed["label"] = ed["label"][5:-1]

    editions = editions[:MAX_ARCHIVE_DAYS]
    index_data = {"schemaVersion": "1.0", "editions": editions}
    return index_data


def main() -> int:
    parser = argparse.ArgumentParser(description="Actualizador diario de El Briefing Global")
    parser.add_argument("--skip-markets", action="store_true", help="Omitir descarga de mercados")
    parser.add_argument("--skip-ai", action="store_true", help="Omitir enriquecimiento con IA")
    parser.add_argument("--states", type=str, default="", help="Estados separados por coma")
    parser.add_argument("--dry-run", action="store_true", help="No escribir archivos")
    args = parser.parse_args()

    now = dt.datetime.now(MX_TZ)
    log(f"Iniciando actualización: {now.isoformat()}")

    sources_cfg = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    env_states = os.environ.get("BRIEFING_STATES", "").strip()
    raw_states = args.states.strip() or env_states
    states_filter = [s.strip() for s in raw_states.split(",") if s.strip()] if raw_states else []

    news, feed_meta = fetch_all_news(sources_cfg, states_filter, now)
    log(f"Total noticias únicas: {len(news)} (feeds OK: {feed_meta['okFeeds']}, fallidos: {feed_meta['failedFeedsCount']})")

    if args.skip_markets:
        markets = json.loads(MARKETS_PATH.read_text(encoding="utf-8"))
    else:
        markets = fetch_markets(now)

    if len(news) == 0:
        log("ERROR: 0 noticias obtenidas. Se conserva data/latest.json existente para no dejar la portada vacía.")
        if not args.skip_markets and not args.dry_run and markets.get("mode") == "live":
            write_json_and_js(MARKETS_PATH, DATA_DIR / "markets.js", "BRIEFING_LIVE_MARKETS", markets)
        return 1

    ai_briefs, ai_provider = (None, None)
    if not args.skip_ai:
        ai_briefs, ai_provider = enrich_with_ai(news, markets, now)

    ed_id = now.strftime("%Y-%m-%d")
    edition = {
        "schemaVersion": "1.0",
        "id": ed_id,
        "date": ed_id,
        "dateLabel": format_date_es(now),
        "generatedAt": now.isoformat(),
        "editionType": "automated",
        "sourceLabel": (
            f"Automatizada · {feed_meta['okFeeds']} fuentes · {now.strftime('%H:%M hrs')}"
        ),
        "briefSubtitle": f"Edición automatizada · {len(news)} notas verificadas",
        "aiProviderUsed": ai_provider,
        "feedMeta": feed_meta,
        "briefs": ai_briefs or build_default_briefs(news),
        "news": news,
    }

    if args.dry_run:
        log(f"DRY RUN completado. Briefs: {len(edition['briefs'])}, Noticias: {len(news)}")
        return 0

    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
    archive_file = ARCHIVE_DIR / f"{ed_id}.json"
    archive_file.write_text(json.dumps(edition, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    write_json_and_js(LATEST_PATH, DATA_DIR / "latest.js", "BRIEFING_LIVE_DATA", edition)
    write_json_and_js(MARKETS_PATH, DATA_DIR / "markets.js", "BRIEFING_LIVE_MARKETS", markets)

    archive_index = update_archive_index(edition, now)
    write_json_and_js(
        ARCHIVE_INDEX_PATH,
        ARCHIVE_DIR / "index.js",
        "BRIEFING_ARCHIVE_INDEX",
        archive_index,
    )

    log("Archivos actualizados correctamente.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
