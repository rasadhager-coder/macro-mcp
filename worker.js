const FRED_BASE = "https://api.stlouisfed.org/fred";
const TREASURY_BASE = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service";
const WORLDBANK_BASE = "https://api.worldbank.org/v2";
const BLS_V1_BASE = "https://api.bls.gov/publicAPI/v1/timeseries/data/";
const BLS_V2_BASE = "https://api.bls.gov/publicAPI/v2/timeseries/data/";

const USER_AGENT = "Macro-MCP/1.0 (Cloudflare-Worker)";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

// calc: "index_pct" (hitung MoM% & YoY% dari index level),
//       "nfp_chg" (hitung selisih bulanan ribuan & avg 3m),
//       "rate_bp" (selisih + bps),
//       "pct_series" (sudah berupa %, hitung perubahan poin),
//       "level_diff" (selisih level biasa)
const PRESET_SERIES = {
  // Inflation
  CPIAUCSL: { category: "inflation", label: "US Headline CPI (Index, SA)", freq: "m", calc: "index_pct" },
  CPILFESL: { category: "inflation", label: "US Core CPI ex Food & Energy (Index, SA)", freq: "m", calc: "index_pct" },
  PCEPI: { category: "inflation", label: "US Headline PCE (Index, SA)", freq: "m", calc: "index_pct" },
  PCEPILFE: { category: "inflation", label: "US Core PCE (Index, SA)", freq: "m", calc: "index_pct" },
  STICKCPIM157SFRBATL: { category: "inflation", label: "Atlanta Fed Sticky Price CPI (Watchlist)", freq: "m", calc: "pct_series" },
  CORESTICKM159SFRBATL: { category: "inflation", label: "Atlanta Fed Core Sticky CPI 12m %", freq: "m", calc: "pct_series" },
  PPIFIS: { category: "inflation", label: "US PPI Final Demand (Index, SA)", freq: "m", calc: "index_pct" },
  T10YIE: { category: "inflation", label: "10Y Breakeven Inflation (%)", freq: "d", calc: "pct_series" },
  T5YIE: { category: "inflation", label: "5Y Breakeven Inflation (%)", freq: "d", calc: "pct_series" },
  T5YIFR: { category: "inflation", label: "5Y5Y Forward Inflation Expectation (%)", freq: "d", calc: "pct_series" },

  // Labor / NFP
  PAYEMS: { category: "labor_nfp", label: "Nonfarm Payrolls / NFP (Thousands, SA)", freq: "m", calc: "nfp_chg" },
  UNRATE: { category: "labor_nfp", label: "Unemployment Rate U-3 (%)", freq: "m", calc: "pct_series" },
  U6RATE: { category: "labor_nfp", label: "Underemployment Rate U-6 (%)", freq: "m", calc: "pct_series" },
  CIVPART: { category: "labor_nfp", label: "Labor Force Participation Rate (%)", freq: "m", calc: "pct_series" },
  CES0500000003: { category: "labor_nfp", label: "Avg Hourly Earnings Total Private ($/hr, SA)", freq: "m", calc: "index_pct" },
  ICSA: { category: "labor_nfp", label: "Initial Jobless Claims (Weekly, SA)", freq: "w", calc: "level_diff" },
  CCSA: { category: "labor_nfp", label: "Continued Jobless Claims (Weekly, SA)", freq: "w", calc: "level_diff" },
  JTSJOL: { category: "labor_nfp", label: "JOLTS Job Openings (Thousands, SA)", freq: "m", calc: "level_diff" },

  // Rates & Yield Curve
  DFF: { category: "rates_curve", label: "Fed Funds Effective Rate (%)", freq: "d", calc: "rate_bp" },
  DFEDTARU: { category: "rates_curve", label: "Fed Funds Target Upper (%)", freq: "d", calc: "rate_bp" },
  DFEDTARL: { category: "rates_curve", label: "Fed Funds Target Lower (%)", freq: "d", calc: "rate_bp" },
  SOFR: { category: "rates_curve", label: "SOFR (%)", freq: "d", calc: "rate_bp" },
  DGS3MO: { category: "rates_curve", label: "US 3M Treasury Yield (%)", freq: "d", calc: "rate_bp" },
  DGS2: { category: "rates_curve", label: "US 2Y Treasury Yield (%)", freq: "d", calc: "rate_bp" },
  DGS10: { category: "rates_curve", label: "US 10Y Treasury Yield (%)", freq: "d", calc: "rate_bp" },
  DGS30: { category: "rates_curve", label: "US 30Y Treasury Yield (%)", freq: "d", calc: "rate_bp" },
  DFII10: { category: "rates_curve", label: "US 10Y Real Yield / TIPS (%)", freq: "d", calc: "rate_bp" },
  T10Y2Y: { category: "rates_curve", label: "US 10Y-2Y Yield Spread / 2s10s (%)", freq: "d", calc: "rate_bp" },
  T10Y3M: { category: "rates_curve", label: "US 10Y-3M Yield Spread (%)", freq: "d", calc: "rate_bp" },

  // Liquidity
  WALCL: { category: "liquidity", label: "Fed Balance Sheet Total Assets (Millions USD)", freq: "w", calc: "level_diff" },
  WTREGEN: { category: "liquidity", label: "Treasury General Account / TGA (Millions USD)", freq: "w", calc: "level_diff" },
  RRPONTSYD: { category: "liquidity", label: "ON RRP Facility (Billions USD)", freq: "d", calc: "level_diff" },
  WRESBAL: { category: "liquidity", label: "Bank Reserve Balances at Fed (Millions USD)", freq: "w", calc: "level_diff" },
  M2SL: { category: "liquidity", label: "US M2 Money Stock (Billions USD, SA)", freq: "m", calc: "index_pct" },

  // Credit & Volatility
  BAMLH0A0HYM2: { category: "credit_vol", label: "US High Yield Credit Spread / OAS (%)", freq: "d", calc: "rate_bp" },
  BAMLC0A0CM: { category: "credit_vol", label: "US Investment Grade OAS (%)", freq: "d", calc: "rate_bp" },
  NFCI: { category: "credit_vol", label: "Chicago Fed Financial Conditions Index", freq: "w", calc: "level_diff" },
  VIXCLS: { category: "credit_vol", label: "CBOE VIX Index", freq: "d", calc: "level_diff" },

  // FX, Oil & Global Policy
  DTWEXBGS: { category: "fx_oil_global", label: "Trade-Weighted Broad USD Index (DXY proxy)", freq: "d", calc: "level_diff" },
  DEXJPUS: { category: "fx_oil_global", label: "USD/JPY Spot Rate", freq: "d", calc: "level_diff" },
  DEXUSEU: { category: "fx_oil_global", label: "EUR/USD Spot Rate", freq: "d", calc: "level_diff" },
  DCOILBRENTEU: { category: "fx_oil_global", label: "Brent Crude Oil ($/bbl)", freq: "d", calc: "level_diff" },
  DCOILWTICO: { category: "fx_oil_global", label: "WTI Crude Oil ($/bbl)", freq: "d", calc: "level_diff" },
  ECBDFR: { category: "fx_oil_global", label: "ECB Deposit Facility Rate (%)", freq: "d", calc: "rate_bp" },

  // Growth & Activity
  GDP: { category: "growth_activity", label: "US Nominal GDP (Billions USD, SAAR)", freq: "q", calc: "level_diff" },
  GDPC1: { category: "growth_activity", label: "US Real GDP (Billions Chained 2017 USD)", freq: "q", calc: "level_diff" },
  A191RL1Q225SBEA: { category: "growth_activity", label: "US Real GDP Growth (QoQ Annualized %)", freq: "q", calc: "pct_series" },
  INDPRO: { category: "growth_activity", label: "Industrial Production Index (SA)", freq: "m", calc: "index_pct" },
  RSAFS: { category: "growth_activity", label: "Advance Retail Sales (Millions USD, SA)", freq: "m", calc: "index_pct" },
  UMCSENT: { category: "growth_activity", label: "UMich Consumer Sentiment", freq: "m", calc: "level_diff" },
};

const DASHBOARD_GROUPS = {
  watchlist: [
    "STICKCPIM157SFRBATL", "BAMLH0A0HYM2", "VIXCLS", "DEXJPUS", "DCOILBRENTEU",
    "DGS10", "DGS2", "T10Y2Y", "DTWEXBGS", "DFF",
  ],
  inflation: [
    "CPIAUCSL", "CPILFESL", "PCEPI", "PCEPILFE", "STICKCPIM157SFRBATL",
    "CORESTICKM159SFRBATL", "PPIFIS", "T10YIE", "T5YIE", "T5YIFR",
  ],
  labor_nfp: [
    "PAYEMS", "UNRATE", "U6RATE", "CIVPART", "CES0500000003", "ICSA", "CCSA", "JTSJOL",
  ],
  rates_curve: [
    "DFF", "DFEDTARU", "DFEDTARL", "SOFR", "DGS3MO", "DGS2", "DGS10", "DGS30",
    "DFII10", "T10Y2Y", "T10Y3M",
  ],
  liquidity: ["WALCL", "WTREGEN", "RRPONTSYD", "WRESBAL", "M2SL"],
  credit_vol: ["BAMLH0A0HYM2", "BAMLC0A0CM", "NFCI", "VIXCLS"],
  fx_oil_global: ["DTWEXBGS", "DEXJPUS", "DEXUSEU", "DCOILBRENTEU", "DCOILWTICO", "ECBDFR"],
  growth_activity: ["GDP", "GDPC1", "A191RL1Q225SBEA", "INDPRO", "RSAFS", "UMCSENT"],
  // Sengaja dibatasi 28 seri inti biar aman di bawah batas 50 subrequest Cloudflare Free Plan
  all: [
    "CPIAUCSL", "CPILFESL", "PCEPILFE", "STICKCPIM157SFRBATL", "PPIFIS", "T10YIE",
    "PAYEMS", "UNRATE", "CES0500000003", "ICSA", "JTSJOL",
    "DFF", "SOFR", "DGS2", "DGS10", "T10Y2Y", "DFII10",
    "WALCL", "WTREGEN", "RRPONTSYD", "M2SL",
    "BAMLH0A0HYM2", "NFCI", "VIXCLS",
    "DTWEXBGS", "DEXJPUS", "DCOILBRENTEU", "ECBDFR",
  ],
};

const INFLATION_NFP_IDS = [
  "PAYEMS", "UNRATE", "U6RATE", "CIVPART", "CES0500000003", "ICSA", "JTSJOL",
  "CPIAUCSL", "CPILFESL", "PCEPI", "PCEPILFE", "STICKCPIM157SFRBATL",
  "CORESTICKM159SFRBATL", "PPIFIS", "T10YIE", "T5YIFR",
];

const BLS_PRESETS = {
  nfp: "CES0000000001",
  unrate: "LNS14000000",
  ahe: "CES0500000003",
  cpi_sa: "CUSR0000SA0",
  cpi_nsa: "CUUR0000SA0",
  core_cpi: "CUSR0000SA0L1E",
  ppi: "WPSFD4",
};

const WB_PRESETS = {
  cpi_yoy: "FP.CPI.TOTL.ZG",
  gdp_growth: "NY.GDP.MKTP.KD.ZG",
  debt_to_gdp: "GC.DOD.TOTL.GD.ZS",
  unemployment: "SL.UEM.TOTL.ZS",
  real_rate: "FR.INR.RINR",
  broad_money_growth: "FM.LBL.BMNY.ZG",
};

const TOOLS = [
  {
    name: "macro_inflation_nfp_pack",
    description:
      "One-shot US Inflation + NFP/Labor release pack via FRED (headline/core CPI, PCE, Sticky CPI, PPI, breakevens, NFP monthly change & 3m avg, U-3/U-6, hourly earnings, claims, JOLTS). Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "macro_dashboard",
    description:
      "Fetch a grouped snapshot of key macro indicators from FRED with calculated changes. Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        group: {
          type: "string",
          enum: [
            "watchlist",
            "inflation",
            "labor_nfp",
            "rates_curve",
            "liquidity",
            "credit_vol",
            "fx_oil_global",
            "growth_activity",
            "all",
          ],
          description: 'Preset category (default "watchlist"; "all" returns 28 core series)',
        },
      },
    },
  },
  {
    name: "macro_fed_net_liquidity",
    description:
      "Compute US Fed Net Liquidity proxy (WALCL - TGA/WTREGEN - ON RRP/RRPONTSYD) normalized to Billions USD with 1w/4w/12w deltas. Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        weeks: {
          type: "number",
          description: "Number of weekly aligned points to return (default 12, max 52)",
        },
      },
    },
  },
  {
    name: "fred_series_data",
    description:
      "Fetch metadata and observations for any FRED/ALFRED series ID (supports units, frequency, and vintage dates). Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        series_id: {
          type: "string",
          description: 'FRED series ID, e.g. "CPIAUCSL", "PAYEMS", "STICKCPIM157SFRBATL", "T10Y2Y"',
        },
        limit: {
          type: "number",
          description: "Number of observations to return (default 24, max 120)",
        },
        start_date: {
          type: "string",
          description: "Optional observation_start YYYY-MM-DD",
        },
        end_date: {
          type: "string",
          description: "Optional observation_end YYYY-MM-DD",
        },
        units: {
          type: "string",
          enum: ["lin", "chg", "ch1", "pch", "pc1", "pca", "cch", "cca", "log"],
          description: 'Optional FRED unit transform (e.g. "pc1" YoY%, "pch" MoM%, "chg" diff)',
        },
        frequency: {
          type: "string",
          enum: ["d", "w", "bw", "m", "q", "sa", "a"],
          description: "Optional frequency aggregation",
        },
        aggregation_method: {
          type: "string",
          enum: ["avg", "sum", "eop"],
          description: "Aggregation method when frequency is set",
        },
        sort_order: {
          type: "string",
          enum: ["desc", "asc"],
          description: 'Sort order (default "desc" = newest first)',
        },
        realtime_start: {
          type: "string",
          description: "Optional ALFRED vintage realtime_start YYYY-MM-DD",
        },
        realtime_end: {
          type: "string",
          description: "Optional ALFRED vintage realtime_end YYYY-MM-DD",
        },
      },
      required: ["series_id"],
    },
  },
  {
    name: "fred_search_series",
    description:
      "Search FRED catalog for macro series IDs by keyword (e.g. 'Bank of Japan', 'mortgage rate', 'Indonesia CPI'). Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search phrase",
        },
        limit: {
          type: "number",
          description: "Max results (default 10, max 25)",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "fred_release_calendar",
    description:
      "Fetch recent or scheduled macro data release dates from FRED releases/dates. Requires FRED_API_KEY.",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "Max release dates to return (default 20, max 50)",
        },
        include_empty: {
          type: "boolean",
          description: "Include upcoming/scheduled dates without data yet (default true)",
        },
        sort_order: {
          type: "string",
          enum: ["desc", "asc"],
          description: 'Default "desc"',
        },
        start_date: {
          type: "string",
          description: "Optional realtime_start YYYY-MM-DD",
        },
        end_date: {
          type: "string",
          description: "Optional realtime_end YYYY-MM-DD",
        },
      },
    },
  },
  {
    name: "treasury_fiscal_data",
    description:
      "Keyless official U.S. Treasury Fiscal Data API: national debt (debt_to_penny), TGA cash balance (tga_cash_balance), average interest rates (avg_interest_rates), or monthly deficit/surplus (mts_summary).",
    inputSchema: {
      type: "object",
      properties: {
        dataset: {
          type: "string",
          enum: ["debt_to_penny", "tga_cash_balance", "avg_interest_rates", "mts_summary"],
          description: 'Dataset to fetch (default "debt_to_penny")',
        },
        limit: {
          type: "number",
          description: "Max rows to return (default 10, max 30)",
        },
        filter_text: {
          type: "string",
          description: "Optional substring filter on account/security/classification description",
        },
      },
    },
  },
  {
    name: "bls_direct_series",
    description:
      "Fetch raw official US BLS series directly (NFP, UNRATE, AHE, CPI, Core CPI, PPI). Uses BLS_API_KEY (v2) if configured, otherwise tries keyless v1 (subject to shared IP daily quota).",
    inputSchema: {
      type: "object",
      properties: {
        preset: {
          type: "string",
          enum: ["nfp", "unrate", "ahe", "cpi_sa", "cpi_nsa", "core_cpi", "ppi"],
          description: "Shortcut preset (ignored if series_ids provided)",
        },
        series_ids: {
          type: "string",
          description: 'Optional comma-separated BLS IDs (max 5), e.g. "CES0000000001,CUSR0000SA0"',
        },
        years: {
          type: "number",
          description: "How many calendar years back to pull (default 2, max 5)",
        },
        limit: {
          type: "number",
          description: "Latest monthly observations per series (default 12, max 36)",
        },
      },
    },
  },
  {
    name: "worldbank_indicator",
    description:
      "Keyless World Bank API for annual macro comparison (great for Indonesia IDN vs USA/JPN/EMU/CHN): cpi_yoy, gdp_growth, debt_to_gdp, unemployment, real_rate, broad_money_growth, or raw indicator code.",
    inputSchema: {
      type: "object",
      properties: {
        indicator: {
          type: "string",
          description:
            'Preset ("cpi_yoy", "gdp_growth", "debt_to_gdp", "unemployment", "real_rate", "broad_money_growth") or raw WB indicator code like "FP.CPI.TOTL.ZG"',
        },
        countries: {
          type: "string",
          description: 'Semicolon-separated ISO3 codes (default "IDN;USA;JPN;EMU;CHN")',
        },
        limit: {
          type: "number",
          description: "Most recent non-null values per country (default 5, max 15)",
        },
      },
    },
  },
  {
    name: "macro_presets_list",
    description:
      "List all built-in FRED, BLS, and World Bank preset IDs (no external requests, zero API credits).",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

function clampInt(value, fallback, max, min = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function round(num, decimals = 2) {
  if (!Number.isFinite(num)) return null;
  const f = 10 ** decimals;
  return Math.round(num * f) / f;
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

async function fetchJson(url, options = {}) {
  const { method = "GET", headers = {}, body = undefined, timeoutMs = 18000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      body,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
        ...headers,
      },
    });
    if (!res.ok) {
      const text = (await res.text().catch(() => "")).slice(0, 220);
      throw new Error(`HTTP ${res.status} dari ${url.split("?")[0]}${text ? ` (${text})` : ""}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function getFredKey(env) {
  const key = String(env?.FRED_API_KEY || "").trim();
  if (!key) {
    throw new Error(
      "Secret FRED_API_KEY belum diset di Cloudflare Worker. Daftar gratis di fred.stlouisfed.org/docs/api/api_key.html lalu simpan sebagai Secret."
    );
  }
  return key;
}

function parseObservations(rawObs) {
  if (!Array.isArray(rawObs)) return [];
  const out = [];
  for (const r of rawObs) {
    const v = Number(r?.value);
    if (!r?.date || r?.value === "." || r?.value === "" || !Number.isFinite(v)) continue;
    out.push({ date: r.date, val: v });
  }
  return out;
}

function parseYearMonth(dateStr) {
  const parts = String(dateStr || "").split("-");
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return null;
  return { y, m };
}

function findMonthObs(obsDesc, targetY, targetM) {
  const prefix = `${targetY}-${String(targetM).padStart(2, "0")}`;
  return obsDesc.find((o) => o.date.startsWith(prefix)) || null;
}

function computePresetSummary(seriesId, obsDesc) {
  const meta = PRESET_SERIES[seriesId] || { category: "custom", label: seriesId, freq: "d", calc: "level_diff" };
  if (obsDesc.length === 0) {
    return { id: seriesId, label: meta.label, category: meta.category, latest: null, note: "No valid observations" };
  }
  const latest = obsDesc[0];
  const prev = obsDesc[1] || null;
  const base = {
    id: seriesId,
    label: meta.label,
    category: meta.category,
    date: latest.date,
    value: round(latest.val, 4),
    prev_date: prev?.date ?? null,
    prev_value: prev ? round(prev.val, 4) : null,
  };

  if (meta.calc === "nfp_chg") {
    const ym = parseYearMonth(latest.date);
    let momDiff = null;
    let avg3m = null;
    let yoyDiff = null;
    if (ym) {
      const prevM = ym.m === 1 ? { y: ym.y - 1, m: 12 } : { y: ym.y, m: ym.m - 1 };
      const prevObs = findMonthObs(obsDesc, prevM.y, prevM.m);
      if (prevObs) momDiff = round(latest.val - prevObs.val, 1);

      const diffs = [];
      for (let i = 0; i < 3; i++) {
        const cur = obsDesc[i];
        const p = obsDesc[i + 1];
        if (!cur || !p) break;
        const cYM = parseYearMonth(cur.date);
        const pYM = parseYearMonth(p.date);
        if (cYM && pYM && cYM.y * 12 + cYM.m - (pYM.y * 12 + pYM.m) === 1) {
          diffs.push(cur.val - p.val);
        }
      }
      if (diffs.length > 0) avg3m = round(diffs.reduce((a, b) => a + b, 0) / diffs.length, 1);

      const yoyObs = findMonthObs(obsDesc, ym.y - 1, ym.m);
      if (yoyObs) yoyDiff = round(latest.val - yoyObs.val, 1);
    }
    return {
      ...base,
      mom_change_k: momDiff,
      avg_3m_change_k: avg3m,
      yoy_change_k: yoyDiff,
    };
  }

  if (meta.calc === "index_pct") {
    const ym = parseYearMonth(latest.date);
    let momPct = null;
    let yoyPct = null;
    let momDate = null;
    let yoyDate = null;
    if (ym) {
      const prevM = ym.m === 1 ? { y: ym.y - 1, m: 12 } : { y: ym.y, m: ym.m - 1 };
      const pObs = findMonthObs(obsDesc, prevM.y, prevM.m);
      if (pObs && pObs.val !== 0) {
        momPct = round(((latest.val - pObs.val) / pObs.val) * 100, 2);
        momDate = pObs.date;
      }
      const yObs = findMonthObs(obsDesc, ym.y - 1, ym.m);
      if (yObs && yObs.val !== 0) {
        yoyPct = round(((latest.val - yObs.val) / yObs.val) * 100, 2);
        yoyDate = yObs.date;
      }
    }
    return {
      ...base,
      mom_pct: momPct,
      yoy_pct: yoyPct,
      mom_ref_date: momDate,
      yoy_ref_date: yoyDate,
    };
  }

  if (meta.calc === "rate_bp") {
    const diff = prev ? round(latest.val - prev.val, 4) : null;
    return {
      ...base,
      change: diff,
      change_bps: diff !== null ? round(diff * 100, 1) : null,
    };
  }

  if (meta.calc === "pct_series") {
    return {
      ...base,
      change_pp: prev ? round(latest.val - prev.val, 3) : null,
    };
  }

  return {
    ...base,
    change: prev ? round(latest.val - prev.val, 3) : null,
    change_pct: prev && prev.val !== 0 ? round(((latest.val - prev.val) / prev.val) * 100, 2) : null,
  };
}

async function fetchFredPreset(seriesId, apiKey) {
  const meta = PRESET_SERIES[seriesId];
  const obsLimit = meta?.calc === "index_pct" || meta?.calc === "nfp_chg" ? 20 : 10;
  const params = new URLSearchParams({
    series_id: seriesId,
    api_key: apiKey,
    file_type: "json",
    sort_order: "desc",
    limit: String(obsLimit),
  });
  const data = await fetchJson(`${FRED_BASE}/series/observations?${params.toString()}`);
  const obs = parseObservations(data?.observations);
  return computePresetSummary(seriesId, obs);
}

async function fetchFredMetaAndObs(seriesId, apiKey, obsLimit, sortOrder = "desc") {
  const metaParams = new URLSearchParams({
    series_id: seriesId,
    api_key: apiKey,
    file_type: "json",
  });
  const obsParams = new URLSearchParams({
    series_id: seriesId,
    api_key: apiKey,
    file_type: "json",
    sort_order: sortOrder,
    limit: String(obsLimit),
  });
  const [metaRaw, obsRaw] = await Promise.all([
    fetchJson(`${FRED_BASE}/series?${metaParams.toString()}`),
    fetchJson(`${FRED_BASE}/series/observations?${obsParams.toString()}`),
  ]);
  const info = Array.isArray(metaRaw?.seriess) ? metaRaw.seriess[0] || {} : {};
  return {
    info,
    observations: parseObservations(obsRaw?.observations),
  };
}

function unitToBillionsFactor(unitStr) {
  const u = String(unitStr || "").toLowerCase();
  if (u.includes("trillion")) return 1000;
  if (u.includes("billion")) return 1;
  if (u.includes("million")) return 0.001;
  if (u.includes("thousand")) return 0.000001;
  return null;
}

function findOnOrBefore(obsDesc, targetDate) {
  for (const o of obsDesc) {
    if (o.date <= targetDate) return o;
  }
  return null;
}

function trimRowKeys(row, allowedKeys) {
  const out = {};
  for (const k of allowedKeys) {
    if (row[k] !== undefined && row[k] !== null && row[k] !== "") out[k] = row[k];
  }
  return out;
}

async function callTool(name, args = {}, env = {}) {
  switch (name) {
    case "macro_presets_list": {
      const grouped = {};
      for (const [id, info] of Object.entries(PRESET_SERIES)) {
        if (!grouped[info.category]) grouped[info.category] = [];
        grouped[info.category].push({ id, label: info.label, freq: info.freq });
      }
      return {
        fred_presets_count: Object.keys(PRESET_SERIES).length,
        fred_groups: grouped,
        dashboard_watchlist: DASHBOARD_GROUPS.watchlist,
        bls_presets: BLS_PRESETS,
        worldbank_presets: WB_PRESETS,
      };
    }

    case "macro_inflation_nfp_pack": {
      const apiKey = getFredKey(env);
      const settled = await Promise.allSettled(
        INFLATION_NFP_IDS.map((id) => fetchFredPreset(id, apiKey))
      );
      const labor = [];
      const inflation = [];
      const errors = [];
      settled.forEach((res, idx) => {
        const id = INFLATION_NFP_IDS[idx];
        if (res.status === "fulfilled") {
          if (res.value.category === "labor_nfp") labor.push(res.value);
          else inflation.push(res.value);
        } else {
          errors.push({ id, error: res.reason?.message || String(res.reason) });
        }
      });
      return {
        source: "FRED (official BLS/BEA/Atlanta Fed series)",
        note: "MoM% & YoY% dihitung dari index level mentah; NFP mom_change_k dalam ribuan pekerja.",
        labor_nfp: labor,
        inflation,
        ...(errors.length > 0 ? { errors } : {}),
      };
    }

    case "macro_dashboard": {
      const apiKey = getFredKey(env);
      const group = DASHBOARD_GROUPS[args.group] ? args.group : "watchlist";
      const ids = DASHBOARD_GROUPS[group];
      const settled = await Promise.allSettled(ids.map((id) => fetchFredPreset(id, apiKey)));
      const items = [];
      const errors = [];
      settled.forEach((res, idx) => {
        if (res.status === "fulfilled") items.push(res.value);
        else errors.push({ id: ids[idx], error: res.reason?.message || String(res.reason) });
      });
      return {
        group,
        count: items.length,
        indicators: items,
        ...(errors.length > 0 ? { errors } : {}),
      };
    }

    case "macro_fed_net_liquidity": {
      const apiKey = getFredKey(env);
      const weeks = clampInt(args.weeks, 12, 52);
      const rrpLimit = Math.min(weeks * 7 + 21, 450);

      const [walcl, tga, rrp] = await Promise.all([
        fetchFredMetaAndObs("WALCL", apiKey, weeks + 4),
        fetchFredMetaAndObs("WTREGEN", apiKey, weeks + 6),
        fetchFredMetaAndObs("RRPONTSYD", apiKey, rrpLimit),
      ]);

      const fWalcl = unitToBillionsFactor(walcl.info.units);
      const fTga = unitToBillionsFactor(tga.info.units);
      const fRrp = unitToBillionsFactor(rrp.info.units);
      if (fWalcl === null || fTga === null || fRrp === null) {
        throw new Error(
          `Satuan FRED tidak dikenali untuk normalisasi (WALCL='${walcl.info.units}', WTREGEN='${tga.info.units}', RRPONTSYD='${rrp.info.units}').`
        );
      }

      const aligned = [];
      for (const w of walcl.observations.slice(0, weeks)) {
        const t = findOnOrBefore(tga.observations, w.date);
        const r = findOnOrBefore(rrp.observations, w.date);
        if (!t || !r) continue;
        const walclB = w.val * fWalcl;
        const tgaB = t.val * fTga;
        const rrpB = r.val * fRrp;
        const netB = walclB - tgaB - rrpB;
        aligned.push({
          date: w.date,
          walcl_b: round(walclB, 2),
          tga_b: round(tgaB, 2),
          rrp_b: round(rrpB, 2),
          net_liquidity_b: round(netB, 2),
          net_liquidity_t: round(netB / 1000, 3),
          component_dates: { walcl: w.date, tga: t.date, rrp: r.date },
        });
      }

      const latest = aligned[0] || null;
      const d1w = latest && aligned[1] ? round(latest.net_liquidity_b - aligned[1].net_liquidity_b, 2) : null;
      const d4w = latest && aligned[4] ? round(latest.net_liquidity_b - aligned[4].net_liquidity_b, 2) : null;
      const d12w = latest && aligned[12] ? round(latest.net_liquidity_b - aligned[12].net_liquidity_b, 2) : null;

      return {
        formula: "WALCL - WTREGEN (TGA) - RRPONTSYD (ON RRP)",
        raw_units: {
          WALCL: walcl.info.units,
          WTREGEN: tga.info.units,
          RRPONTSYD: rrp.info.units,
        },
        latest,
        deltas_billions_usd: {
          vs_1w_ago: d1w,
          vs_4w_ago: d4w,
          vs_12w_ago: d12w,
        },
        history: aligned,
      };
    }

    case "fred_series_data": {
      const apiKey = getFredKey(env);
      const seriesId = String(args.series_id || "").trim().toUpperCase();
      if (!seriesId) throw new Error("Parameter 'series_id' wajib diisi.");
      const limit = clampInt(args.limit, 24, 120);
      const sortOrder = args.sort_order === "asc" ? "asc" : "desc";

      const metaParams = new URLSearchParams({
        series_id: seriesId,
        api_key: apiKey,
        file_type: "json",
      });
      const obsParams = new URLSearchParams({
        series_id: seriesId,
        api_key: apiKey,
        file_type: "json",
        sort_order: sortOrder,
        limit: String(limit),
      });
      if (args.start_date) obsParams.set("observation_start", String(args.start_date).trim());
      if (args.end_date) obsParams.set("observation_end", String(args.end_date).trim());
      if (args.units) obsParams.set("units", String(args.units).trim());
      if (args.frequency) obsParams.set("frequency", String(args.frequency).trim());
      if (args.aggregation_method) obsParams.set("aggregation_method", String(args.aggregation_method).trim());
      if (args.realtime_start) {
        obsParams.set("realtime_start", String(args.realtime_start).trim());
        metaParams.set("realtime_start", String(args.realtime_start).trim());
      }
      if (args.realtime_end) {
        obsParams.set("realtime_end", String(args.realtime_end).trim());
        metaParams.set("realtime_end", String(args.realtime_end).trim());
      }

      const [metaRaw, obsRaw] = await Promise.all([
        fetchJson(`${FRED_BASE}/series?${metaParams.toString()}`),
        fetchJson(`${FRED_BASE}/series/observations?${obsParams.toString()}`),
      ]);
      const info = Array.isArray(metaRaw?.seriess) ? metaRaw.seriess[0] || {} : {};
      const validObs = parseObservations(obsRaw?.observations).slice(0, limit);
      const skipped = (Array.isArray(obsRaw?.observations) ? obsRaw.observations.length : 0) - validObs.length;

      return {
        id: info.id || seriesId,
        title: info.title || null,
        units: info.units || null,
        frequency: info.frequency || null,
        seasonal_adjustment: info.seasonal_adjustment || null,
        last_updated: info.last_updated || null,
        observation_start: info.observation_start || null,
        observation_end: info.observation_end || null,
        count: validObs.length,
        skipped_missing_dots: skipped > 0 ? skipped : 0,
        observations: validObs,
      };
    }

    case "fred_search_series": {
      const apiKey = getFredKey(env);
      const q = String(args.query || "").trim();
      if (!q) throw new Error("Parameter 'query' wajib diisi.");
      const limit = clampInt(args.limit, 10, 25);
      const params = new URLSearchParams({
        search_text: q,
        api_key: apiKey,
        file_type: "json",
        limit: String(limit),
        order_by: "popularity",
        sort_order: "desc",
      });
      const raw = await fetchJson(`${FRED_BASE}/series/search?${params.toString()}`);
      const list = (Array.isArray(raw?.seriess) ? raw.seriess : []).slice(0, limit);
      return {
        query: q,
        count: list.length,
        series: list.map((s) => ({
          id: s.id,
          title: s.title,
          frequency: s.frequency_short || s.frequency,
          units: s.units_short || s.units,
          seasonal_adjustment: s.seasonal_adjustment_short || s.seasonal_adjustment,
          popularity: s.popularity,
          observation_start: s.observation_start,
          observation_end: s.observation_end,
          last_updated: s.last_updated,
        })),
      };
    }

    case "fred_release_calendar": {
      const apiKey = getFredKey(env);
      const limit = clampInt(args.limit, 20, 50);
      const includeEmpty = args.include_empty === false ? "false" : "true";
      const sortOrder = args.sort_order === "asc" ? "asc" : "desc";
      const params = new URLSearchParams({
        api_key: apiKey,
        file_type: "json",
        limit: String(limit),
        sort_order: sortOrder,
        include_release_dates_with_no_data: includeEmpty,
      });
      if (args.start_date) params.set("realtime_start", String(args.start_date).trim());
      if (args.end_date) params.set("realtime_end", String(args.end_date).trim());
      const raw = await fetchJson(`${FRED_BASE}/releases/dates?${params.toString()}`);
      const dates = (Array.isArray(raw?.release_dates) ? raw.release_dates : []).slice(0, limit);
      return {
        count: dates.length,
        release_dates: dates.map((d) => ({
          release_id: d.release_id,
          release_name: d.release_name,
          date: d.date,
        })),
      };
    }

    case "treasury_fiscal_data": {
      const dataset = String(args.dataset || "debt_to_penny").trim();
      const limit = clampInt(args.limit, 10, 30);
      const filterText = args.filter_text ? String(args.filter_text).trim().toLowerCase() : null;

      let path = "";
      let fetchSize = limit;
      if (dataset === "debt_to_penny") {
        path = "/v2/accounting/od/debt_to_penny";
      } else if (dataset === "tga_cash_balance") {
        path = "/v1/accounting/dts/operating_cash_balance";
        fetchSize = Math.min(limit * 6, 80);
      } else if (dataset === "avg_interest_rates") {
        path = "/v2/accounting/od/avg_interest_rates";
        fetchSize = 50;
      } else if (dataset === "mts_summary") {
        path = "/v1/accounting/mts/mts_table_1";
        fetchSize = Math.min(limit * 3, 60);
      } else {
        throw new Error(`Dataset '${dataset}' tidak dikenal.`);
      }

      const raw = await fetchJson(
        `${TREASURY_BASE}${path}?sort=-record_date&page[size]=${fetchSize}`
      );
      let rows = Array.isArray(raw?.data) ? raw.data : [];

      if (dataset === "debt_to_penny") {
        rows = rows.slice(0, limit).map((r) => ({
          record_date: r.record_date,
          total_public_debt_usd: r.tot_pub_debt_out_amt,
          debt_held_by_public_usd: r.debt_held_public_amt,
          intragov_holdings_usd: r.intragov_hold_amt,
        }));
      } else if (dataset === "tga_cash_balance") {
        const tgaRows = rows.filter((r) => {
          const t = String(r.account_type || "").toLowerCase();
          if (filterText) return t.includes(filterText);
          return t.includes("treasury general account") || t.includes("tga");
        });
        const chosen = tgaRows.length > 0 ? tgaRows : rows;
        rows = chosen.slice(0, limit).map((r) => ({
          record_date: r.record_date,
          account_type: r.account_type,
          close_today_bal_millions: r.close_today_bal,
          open_today_bal_millions: r.open_today_bal,
          open_month_bal_millions: r.open_month_bal,
          open_fiscal_year_bal_millions: r.open_fiscal_year_bal,
        }));
      } else if (dataset === "avg_interest_rates") {
        const latestDate = rows[0]?.record_date || null;
        let latestRows = latestDate ? rows.filter((r) => r.record_date === latestDate) : rows;
        if (filterText) {
          latestRows = latestRows.filter((r) =>
            String(r.security_desc || "").toLowerCase().includes(filterText)
          );
        }
        rows = latestRows.slice(0, limit).map((r) => ({
          record_date: r.record_date,
          security_type_desc: r.security_type_desc,
          security_desc: r.security_desc,
          avg_interest_rate_pct: r.avg_interest_rate_amt,
        }));
      } else if (dataset === "mts_summary") {
        if (filterText) {
          rows = rows.filter((r) =>
            String(r.classification_desc || "").toLowerCase().includes(filterText)
          );
        }
        rows = rows.slice(0, limit).map((r) =>
          trimRowKeys(r, [
            "record_date",
            "classification_desc",
            "current_month_gross_rcpt_amt",
            "current_month_gross_outly_amt",
            "current_month_dfct_sur_amt",
            "current_fytd_gross_rcpt_amt",
            "current_fytd_gross_outly_amt",
            "current_fytd_dfct_sur_amt",
          ])
        );
      }

      return {
        source: "U.S. Treasury Fiscal Data API (keyless)",
        dataset,
        count: rows.length,
        rows,
      };
    }

    case "bls_direct_series": {
      const blsKey = String(env?.BLS_API_KEY || "").trim();
      const yearsBack = clampInt(args.years, 2, 5);
      const limit = clampInt(args.limit, 12, 36);
      const endYear = new Date().getUTCFullYear();
      const startYear = endYear - yearsBack;

      let ids = [];
      if (args.series_ids) {
        ids = String(args.series_ids)
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
          .slice(0, 5);
      } else {
        const preset = args.preset && BLS_PRESETS[args.preset] ? args.preset : "nfp";
        ids = [BLS_PRESETS[preset]];
      }
      if (ids.length === 0) throw new Error("Isi 'preset' atau 'series_ids' BLS.");

      const payload = {
        seriesid: ids,
        startyear: String(startYear),
        endyear: String(endYear),
        ...(blsKey ? { registrationkey: blsKey } : {}),
      };
      const url = blsKey ? BLS_V2_BASE : BLS_V1_BASE;
      const raw = await fetchJson(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (raw?.status !== "REQUEST_SUCCEEDED") {
        const msg = Array.isArray(raw?.message) ? raw.message.join(" | ") : String(raw?.status || "Unknown");
        throw new Error(
          `BLS API (${blsKey ? "v2" : "v1 keyless"}) gagal: ${msg}. Kalau kena limit IP harian v1, tambah secret BLS_API_KEY gratis atau pakai macro_inflation_nfp_pack (via FRED).`
        );
      }

      const seriesList = (raw?.Results?.series || []).map((s) => {
        const monthly = (Array.isArray(s.data) ? s.data : [])
          .filter((d) => /^M(0[1-9]|1[0-2])$/.test(String(d.period || "")))
          .map((d) => ({
            year: Number(d.year),
            month: Number(String(d.period).slice(1)),
            date: `${d.year}-${String(d.period).slice(1)}`,
            val: Number(d.value),
          }))
          .filter((d) => Number.isFinite(d.val))
          .sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));

        const enriched = monthly.slice(0, limit).map((item) => {
          const prevM = item.month === 1 ? { y: item.year - 1, m: 12 } : { y: item.year, m: item.month - 1 };
          const pObs = monthly.find((x) => x.year === prevM.y && x.month === prevM.m);
          const yObs = monthly.find((x) => x.year === item.year - 1 && x.month === item.month);
          return {
            date: item.date,
            value: item.val,
            mom_diff: pObs ? round(item.val - pObs.val, 3) : null,
            mom_pct: pObs && pObs.val !== 0 ? round(((item.val - pObs.val) / pObs.val) * 100, 2) : null,
            yoy_diff: yObs ? round(item.val - yObs.val, 3) : null,
            yoy_pct: yObs && yObs.val !== 0 ? round(((item.val - yObs.val) / yObs.val) * 100, 2) : null,
          };
        });
        return { series_id: s.seriesID, count: enriched.length, observations: enriched };
      });

      return {
        api_version: blsKey ? "v2 (with BLS_API_KEY)" : "v1 (keyless, shared IP limit)",
        series: seriesList,
      };
    }

    case "worldbank_indicator": {
      const rawInd = String(args.indicator || "cpi_yoy").trim();
      const indicator = WB_PRESETS[rawInd.toLowerCase()] || rawInd;
      const countries = String(args.countries || "IDN;USA;JPN;EMU;CHN")
        .split(/[;,]/)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 10)
        .join(";");
      const limit = clampInt(args.limit, 5, 15);

      const url = `${WORLDBANK_BASE}/country/${encodeURIComponent(
        countries
      )}/indicator/${encodeURIComponent(indicator)}?format=json&per_page=200`;
      const data = await fetchJson(url);
      if (!Array.isArray(data) || !Array.isArray(data[1])) {
        const errMsg = data?.[0]?.message?.[0]?.value || "Respons World Bank kosong / kode indikator tidak valid.";
        throw new Error(errMsg);
      }

      const byCountry = {};
      let indicatorName = null;
      for (const row of data[1]) {
        if (row?.value === null || row?.value === undefined) continue;
        if (!indicatorName && row?.indicator?.value) indicatorName = row.indicator.value;
        const code = row?.countryiso3code || row?.country?.id || "UNK";
        if (!byCountry[code]) {
          byCountry[code] = { country: row?.country?.value || code, values: [] };
        }
        byCountry[code].values.push({ year: row.date, value: round(Number(row.value), 3) });
      }
      for (const c of Object.values(byCountry)) {
        c.values = c.values
          .sort((a, b) => Number(b.year) - Number(a.year))
          .slice(0, limit);
      }

      return {
        source: "World Bank Open Data API (keyless, annual)",
        indicator_code: indicator,
        indicator_name: indicatorName,
        countries: byCountry,
      };
    }

    default:
      throw new Error(`Tool '${name}' tidak dikenal`);
  }
}

async function handleMessage(msg, env) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return {
      jsonrpc: "2.0",
      id: msg && "id" in msg ? msg.id : null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }
  if (!("id" in msg)) return null;

  switch (msg.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: msg.params?.protocolVersion || "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: { name: "macro-mcp", version: "1.0.0" },
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id: msg.id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    case "tools/call": {
      try {
        const result = await callTool(msg.params?.name, msg.params?.arguments, env);
        return {
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: JSON.stringify(result) }] },
        };
      } catch (err) {
        return {
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true },
        };
      }
    }
    default:
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: { code: -32601, message: `Method not found: ${msg.method}` },
      };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (path === "/" && request.method === "GET") {
      return jsonResponse({
        status: "ok",
        server: "macro-mcp",
        version: "1.0.0",
        mcp_endpoint: "/mcp",
        config_status: {
          fred_key_configured: Boolean(env?.FRED_API_KEY),
          bls_key_configured: Boolean(env?.BLS_API_KEY),
          keyless_tools_ready: ["treasury_fiscal_data", "worldbank_indicator", "macro_presets_list"],
        },
        tools_count: TOOLS.length,
        tools: TOOLS.map((t) => t.name),
      });
    }

    if (path === "/mcp") {
      if (request.method === "GET") {
        return jsonResponse({ error: "Use POST for MCP Streamable HTTP" }, 405, {
          Allow: "POST, DELETE, OPTIONS",
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      if (request.method === "POST") {
        let payload;
        try {
          payload = await request.json();
        } catch {
          return jsonResponse(
            { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
            400
          );
        }

        if (Array.isArray(payload)) {
          if (payload.length === 0) {
            return jsonResponse(
              { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } },
              400
            );
          }
          const responses = [];
          for (const item of payload) {
            const out = await handleMessage(item, env);
            if (out !== null) responses.push(out);
          }
          if (responses.length === 0) return new Response(null, { status: 202, headers: CORS_HEADERS });
          return jsonResponse(responses);
        }

        const out = await handleMessage(payload, env);
        if (out === null) return new Response(null, { status: 202, headers: CORS_HEADERS });
        return jsonResponse(out);
      }
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
