function toNumber(value) {
  const normalized = String(value ?? '').trim().replace(/,/g, '');
  if (!normalized) return null;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

function formatPrice(n) {
  if (!Number.isFinite(n)) return '';
  return n.toLocaleString('en-US', {
    useGrouping: false,
    maximumFractionDigits: 20,
  });
}

function formatFixedDecimals(n, decimals) {
  if (!Number.isFinite(n)) return '';
  const d = Math.max(0, Math.min(20, Math.floor(decimals)));
  return n.toLocaleString('en-US', {
    useGrouping: false,
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

function formatTrimmedFixedDecimals(n, decimals) {
  const fixed = formatFixedDecimals(n, decimals);
  return fixed.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

function formatFixed2FromValue(value) {
  const n = toNumber(value);
  if (n == null) return String(value ?? '').trim();
  return formatFixedDecimals(n, 2);
}

const QUANTITY_DECIMALS_MAX = 8;

/** 后台价格：按输入/存储精度展示，去掉尾随 0 */
function formatAdminPriceFromValue(value, decimalPlaces) {
  const n = toNumber(value);
  if (n == null) return String(value ?? '').trim();
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(n, decimals);
}

/** 按单值量级决定数量小数位：≥10 取整，1~10 一位小数，更小按量级加位 */
function getQuantityDecimalsFromValue(n) {
  const v = Math.abs(Number(n));
  if (!Number.isFinite(v) || v <= 0) return 1;
  if (v >= 10) return 0;
  if (v >= 1) return 1;
  if (v >= 0.1) return 2;
  if (v >= 0.01) return 3;
  if (v >= 0.001) return 4;
  if (v >= 0.0001) return 5;
  if (v >= 0.00001) return 6;
  if (v >= 0.000001) return 7;
  return QUANTITY_DECIMALS_MAX;
}

/** 同一组档位共用取整精度，以最小正数量为准 */
function getQuantityDecimalsFromDataset(values) {
  const nums = (Array.isArray(values) ? values : [values])
    .map((value) => (typeof value === 'number' && Number.isFinite(value) ? value : toNumber(value)))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (!nums.length) return 1;
  return getQuantityDecimalsFromValue(Math.min(...nums));
}

function formatQuantity(n, decimals) {
  const value = Number(n);
  if (!Number.isFinite(value)) return '';
  const d = decimals == null ? getQuantityDecimalsFromValue(value) : decimals;
  return formatTrimmedFixedDecimals(value, d);
}

function formatQuantityFromValue(value, decimals) {
  const text = String(value ?? '').trim();
  if (!text) return text;
  const n = toNumber(value);
  if (n == null) return text;
  return formatQuantity(n, decimals);
}

function applyDatasetQuantityFormat(items, rawQtys) {
  const decimals = getQuantityDecimalsFromDataset(rawQtys);
  return (Array.isArray(items) ? items : []).map((item, index) => {
    const qty = rawQtys[index];
    if (qty == null || !(Number(qty) > 0)) return item;
    return { ...item, quantity: formatQuantity(qty, decimals) };
  });
}

/** 从输入字符串读取小数位数（以价格输入为准） */
function getDecimalPlacesFromInput(value) {
  const normalized = String(value ?? '').trim().replace(/,/g, '');
  if (!normalized) return 0;
  const dot = normalized.indexOf('.');
  if (dot === -1) return 0;
  const frac = normalized.slice(dot + 1);
  if (!/^\d*$/.test(frac)) return 0;
  return frac.length;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatHHMM(h, m) {
  return `${pad2(h)}:${pad2(m)}`;
}

function minutesFromValue(val) {
  if (!val || !/^\d{1,2}:\d{2}$/.test(val)) return null;
  const [h, m] = val.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatDateKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatStartSlotValue(d) {
  return `${formatDateKey(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function formatFullDateTimeLabel(d) {
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function parseStartSlotValue(value) {
  const m = String(value ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, day, h, mi] = m.map(Number);
  const d = new Date(y, mo - 1, day, h, mi, 0, 0);
  if (
    d.getFullYear() !== y
    || d.getMonth() !== mo - 1
    || d.getDate() !== day
    || d.getHours() !== h
    || d.getMinutes() !== mi
  ) return null;
  return d;
}

function parseDateValue(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isSameDate(a, b) {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate();
}

function formatSlotDatePart(at, now = new Date()) {
  const sameYear = at.getFullYear() === now.getFullYear();
  return sameYear
    ? `${at.getMonth() + 1}月${at.getDate()}日`
    : `${at.getFullYear()}年${at.getMonth() + 1}月${at.getDate()}日`;
}

function formatSlotLabel(at, now = new Date()) {
  const time = formatHHMM(at.getHours(), at.getMinutes());
  return `${formatSlotDatePart(at, now)} ${time}`;
}

function formatSlotLabelForMode(at, now, mode) {
  if (normalizeTimeframeMode(mode) === '1d') {
    return formatSlotDatePart(at, now);
  }
  return formatSlotLabel(at, now);
}

function floorDateToStep(d, stepMinutes) {
  const mins = d.getHours() * 60 + d.getMinutes();
  const slotMins = Math.floor(mins / stepMinutes) * stepMinutes;
  const slot = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  slot.setMinutes(slotMins);
  return slot;
}

function addPeriodToStart(startValue, periodMinutes) {
  const startAt = getStartDateTime(startValue);
  if (!startAt) return null;
  return new Date(startAt.getTime() + periodMinutes * 60 * 1000);
}

/** 按当前时间取当前已完成的时间起点（1 小时 / 4 小时格） */
function getCurrentTimeSlot(stepMinutes) {
  return formatStartSlotValue(floorDateToStep(new Date(), stepMinutes));
}

/** 开始时间可选范围：当前时间往前 8 小时；不含未来时间段 */
const START_TIME_LOOKBACK_HOURS = 8;
const BUILTIN_DEFAULT_TIMEFRAME = '15m';
const DEFAULT_TIMEFRAME_OPTIONS = ['15m'];
const DEFAULT_TIMEFRAME_STORAGE_KEY = 'ok_default_timeframe';
let DEFAULT_TIMEFRAME = BUILTIN_DEFAULT_TIMEFRAME;
const DEFAULT_ASSIST_TIMEFRAME = '15m';
const FRONT_TREND_TIMEFRAMES = ['15m'];
const FRONT_PAGES = ['front'];
const FRONT_MODE_TREND = 'trend';
const FRONT_MODE_ASSIST = 'assist';
let frontMode = FRONT_MODE_TREND;

const TIMEFRAME_MINUTES = {
  '15m': 15,
  '1h': 60,
  '4h': 240,
  '8h': 480,
  '1d': 1440,
};

const TIMEFRAME_LABELS = {
  '15m': '15分钟',
  '1h': '1小时',
  '4h': '4小时',
  '8h': '8小时',
  '1d': '1天',
};

function normalizeTimeframeMode(mode) {
  const value = String(mode ?? '').trim();
  return TIMEFRAME_MINUTES[value] ? value : DEFAULT_TIMEFRAME;
}

function normalizeFrontTrendTimeframe(mode, { allowHistorical = false } = {}) {
  const value = String(mode ?? '').trim();
  if (allowHistorical && TIMEFRAME_MINUTES[value]) return value;
  return FRONT_TREND_TIMEFRAMES.includes(value) ? value : BUILTIN_DEFAULT_TIMEFRAME;
}

function normalizeDefaultTimeframe(_mode) {
  return BUILTIN_DEFAULT_TIMEFRAME;
}

/** 前台固定 15 分钟，不再读取配置里的时间维度默认 */
function getConfiguredDefaultTimeframe() {
  return BUILTIN_DEFAULT_TIMEFRAME;
}

function persistDefaultTimeframeFallback(value) {
  try {
    localStorage.setItem(DEFAULT_TIMEFRAME_STORAGE_KEY, normalizeDefaultTimeframe(value));
  } catch {
    // ignore
  }
}

function applyDefaultTimeframeLocal(mode, { syncFront = true } = {}) {
  const next = normalizeDefaultTimeframe(mode);
  const changed = next !== DEFAULT_TIMEFRAME;
  DEFAULT_TIMEFRAME = next;
  persistDefaultTimeframeFallback(next);
  syncDefaultTimeframeUI();
  syncFrontTimeframeSwitch('trend');
  // 新单固定 15 分钟；编辑旧单时保留原时间维度
  if (!editingStrategyId) {
    trendTimeframeMode = getConfiguredDefaultTimeframe();
    if (syncFront) {
      setFrontTimeframeMode(next, { refresh: isFrontPage(), scope: 'trend' });
    }
  }
  return changed;
}

function loadDefaultTimeframe() {
  try {
    applyDefaultTimeframeLocal(localStorage.getItem(DEFAULT_TIMEFRAME_STORAGE_KEY), { syncFront: false });
  } catch {
    applyDefaultTimeframeLocal(BUILTIN_DEFAULT_TIMEFRAME, { syncFront: false });
  }
  return DEFAULT_TIMEFRAME;
}

function syncDefaultTimeframeUI() {
  document.querySelectorAll('[data-default-timeframe]').forEach((btn) => {
    const active = btn.getAttribute('data-default-timeframe') === getConfiguredDefaultTimeframe();
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

async function setDefaultTimeframe(mode) {
  const next = normalizeDefaultTimeframe(mode);
  const changed = applyDefaultTimeframeLocal(next);
  try {
    await saveAppSettings({ default_timeframe: next });
  } catch {
    // 本地已更新；后端失败时仍可本机使用
  }
  return changed;
}

let trendTimeframeMode = DEFAULT_TIMEFRAME;
let assistTimeframeMode = DEFAULT_ASSIST_TIMEFRAME;
let startTimeUserPicked = false;
let assistStartTimeUserPicked = false;
let mobileTimePickerScope = 'trend';

const PRICE_ADJUSTMENT_RATE = 0;
/** 趋势立项让利档位（多空统一；展示按数量从小到大）：50%（手动） / 20% / 00% / -20% / -50% */
const CONCESSION_RATES = [
  { rate: 0.5, label: '50%（手动）', costShare: 1 / 2 },
  { rate: 0.2, display: true, reuseMinTierCost: true },
  { rate: 0, display: true, reuseMinTierCost: true },
  { rate: -0.2, display: true, reuseMinTierCost: true },
  { rate: -0.5, costShare: 1 / 2 },
];
/** 普通趋势非开发者模式：仅中间三档（自带份额，不依赖 ±50%） */
const CONCESSION_RATES_BASIC = [
  { rate: 0.2, display: true, costShare: 1 / 3 },
  { rate: 0, display: true, costShare: 1 / 3 },
  { rate: -0.2, display: true, costShare: 1 / 3 },
];
/**
 * 追模式做空档位：20% / -20% / -50%
 * 本金按 1/2、1/4、1/8 逐级递减
 */
const CHASE_SHORT_TIER_DEFS = [
  { id: 'p20', rate: 0.2, label: '市价', capitalFactor: 1 / 2 },
  { id: 'm20', rate: -0.2, label: '-20%', capitalFactor: 1 / 4 },
  { id: 'm50', rate: -0.5, label: '-50%', capitalFactor: 1 / 8 },
];
/**
 * 追模式做多档位：20% / -20% / -50%
 * 本金按 1/2、1/4、1/8 逐级递减
 */
const CHASE_LONG_TIER_DEFS = [
  { id: 'p20', rate: 0.2, label: '市价', capitalFactor: 1 / 2 },
  { id: 'm20', rate: -0.2, label: '-20%', capitalFactor: 1 / 4 },
  { id: 'm50', rate: -0.5, label: '-50%', capitalFactor: 1 / 8 },
];
/** 上一版追模式三档 50% / 20% / -20% 均分，仅用于已保存单据的展示 */
const PREVIOUS_CHASE_TIER_DEFS = [
  { id: 'p50', rate: 0.5, label: '50%', capitalFactor: 1 / 3 },
  { id: 'p20', rate: 0.2, label: '市价', capitalFactor: 1 / 3 },
  { id: 'm20', rate: -0.2, label: '-20%', capitalFactor: 1 / 3 },
];
const PREVIOUS_CHASE_TIER_RATES = [-0.2, 0.2, 0.5];
/** 更早的追模式三档 6:3:1。价位与现行相同，展示时按单据时间区分 */
const LEGACY_CHASE_TIER_DEFS = [
  { id: 'p20', rate: 0.2, label: '市价', capitalFactor: 6 / 10 },
  { id: 'm20', rate: -0.2, label: '-20%', capitalFactor: 3 / 10 },
  { id: 'm50', rate: -0.5, label: '-50%', capitalFactor: 1 / 10 },
];
const LEGACY_CHASE_TIER_RATES = [-0.5, -0.2, 0.2];
/** 现行 20% / -20% / -50%、比例 1/2 1/4 1/8 的启用时刻 */
const CHASE_TIER_RATIO_SWITCH_AT = Date.parse('2026-12-28T15:39:00+08:00');
/** 做空：止盈小 1.5R，止盈大 2.5R */
const CHASE_SHORT_TAKE_PROFIT_SMALL_R = 1.5;
const CHASE_SHORT_TAKE_PROFIT_LARGE_R = 2.5;
/** 做多：止盈小 1.5R，止盈大 2.5R（与做空一致） */
const CHASE_LONG_TAKE_PROFIT_SMALL_R = 1.5;
const CHASE_LONG_TAKE_PROFIT_LARGE_R = 2.5;
/** 普通止盈小：盈利 = 3 × 档位本金（即 3R）对应价格 */
const REF_TAKE_PROFIT_R = 3;
/** 止损复制：相对核心点位与止损点位差值再让出 2% 空间，防止恶意止损 */
const STOP_LOSS_COPY_CUSHION_RATE = 0.02;
/** 双倍止损：仅放大后台展示的止损空间，档位价格、数量、止盈仍按原止损计算 */
const DOUBLE_STOP_LOSS_MULTIPLE = 2;
const DOUBLE_STOP_LOSS_STORAGE_KEY = 'ok_double_stop_loss';
let isDoubleStopLoss = false;

function resolveChaseSide(sideOrRow) {
  if (sideOrRow === 'short' || sideOrRow === 'long') return sideOrRow;
  if (typeof getTrendPositionSide === 'function') {
    return getTrendPositionSide(sideOrRow) === 'short' ? 'short' : 'long';
  }
  const side = String(sideOrRow?.positionSide ?? '').trim();
  return side === 'short' ? 'short' : 'long';
}

function getChaseTierDefsBySide(sideOrRow) {
  return resolveChaseSide(sideOrRow) === 'short'
    ? CHASE_SHORT_TIER_DEFS
    : CHASE_LONG_TIER_DEFS;
}

/** 档位资金：优先用定义里的 capitalFactor；否则按顺序 1/2、1/4、1/8、1/16… */
function withChaseCapitalFactors(defs) {
  return (Array.isArray(defs) ? defs : []).map((tier, index) => {
    const explicit = Number(tier?.capitalFactor);
    const capitalFactor = Number.isFinite(explicit) && explicit > 0
      ? explicit
      : 1 / (2 ** (index + 1));
    return { ...tier, capitalFactor };
  });
}

function getChaseTakeProfitSmallR(sideOrRow) {
  return resolveChaseSide(sideOrRow) === 'short'
    ? CHASE_SHORT_TAKE_PROFIT_SMALL_R
    : CHASE_LONG_TAKE_PROFIT_SMALL_R;
}

function getChaseTakeProfitLargeR(sideOrRow) {
  return resolveChaseSide(sideOrRow) === 'short'
    ? CHASE_SHORT_TAKE_PROFIT_LARGE_R
    : CHASE_LONG_TAKE_PROFIT_LARGE_R;
}

/** @deprecated 兼容旧调用：默认取做空止盈大；新代码请用 getChaseTakeProfitLargeR(side) */
function getChaseTakeProfitR(sideOrRow = 'short') {
  return getChaseTakeProfitLargeR(sideOrRow);
}

function getChaseTierCapitalFactorByRate(rate, sideOrRow = null, legacy = false) {
  const defs = legacy === 'previous'
    ? PREVIOUS_CHASE_TIER_DEFS
    : (legacy
      ? LEGACY_CHASE_TIER_DEFS
      : withChaseCapitalFactors(getChaseTierDefsBySide(sideOrRow)));
  const matched = defs.find((tier) => Math.abs(Number(tier.rate) - Number(rate)) < 1e-9);
  const factor = Number(matched?.capitalFactor);
  return Number.isFinite(factor) && factor > 0 ? factor : 1;
}

function isLegacyChaseConcessionSet(concessions) {
  return ratesMatch(getSortedDisplayRates(concessions), LEGACY_CHASE_TIER_RATES);
}

function isPreviousChaseConcessionSet(concessions) {
  return ratesMatch(getSortedDisplayRates(concessions), PREVIOUS_CHASE_TIER_RATES);
}

/** 现行三档与旧 6:3:1 价位相同，按开单时间区分比例 */
function isLegacyChaseRatioRow(row) {
  const raw = row?.dbCreatedAt ?? row?.created_at ?? row?.createdAt;
  const ts = Date.parse(raw);
  return Number.isFinite(ts) && ts < CHASE_TIER_RATIO_SWITCH_AT;
}

function getChaseDisplayTierDefs(sideOrRow = null) {
  if (sideOrRow && typeof sideOrRow === 'object') {
    const saved = buildAdminConcessionsForRow(sideOrRow);
    if (
      isLegacyChaseConcessionSet(saved)
      && isLegacyChaseRatioRow(sideOrRow)
      && !isPreviousChaseConcessionSet(saved)
    ) {
      return LEGACY_CHASE_TIER_DEFS;
    }
  }
  return getChaseTierDefsBySide(sideOrRow);
}

/** 档位在做多/做空定义中的序号；用于保持 1/2 → 1/4 → 1/8 → 1/16 顺序 */
function getChaseTierOrderIndex(rate, sideOrRow = null) {
  const defs = getChaseDisplayTierDefs(sideOrRow);
  const idx = defs.findIndex((tier) => Math.abs(Number(tier.rate) - Number(rate)) < 1e-9);
  return idx >= 0 ? idx : Number.MAX_SAFE_INTEGER;
}

/** 追模式：做多 / 做空各自固定档位（本金 1/2、1/4、1/8） */
function getChaseConcessionRates(sideOrRow = null) {
  return withChaseCapitalFactors(getChaseTierDefsBySide(sideOrRow)).map((tier) => {
    const capitalFactor = Number(tier.capitalFactor);
    return {
      rate: Number(tier.rate),
      display: true,
      costShare: Number.isFinite(capitalFactor) && capitalFactor > 0 ? capitalFactor : 1,
      capitalFactor: Number.isFinite(capitalFactor) && capitalFactor > 0 ? capitalFactor : 1,
    };
  });
}

/** 追模式展示：按定义倒序（-50%、-20%、20%），仅影响显示 */
function sortChaseConcessionItemsForDisplay(items, sideOrRow = null) {
  return (Array.isArray(items) ? items : []).slice().sort((a, b) => {
    const ia = getChaseTierOrderIndex(a?.rate, sideOrRow);
    const ib = getChaseTierOrderIndex(b?.rate, sideOrRow);
    if (ia !== ib) return ib - ia;
    return Number(a?.rate) - Number(b?.rate);
  });
}

const LEGACY_TIER_COUNTS = new Set([5, 6, 7]);
const DEFAULT_TIER_COUNT = 3;
const TRADE_MODE_NORMAL = 'normal';
const OPEN_COST_BASE = 100;
const OPEN_COST_MULTIPLIER_MIN = 1;
const OPEN_COST_MULTIPLIER_MAX = 10;
const OPEN_COST_MULTIPLIER_DEFAULT = 3;
/** 配置菜单单位本金：30 / 50 / 100，落库 unit_cost；每档本金 = 单位本金 × 倍数 */
const UNIT_COST_OPTIONS = [30, 50, 100];
const UNIT_COST_DEFAULT = 100;
/** 倍数：1–10 的整数，步长 1；每档本金 = 单位本金 × 倍数 */
const KELLY_RATIO_MIN = 1;
const KELLY_RATIO_MAX = 10;
const KELLY_RATIO_STEP = 1;
const KELLY_RATIO_DEFAULT = 1;
const KELLY_RATIO_STORAGE_KEY = 'ok_kelly_ratio';
const DEVELOPER_MODE_STORAGE_KEY = 'ok_developer_mode';
let cachedUnitCostInput = UNIT_COST_DEFAULT;
let cachedKellyRatio = KELLY_RATIO_DEFAULT;
let kellyRatioColumnAvailable = true;
let defaultTimeframeColumnAvailable = true;
let developerModeColumnAvailable = true;
let isDeveloperMode = false;

function loadCachedKellyRatioFallback() {
  try {
    const kelly = normalizeKellyRatio(localStorage.getItem(KELLY_RATIO_STORAGE_KEY));
    if (kelly != null) cachedKellyRatio = kelly;
  } catch {
    // ignore
  }
}

function persistKellyRatioFallback(kelly) {
  try {
    localStorage.setItem(KELLY_RATIO_STORAGE_KEY, String(kelly));
  } catch {
    // ignore
  }
}

const OPEN_COST_TOTAL_PREMIUM_LEVELS = [500, 1000];
const TAKE_PROFIT_R_MULTIPLE = 1;
const BEST_TAKE_PROFIT_R = 4.5;
const STRATEGY_DURATION_PERIODS = 9;
/** 追模式（15m）：结束时间 = 开始 + 48 个时间维度周期（12 小时） */
const STRATEGY_DURATION_PERIODS_15M = 48;
const ASSIST_DURATION_PERIODS = 3;
const ASSIST_TAKE_PROFIT_MULTIPLE = 2;
/** 反趋势：挂单档位 = 原策略 1/2/3/5 倍止盈价，止损 = 10 倍止盈价；另展示 10R–100R 价格（无数量） */
const COUNTER_TREND_ENTRY_MULTIPLES = [1, 2, 3, 5];
/** 趋势力预测目前只展示到 10R，更高倍数先隐藏 */
const COUNTER_TREND_PRICE_ONLY_MULTIPLES = [10];
const COUNTER_TREND_BASE_MULTIPLES = [
  ...COUNTER_TREND_ENTRY_MULTIPLES,
  ...COUNTER_TREND_PRICE_ONLY_MULTIPLES,
];
const COUNTER_TREND_STOP_MULTIPLE = 10;
/** 趋势力预测默认只显示到 10R */
const COUNTER_TREND_COLLAPSED_MAX_RATE = 10;
/** 辅助开单：10%/20% 复用最小让利档仓位；后台每档固定本金；80% 仅展示 */
const ASSIST_TIER_RATIOS = [
  { rate: 0.1, label: '10%（三选一）', reuseMinTierCost: true },
  { rate: 0.2, label: '20%（三选一）', reuseMinTierCost: true },
  { rate: 0.3, label: '30%（三选一）', costShare: 3 / 5 },
  { rate: 0.5, label: '50%', costShare: 2 / 5 },
  { rate: 0.8, label: '80%', costShare: 0 },
];
/** 兼容旧辅助开单比例识别 */
const ASSIST_TIER_RATES_LEGACY = [1 / 3, 1 / 2, 2 / 3];
const ASSIST_TIER_RATES_LEGACY_66 = [0.3, 0.5, 0.66];
const ASSIST_TIER_RATES_LEGACY_70 = [0.3, 0.5, 0.7];
const ASSIST_TIER_RATES_LEGACY_75 = [0.33, 0.48, 0.75];
const ASSIST_TIER_RATES_LEGACY_30_48_80 = [0.3, 0.48, 0.8];
const ASSIST_TIER_RATES_LEGACY_10_20_30_48_80 = [0.1, 0.2, 0.3, 0.48, 0.8];
const ASSIST_TIER_RATES_LEGACY_10_20_30_50_80 = [0.1, 0.2, 0.3, 0.5, 0.8];
const ASSIST_TIER_RATES_LEGACY_10_TO_100 = Array.from({ length: 10 }, (_, index) => (index + 1) / 10);
const ASSIST_TIER_RATES_LEGACY_20_TO_100 = Array.from({ length: 9 }, (_, index) => (index + 2) / 10);
const ASSIST_TITLE_SUFFIX = ' (顺势而为)';
const TIER_ASSIST_TITLE_SUFFIX = ' (趋势辅助)';
/** 前台名称默认值；新建单据写入该名称 */
const DEFAULT_STRATEGY_NAME = 'btc';
/** 手动回测专用单据：后台不展示时间、模式、盈亏按钮与开单评测 */
const DEMO_STRATEGY_NAME = 'demo';
/** 趋势辅助：与趋势立项同为 5 档，每档固定本金 */
const TIER_ASSIST_RATES = [
  { rate: 0.5, label: '50%（手动）', costShare: 1 / 2 },
  { rate: 0.2, display: true, reuseMinTierCost: true },
  { rate: 0, display: true, reuseMinTierCost: true },
  { rate: -0.2, display: true, reuseMinTierCost: true },
  { rate: -0.5, costShare: 1 / 2 },
];
/** 趋势辅助展示回退用；创建时止盈统一为 S（原趋势开仓价） */
const TIER_ASSIST_TAKE_PROFIT_MULTIPLE = 1;

function clampOpenCostMultiplier(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return OPEN_COST_MULTIPLIER_DEFAULT;
  return Math.min(OPEN_COST_MULTIPLIER_MAX, Math.max(OPEN_COST_MULTIPLIER_MIN, n));
}

function getFrontFormScope() {
  if (frontMode === FRONT_MODE_ASSIST) return 'assist';
  return 'trend';
}

function frontModeToFormScope(mode) {
  if (mode === FRONT_MODE_ASSIST) return 'assist';
  return 'trend';
}

function getTimeframeMode(scope = getFrontFormScope()) {
  return scope === 'assist' ? assistTimeframeMode : trendTimeframeMode;
}

function getTimeframeMinutes(mode = getTimeframeMode()) {
  return TIMEFRAME_MINUTES[mode] ?? TIMEFRAME_MINUTES[DEFAULT_TIMEFRAME];
}

function getTimeframeLabel(mode) {
  const value = String(mode ?? '').trim();
  return TIMEFRAME_LABELS[value] || value;
}

function getTimeframeShortLabel(mode) {
  const value = String(mode ?? '').trim();
  return TIMEFRAME_MINUTES[value] ? value : '';
}

function syncFrontTimeframeSwitch(scope = getFrontFormScope()) {
  const root = document.getElementById(scope === 'assist' ? 'front-assist-panel' : 'front-trend-panel');
  const mode = getTimeframeMode(scope);
  const buttons = root
    ? root.querySelectorAll('[data-timeframe]')
    : document.querySelectorAll('[data-timeframe]');
  buttons.forEach((btn) => {
    const active = btn.getAttribute('data-timeframe') === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function setFrontTimeframeMode(mode, { refresh = true, scope = getFrontFormScope(), allowHistorical = false } = {}) {
  const next = normalizeFrontTrendTimeframe(mode, { allowHistorical });
  if (scope === 'assist') {
    const changed = next !== assistTimeframeMode;
    assistTimeframeMode = next;
    syncFrontTimeframeSwitch('assist');
    if (!refresh || !changed) return;
    rebuildStartTimeOptions(null, { scope: 'assist' });
    autoGenerateAssistIfReady();
    return;
  }
  const changed = next !== trendTimeframeMode;
  trendTimeframeMode = next;
  syncFrontTimeframeSwitch('trend');
  if (!refresh || !changed) return;
  rebuildStartTimeOptions(null, { scope: 'trend' });
  autoGenerateIfReady();
}

function normalizeFrontMode(_mode) {
  return FRONT_MODE_TREND;
}

function isFrontPage(page = currentPage) {
  return page === 'front' || FRONT_PAGES.includes(page);
}

function isFrontAssistMode() {
  return isFrontPage() && frontMode === FRONT_MODE_ASSIST;
}

function isFrontTrendMode() {
  return isFrontPage() && frontMode === FRONT_MODE_TREND;
}

function getTradeMode() {
  return TRADE_MODE_NORMAL;
}

function updateTradeModeAppearance() {
  const openLabel = document.getElementById('open-price-label');
  const stopLabel = document.getElementById('stop-price-label');
  if (openLabel) openLabel.textContent = '核心点位';
  if (stopLabel) stopLabel.textContent = '止损点位';
}

function getOpenCostTotal(multiplier = OPEN_COST_MULTIPLIER_DEFAULT) {
  return OPEN_COST_BASE * clampOpenCostMultiplier(multiplier);
}

function normalizeUnitCost(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return UNIT_COST_DEFAULT;
  if (UNIT_COST_OPTIONS.includes(n)) return n;
  return UNIT_COST_OPTIONS.reduce((best, option) => (
    Math.abs(option - n) <= Math.abs(best - n) ? option : best
  ));
}

function getTotalCapital() {
  return normalizeUnitCost(cachedUnitCostInput);
}

function syncUnitCostUI() {
  const selected = getTotalCapital();
  document.querySelectorAll('[data-unit-cost]').forEach((btn) => {
    const active = Number(btn.getAttribute('data-unit-cost')) === selected;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

async function setUnitCost(value) {
  const next = normalizeUnitCost(value);
  if (next === getTotalCapital()) return false;
  cachedUnitCostInput = next;
  syncUnitCostUI();
  if (typeof currentPage !== 'undefined' && currentPage === 'admin') {
    renderAdminListItems();
  }
  try {
    await saveAppSettings({ unit_cost: next });
  } catch {
    // 本地已更新；后端失败时仍可本机使用
  }
  return true;
}

function normalizeKellyRatio(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return KELLY_RATIO_DEFAULT;
  const rounded = Math.round(n / KELLY_RATIO_STEP) * KELLY_RATIO_STEP;
  return Math.min(KELLY_RATIO_MAX, Math.max(KELLY_RATIO_MIN, rounded));
}

function getMultiplier() {
  return normalizeKellyRatio(cachedKellyRatio) ?? KELLY_RATIO_DEFAULT;
}

/** 展示用倍数：游客固定按 1 显示数量/本金 */
function getDisplayMultiplier() {
  return isGuestAccount() ? 1 : getMultiplier();
}

/** name 以 2 结尾：后台单据本金翻倍 */
function shouldDoubleCapitalByName(rowOrName) {
  const name = typeof rowOrName === 'string' || rowOrName == null
    ? String(rowOrName ?? '').trim()
    : String(rowOrName?.strategyName ?? '').trim();
  return name.endsWith('2');
}

function getAdminTierFixedOpenCost(rowOrName = null) {
  const base = getTotalCapital() * getDisplayMultiplier();
  return shouldDoubleCapitalByName(rowOrName) ? base * 2 : base;
}

function getAssistDisplayTierOpenCost(row) {
  return getAdminTierFixedOpenCost(row);
}

function persistDeveloperModeFallback(enabled) {
  try {
    localStorage.setItem(DEVELOPER_MODE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

function applyDeveloperModeLocal(enabled) {
  isDeveloperMode = Boolean(enabled);
  persistDeveloperModeFallback(isDeveloperMode);
  syncDeveloperModeUI();
  if (!isDeveloperMode) {
    if (isAdminSelectionMode) exitAdminSelectionMode();
    if (isObsSelectionMode) exitObsSelectionMode();
  }
  updateHeaderClearButton();
  updateAdminSelectionControls();
  updateObsSelectionControls();
  // ±50% 随开发者模式显隐，后台列表需即时刷新
  if (typeof currentPage !== 'undefined' && currentPage === 'admin') {
    renderAdminListItems();
  }
  return isDeveloperMode;
}

function loadDeveloperMode() {
  try {
    applyDeveloperModeLocal(localStorage.getItem(DEVELOPER_MODE_STORAGE_KEY) === '1');
  } catch {
    applyDeveloperModeLocal(false);
  }
  return isDeveloperMode;
}

async function setDeveloperMode(enabled) {
  const next = Boolean(enabled);
  applyDeveloperModeLocal(next);
  try {
    await saveAppSettings({ developer_mode: next });
  } catch {
    // 本地已更新；后端失败时仍可本机使用
  }
  return isDeveloperMode;
}

function syncDeveloperModeUI() {
  const toggle = document.getElementById('developer-mode-toggle');
  if (toggle) {
    toggle.classList.toggle('is-on', isDeveloperMode);
    toggle.setAttribute('aria-checked', isDeveloperMode ? 'true' : 'false');
  }
  document.body.classList.toggle('developer-mode', isDeveloperMode);
}

function syncDoubleStopLossUI() {
  const toggle = document.getElementById('double-stop-toggle');
  if (!toggle) return;
  toggle.classList.toggle('is-on', isDoubleStopLoss);
  toggle.setAttribute('aria-checked', isDoubleStopLoss ? 'true' : 'false');
}

function loadDoubleStopLoss() {
  try {
    isDoubleStopLoss = localStorage.getItem(DOUBLE_STOP_LOSS_STORAGE_KEY) === '1';
  } catch {
    isDoubleStopLoss = false;
  }
  syncDoubleStopLossUI();
  return isDoubleStopLoss;
}

function setDoubleStopLoss(enabled) {
  isDoubleStopLoss = Boolean(enabled);
  try {
    localStorage.setItem(DOUBLE_STOP_LOSS_STORAGE_KEY, isDoubleStopLoss ? '1' : '0');
  } catch {
    // ignore
  }
  syncDoubleStopLossUI();
  // 立即刷新已渲染的列表，避免切回后台、数据返回前仍显示旧止损
  if (Array.isArray(latestAdminRows) && latestAdminRows.length) {
    renderAdminListItems();
  }
  return isDoubleStopLoss;
}

function restoreUnitCostInput() {
  syncUnitCostUI();
}

function syncMultiplierUI() {
  const value = getMultiplier();
  const label = document.getElementById('multiplier-value');
  if (label) label.textContent = String(value);
  const dec = document.getElementById('multiplier-dec');
  const inc = document.getElementById('multiplier-inc');
  if (dec) dec.disabled = value <= KELLY_RATIO_MIN;
  if (inc) inc.disabled = value >= KELLY_RATIO_MAX;
}

function restoreMultiplierInput() {
  syncMultiplierUI();
}

async function setMultiplier(value) {
  const next = normalizeKellyRatio(value);
  if (next === getMultiplier()) return false;
  cachedKellyRatio = next;
  syncMultiplierUI();
  if (typeof currentPage !== 'undefined' && currentPage === 'admin') {
    renderAdminListItems();
  }
  try {
    await saveAppSettings({ kelly_ratio: next });
  } catch {
    // 本地已更新；后端失败时仍可本机使用
  }
  return true;
}

async function stepMultiplier(delta) {
  const next = getMultiplier() + delta * KELLY_RATIO_STEP;
  if (next < KELLY_RATIO_MIN || next > KELLY_RATIO_MAX) return false;
  return setMultiplier(next);
}

function restoreConfigForm() {
  restoreUnitCostInput();
  restoreMultiplierInput();
  syncDoubleStopLossUI();
  syncDeveloperModeUI();
  syncDefaultTimeframeUI();
}

function isMissingSettingsColumnError(errorText, columnName) {
  const text = String(errorText ?? '');
  return new RegExp(columnName, 'i').test(text)
    && /(column|schema cache|could not find|not found)/i.test(text);
}

function isMissingKellyRatioColumnError(errorText) {
  return isMissingSettingsColumnError(errorText, 'kelly_ratio');
}

function getAppSettingsSnapshot() {
  return {
    unit_cost: getTotalCapital(),
    kelly_ratio: getMultiplier(),
    default_timeframe: getConfiguredDefaultTimeframe(),
    developer_mode: Boolean(isDeveloperMode),
  };
}

function buildAppSettingsSelectFields() {
  const fields = ['unit_cost'];
  if (kellyRatioColumnAvailable) fields.push('kelly_ratio');
  if (defaultTimeframeColumnAvailable) fields.push('default_timeframe');
  if (developerModeColumnAvailable) fields.push('developer_mode');
  return fields.join(',');
}

function markMissingSettingsColumn(errorText) {
  let changed = false;
  if (kellyRatioColumnAvailable && isMissingKellyRatioColumnError(errorText)) {
    kellyRatioColumnAvailable = false;
    changed = true;
  }
  if (defaultTimeframeColumnAvailable && isMissingSettingsColumnError(errorText, 'default_timeframe')) {
    defaultTimeframeColumnAvailable = false;
    changed = true;
  }
  if (developerModeColumnAvailable && isMissingSettingsColumnError(errorText, 'developer_mode')) {
    developerModeColumnAvailable = false;
    changed = true;
  }
  return changed;
}

async function fetchAppSettings() {
  const select = buildAppSettingsSelectFields();
  const res = await supabaseFetch(`${SETTINGS_ENDPOINT}?id=eq.${encodeURIComponent(APP_SETTINGS_ID)}&select=${select}`);
  if (!res.ok) {
    const errorText = await res.text();
    if (markMissingSettingsColumn(errorText)) {
      return fetchAppSettings();
    }
    throw new Error(errorText || `HTTP ${res.status}`);
  }
  const rows = await res.json();
  const row = Array.isArray(rows) ? rows[0] : null;
  if (row?.unit_cost != null) cachedUnitCostInput = normalizeUnitCost(row.unit_cost);
  if (kellyRatioColumnAvailable) {
    const kelly = normalizeKellyRatio(row?.kelly_ratio);
    if (kelly != null) {
      cachedKellyRatio = kelly;
      persistKellyRatioFallback(kelly);
    } else {
      loadCachedKellyRatioFallback();
    }
  } else {
    loadCachedKellyRatioFallback();
  }
  if (defaultTimeframeColumnAvailable && row?.default_timeframe != null) {
    applyDefaultTimeframeLocal(row.default_timeframe, { syncFront: !editingStrategyId });
  } else {
    loadDefaultTimeframe();
  }
  if (developerModeColumnAvailable && row?.developer_mode != null) {
    applyDeveloperModeLocal(Boolean(row.developer_mode));
  } else {
    loadDeveloperMode();
  }
  restoreConfigForm();
  return getAdminTierFixedOpenCost();
}

async function saveAppSettings(patch = {}) {
  const payload = { id: APP_SETTINGS_ID };
  let localOnlyApplied = false;

  if (Object.prototype.hasOwnProperty.call(patch, 'unit_cost')) {
    payload.unit_cost = normalizeUnitCost(patch.unit_cost);
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'kelly_ratio')) {
    const kelly = normalizeKellyRatio(patch.kelly_ratio);
    if (kellyRatioColumnAvailable) payload.kelly_ratio = kelly;
    else {
      cachedKellyRatio = kelly;
      persistKellyRatioFallback(kelly);
      localOnlyApplied = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'default_timeframe')) {
    const timeframe = normalizeDefaultTimeframe(patch.default_timeframe);
    if (defaultTimeframeColumnAvailable) payload.default_timeframe = timeframe;
    else {
      applyDefaultTimeframeLocal(timeframe);
      localOnlyApplied = true;
    }
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'developer_mode')) {
    const enabled = Boolean(patch.developer_mode);
    if (developerModeColumnAvailable) payload.developer_mode = enabled;
    else {
      applyDeveloperModeLocal(enabled);
      localOnlyApplied = true;
    }
  }
  if (Object.keys(payload).length <= 1) {
    if (localOnlyApplied) return getAppSettingsSnapshot();
    throw new Error('没有可保存的配置');
  }

  const patchBody = { ...payload };
  delete patchBody.id;
  const settingsUrl = `${SETTINGS_ENDPOINT}?id=eq.${encodeURIComponent(APP_SETTINGS_ID)}`;
  let res = await supabaseFetch(settingsUrl, {
    method: 'PATCH',
    headers: {
      Prefer: 'return=representation',
    },
    body: JSON.stringify(patchBody),
  });
  if (res.ok) {
    const rows = await res.json().catch(() => []);
    if (!Array.isArray(rows) || rows.length === 0) {
      res = await supabaseFetch(`${SETTINGS_ENDPOINT}?on_conflict=id`, {
        method: 'POST',
        headers: {
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(payload),
      });
    }
  }
  if (!res.ok) {
    const errorText = await res.text();
    if (markMissingSettingsColumn(errorText)) {
      const retryPatch = {};
      if (payload.unit_cost != null) retryPatch.unit_cost = payload.unit_cost;
      if (payload.kelly_ratio != null) {
        if (kellyRatioColumnAvailable) retryPatch.kelly_ratio = payload.kelly_ratio;
        else {
          cachedKellyRatio = payload.kelly_ratio;
          persistKellyRatioFallback(payload.kelly_ratio);
        }
      }
      if (payload.default_timeframe != null) {
        if (defaultTimeframeColumnAvailable) retryPatch.default_timeframe = payload.default_timeframe;
        else applyDefaultTimeframeLocal(payload.default_timeframe);
      }
      if (payload.developer_mode != null) {
        if (developerModeColumnAvailable) retryPatch.developer_mode = payload.developer_mode;
        else applyDeveloperModeLocal(payload.developer_mode);
      }
      if (Object.keys(retryPatch).length) await saveAppSettings(retryPatch);
      return getAppSettingsSnapshot();
    }
    throw new Error(errorText || `HTTP ${res.status}`);
  }
  if (payload.unit_cost != null) cachedUnitCostInput = payload.unit_cost;
  if (payload.kelly_ratio != null) {
    cachedKellyRatio = payload.kelly_ratio;
    persistKellyRatioFallback(payload.kelly_ratio);
  }
  if (payload.default_timeframe != null) {
    applyDefaultTimeframeLocal(payload.default_timeframe, { syncFront: !editingStrategyId });
  }
  if (payload.developer_mode != null) {
    applyDeveloperModeLocal(payload.developer_mode);
  }
  return getAppSettingsSnapshot();
}

function hasAdminTierCostBudget(openCostTotal = null, fixedTierOpenCost = null) {
  const fixed = Number(fixedTierOpenCost ?? getAdminTierFixedOpenCost());
  if (Number.isFinite(fixed) && fixed > 0) return true;
  const total = Number(openCostTotal);
  return Number.isFinite(total) && total > 0;
}

function applyAdminFixedTierQuantities(concessions, stopLoss, {
  isAssist: _isAssist = false,
  fixedTierOpenCost = null,
  chaseCapitalFactors = false,
  chaseSideOrRow = null,
  chaseLegacy = false,
  chasePrevious = false,
} = {}) {
  if (!hasConcessions(concessions)) return [];
  const stop = toNumber(stopLoss);
  const tierCost = Number(fixedTierOpenCost ?? getAdminTierFixedOpenCost());
  if (stop == null || !(tierCost > 0)) return concessions.slice();
  const rawQtys = concessions.map((item) => {
    const price = toNumber(item.price);
    if (price == null || price === stop) return null;
    const cost = chaseCapitalFactors
      ? tierCost * getChaseTierCapitalFactorByRate(item.rate, chaseSideOrRow, chasePrevious ? 'previous' : chaseLegacy)
      : tierCost;
    const qty = calcQuantityByRisk(cost, price, stop);
    return qty != null && qty > 0 ? qty : null;
  });
  return applyDatasetQuantityFormat(concessions.map((item) => ({ ...item })), rawQtys);
}

function getTrendPositionSide(rowOrSide) {
  if (rowOrSide === 'short' || rowOrSide === 'long') return rowOrSide;
  const side = String(rowOrSide?.positionSide ?? '').trim();
  if (side === 'short' || side === 'long') return side;
  const entry = toNumber(rowOrSide?.entryPrice ?? rowOrSide?.inputPrice);
  const stop = toNumber(rowOrSide?.stopLossPrice ?? rowOrSide?.inputStopLoss);
  if (entry != null && stop != null && entry !== stop) {
    return entry > stop ? 'long' : 'short';
  }
  return 'long';
}

/** 追模式：时间维度为 15m；否则为普通模式（不再按名称关键字判断） */
function isChaseMode(timeframe) {
  return String(timeframe ?? '').trim() === '15m';
}

function isChaseStrategyRow(row) {
  return isChaseMode(row?.timeframe);
}

function getConcessionRates(timeframe, sideOrRow = null) {
  if (isChaseMode(timeframe)) {
    return getChaseConcessionRates(sideOrRow);
  }
  // 普通趋势：非开发者模式隐藏 ±50%
  return isDeveloperMode ? CONCESSION_RATES : CONCESSION_RATES_BASIC;
}

function getConcessionRatesForRow(row) {
  return getConcessionRates(row?.timeframe, row);
}

function getTierAssistRates() {
  return isDeveloperMode ? TIER_ASSIST_RATES : CONCESSION_RATES_BASIC;
}

function getStrategyDurationPeriods(_name, timeframe) {
  if (normalizeTimeframeMode(timeframe) === '15m') return STRATEGY_DURATION_PERIODS_15M;
  return STRATEGY_DURATION_PERIODS;
}

function isKnownTierCount(tierCount) {
  return tierCount === DEFAULT_TIER_COUNT || LEGACY_TIER_COUNTS.has(tierCount);
}

function getOpenCost() {
  const total = getOpenCostTotal();
  if (total == null) return null;
  return total / DEFAULT_TIER_COUNT;
}

function getTierCountFromConcessions(concessions) {
  const count = getDisplayConcessionItems(concessions).length;
  if (isCurrentTrendConcessionSet(concessions)) return count || DEFAULT_TIER_COUNT;
  return isKnownTierCount(count) ? count : DEFAULT_TIER_COUNT;
}

function getTierCountFromRow(row) {
  if (hasConcessions(row?.concessions)) return getTierCountFromConcessions(row.concessions);
  if (isChaseStrategyRow(row)) return getChaseTierDefsBySide(row).length;
  return DEFAULT_TIER_COUNT;
}

function getOpenCostTotalFromRow(row) {
  const storedTotal = toNumber(row?.openCostTotal);
  if (storedTotal != null && storedTotal > 0) return storedTotal;
  const storedMultiplier = toNumber(row?.openCostMultiplier);
  if (storedMultiplier != null && storedMultiplier > 0) {
    return getOpenCostTotal(storedMultiplier);
  }
  const tierCount = getTierCountFromRow(row);
  const openCost = toNumber(row?.openCost);
  if (openCost != null && openCost > 0) return openCost * tierCount;
  return null;
}

function inferReverseFromConcessions(entryPrice, stopLoss, concessions, decimalPlaces) {
  const displayItems = getDisplayConcessionItems(concessions);
  if (!displayItems.length) return false;
  const first = displayItems.find((item) => Math.abs(Number(item.rate)) > 1e-9) || displayItems[0];
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  const rate = Number(first.rate);
  if (entry == null || stop == null || !Number.isFinite(rate)) return false;
  const savedPrice = String(first.price ?? '').trim();
  const normalPrice = calcConcessionalEntryPrice(entry, stop, rate, decimalPlaces, false);
  const reversePrice = calcConcessionalEntryPrice(entry, stop, rate, decimalPlaces, true);
  const normalLabel = normalPrice == null ? '' : formatTrimmedFixedDecimals(normalPrice, decimalPlaces);
  const reverseLabel = reversePrice == null ? '' : formatTrimmedFixedDecimals(reversePrice, decimalPlaces);
  if (savedPrice && savedPrice === reverseLabel && savedPrice !== normalLabel) return true;
  return false;
}

function buildUnifiedConcessionsForRow(row) {
  const entryPrice = toNumber(row?.entryPrice);
  const stopLoss = toNumber(row?.stopLossPrice);
  const tierOpenCost = getAdminTierFixedOpenCost(row);
  if (entryPrice == null || stopLoss == null || !(tierOpenCost > 0)) return null;

  const decimalPlaces = getPriceDecimalPlacesFromValues(
    row?.entryPrice,
    row?.stopLossPrice,
    row?.inputPrice,
    row?.inputStopLoss,
  );
  const currentConcessions = buildAdminConcessionsForRow(row);
  const reverse = inferReverseFromConcessions(entryPrice, stopLoss, currentConcessions, decimalPlaces);
  return buildConcessionItems(
    entryPrice,
    stopLoss,
    null,
    decimalPlaces,
    getConcessionRatesForRow(row),
    reverse,
    { fixedTierOpenCost: tierOpenCost },
  );
}

function getSortedDisplayRates(concessions) {
  return getDisplayConcessionItems(concessions)
    .map((item) => Number(item.rate))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}

function ratesMatch(actual, expected) {
  if (actual.length !== expected.length) return false;
  return expected.every((rate, index) => Math.abs(actual[index] - rate) < 1e-9);
}

function getConfiguredDisplayRates(rateConfigs) {
  return (Array.isArray(rateConfigs) ? rateConfigs : [])
    .filter(isDisplayRateConfig)
    .map((item) => Number(normalizeConcessionRateConfig(item).rate))
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
}

function isCurrentTrendConcessionSet(concessions, timeframe, sideOrRow = null) {
  const rates = getSortedDisplayRates(concessions);
  return ratesMatch(rates, getConfiguredDisplayRates(getConcessionRates(timeframe, sideOrRow)));
}

function isTierAssistRecord(row) {
  return normalizeViewState(row?.viewState)?.kind === 'tier_assist';
}

function isCurrentAssistConcessionSet(concessions) {
  return ratesMatch(getSortedDisplayRates(concessions), getConfiguredDisplayRates(ASSIST_TIER_RATIOS));
}

function isAssistConcessionSet(concessions) {
  const rates = getSortedDisplayRates(concessions);
  return isCurrentAssistConcessionSet(concessions)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_66)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_70)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_75)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_30_48_80)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_10_20_30_48_80)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_10_20_30_50_80)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_10_TO_100)
    || ratesMatch(rates, ASSIST_TIER_RATES_LEGACY_20_TO_100);
}

function getAssistTierLabel(rate) {
  const matched = ASSIST_TIER_RATIOS.find((item) => Math.abs(Number(rate) - item.rate) < 1e-9);
  return matched?.label || formatConcessionPercent(rate);
}

function shouldHideAssistQuantity(rate) {
  return Math.abs(Number(rate) - 0.8) < 1e-9;
}

/** 趋势立项档位：不再使用中划线样式 */
function shouldStrikeTrendConcessionRate(_rate) {
  return false;
}

/** 趋势立项档位背景：正数 / 负数 / 00% */
function getConcessionRateSignMod(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return '';
  if (Math.abs(n) < 1e-9) return 'rate-zero';
  return n > 0 ? 'rate-pos' : 'rate-neg';
}

function formatAssistStrategyTitle(name) {
  return `${formatStrategyCardTitle(name)}${ASSIST_TITLE_SUFFIX}`;
}

function formatTierAssistStrategyTitle(name) {
  return `${formatStrategyCardTitle(name)}${TIER_ASSIST_TITLE_SUFFIX}`;
}

/** 长期有效时间范围回退（1d × 3650） */
function buildFallbackTimeRange(now = new Date()) {
  const startAt = new Date(now instanceof Date && !Number.isNaN(now.getTime()) ? now.getTime() : Date.now());
  startAt.setMilliseconds(0);
  const timeframe = '1d';
  const timeframeMinutes = 1440;
  const validPeriods = 3650;
  const durationMinutes = timeframeMinutes * validPeriods;
  const expiresAt = new Date(startAt.getTime() + durationMinutes * 60 * 1000);
  return {
    timeframe,
    timeframeMinutes,
    timeframeLabel: getTimeframeLabel(timeframe),
    validPeriods,
    durationMinutes,
    startAt: startAt.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };
}

function getAdminStrategyTypeInfo(row) {
  // 与趋势立项共用 5 档，仅靠 viewState.kind 区分
  if (isTierAssistRecord(row)) {
    return { label: '趋势辅助', type: 'tier_assist' };
  }
  const rawConcessions = hasConcessions(row?.concessions) ? row.concessions : [];
  if (isAssistConcessionSet(rawConcessions)) {
    return { label: '顺势而为', type: 'assist' };
  }
  const savedConcessions = buildAdminConcessionsForRow(row);
  if (isAssistConcessionSet(savedConcessions)) {
    return { label: '顺势而为', type: 'assist' };
  }
  return { label: '趋势立项', type: 'trend' };
}

function buildAdminDisplayConcessions(row) {
  const savedConcessions = buildAdminConcessionsForRow(row);
  const stopLoss = toNumber(row?.stopLossPrice);
  const options = {
    fixedTierOpenCost: getAdminTierFixedOpenCost(row),
    chaseCapitalFactors: isChaseStrategyRow(row),
    chaseSideOrRow: row,
  };
  if (isCurrentTrendConcessionSet(savedConcessions, row?.timeframe, row)) {
    const useLegacyRatio = isChaseStrategyRow(row) && isLegacyChaseRatioRow(row);
    return applyAdminFixedTierQuantities(savedConcessions, stopLoss, {
      ...options,
      chaseLegacy: useLegacyRatio,
    });
  }
  if (isChaseStrategyRow(row) && isLegacyChaseConcessionSet(savedConcessions)) {
    return applyAdminFixedTierQuantities(savedConcessions, stopLoss, { ...options, chaseLegacy: true });
  }
  const rebuilt = buildUnifiedConcessionsForRow(row);
  if (rebuilt) return rebuilt;
  if (hasConcessions(savedConcessions) && !isChaseStrategyRow(row)) {
    return applyAdminFixedTierQuantities(savedConcessions, stopLoss, options);
  }
  return buildTrendAdminConcessions(row);
}

function buildAdminAssistConcessionsForDisplay(row) {
  const savedConcessions = buildAdminConcessionsForRow(row);
  const stopLoss = toNumber(row?.inputPrice ?? row?.stopLossPrice);
  const options = { isAssist: true, fixedTierOpenCost: getAssistDisplayTierOpenCost(row) };
  if (isCurrentAssistConcessionSet(savedConcessions)) {
    return applyAdminFixedTierQuantities(savedConcessions, stopLoss, options);
  }
  return applyAdminFixedTierQuantities(buildAssistConcessionsFromRow(row), stopLoss, options);
}

function buildTrendAdminConcessions(row) {
  const entryPrice = toNumber(row?.entryPrice);
  const stopLoss = toNumber(row?.stopLossPrice);
  const tierOpenCost = getAdminTierFixedOpenCost(row);
  if (entryPrice == null || stopLoss == null || !(tierOpenCost > 0)) return [];

  const decimalPlaces = getAdminPriceDecimalPlacesFromRow(row);
  const savedConcessions = buildAdminConcessionsForRow(row);
  const reverse = inferReverseFromConcessions(entryPrice, stopLoss, savedConcessions, decimalPlaces);
  return buildConcessionItems(
    entryPrice,
    stopLoss,
    null,
    decimalPlaces,
    getConcessionRatesForRow(row),
    reverse,
    { fixedTierOpenCost: tierOpenCost },
  );
}

const STRATEGY_VIEW_MODE_TREND = 'trend';
const STRATEGY_VIEW_MODE_COUNTER = 'counter_trend';
/** 趋势力预测模式暂时关闭，后期再打开 */
const ADMIN_COUNTER_TREND_MODE_ENABLED = false;
const STRATEGY_VIEW_MODE_TIER_ASSIST = 'tier_assist';
const STRATEGY_VIEW_MODE_PLAN = 'plan_order';
/** 计划委托：数量按配置本金的 100% 计风险 */
const PLAN_ORDER_CAPITAL_FACTOR = 1;
/** 计划委托：止盈按反开风险的 9R，价格不随仓位比例改动 */
const PLAN_ORDER_TAKE_PROFIT_R = 9;

function normalizeStrategyViewMode(value) {
  if (value === STRATEGY_VIEW_MODE_COUNTER) return STRATEGY_VIEW_MODE_COUNTER;
  if (value === STRATEGY_VIEW_MODE_TIER_ASSIST) return STRATEGY_VIEW_MODE_TIER_ASSIST;
  return STRATEGY_VIEW_MODE_TREND;
}

function normalizeViewState(value) {
  if (value == null) return {};
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  if (typeof value === 'object' && !Array.isArray(value)) return value;
  return {};
}

function getTierAssistViewState(row) {
  const raw = normalizeViewState(row?.viewState).tierAssist;
  if (!raw || typeof raw !== 'object') return null;
  const side = raw.side === 'short' ? 'short' : (raw.side === 'long' ? 'long' : null);
  const entryPrice = toNumber(raw.entryPrice);
  const stopLoss = toNumber(raw.stopLoss);
  const takeProfit = toNumber(raw.takeProfit);
  if (!side || entryPrice == null || stopLoss == null || entryPrice === stopLoss) return null;
  const rate = Number(raw.rate);
  return {
    side,
    entryPrice,
    stopLoss,
    takeProfit,
    rate: Number.isFinite(rate) ? rate : null,
  };
}

function buildLinkedTierAssistDisplay(row) {
  const state = getTierAssistViewState(row);
  const decimalPlaces = getAdminPriceDecimalPlacesFromRow(row);
  const side = state?.side === 'short' ? 'short' : (state?.side === 'long' ? 'long' : (row?.positionSide === 'short' ? 'short' : 'long'));
  const entryPrice = state?.entryPrice ?? toNumber(row?.entryPrice);
  const stopLoss = state?.stopLoss ?? toNumber(row?.stopLossPrice);
  let takeProfit = state?.takeProfit ?? null;
  if (takeProfit == null) {
    takeProfit = calcTakeProfit(entryPrice, stopLoss, TIER_ASSIST_TAKE_PROFIT_MULTIPLE);
  }
  if (entryPrice == null || stopLoss == null || entryPrice === stopLoss) {
    return {
      side,
      concessions: [],
      takeProfitLabel: '—',
      stopLabel: '—',
    };
  }
  const tierAssistRates = getTierAssistRates();
  const tierOpenCost = getAdminTierFixedOpenCost(row);
  const concessionItems = buildConcessionItems(
    entryPrice,
    stopLoss,
    null,
    decimalPlaces,
    tierAssistRates,
    false,
    { fixedTierOpenCost: tierOpenCost },
  );
  const allowedRates = getConfiguredDisplayRates(tierAssistRates);
  const concessions = applyAdminFixedTierQuantities(concessionItems, stopLoss, {
    fixedTierOpenCost: tierOpenCost,
  }).filter((item) => (
    allowedRates.some((rate) => Math.abs(Number(item.rate) - rate) < 1e-9)
  ));
  return {
    side,
    concessions,
    takeProfitLabel: takeProfit != null
      ? formatTrimmedFixedDecimals(takeProfit, decimalPlaces)
      : '—',
    stopLabel: formatTrimmedFixedDecimals(stopLoss, decimalPlaces),
  };
}

function getCounterTrendRateRows() {
  const rows = [];
  const entrySet = new Set(COUNTER_TREND_ENTRY_MULTIPLES);
  for (let i = 0; i < COUNTER_TREND_BASE_MULTIPLES.length; i += 1) {
    const rate = COUNTER_TREND_BASE_MULTIPLES[i];
    if (i > 0) {
      const prev = COUNTER_TREND_BASE_MULTIPLES[i - 1];
      // 1R / 2R / 3R / 5R 之间不插中间值
      const skipMid = entrySet.has(prev) && entrySet.has(rate);
      if (!skipMid) {
        rows.push({ rate: (prev + rate) / 2, isMidpoint: true });
      }
    }
    rows.push({ rate, isMidpoint: false });
  }
  return rows;
}

/**
 * 反趋势策略：以原策略 R 倍数推算挂单价。
 * 档位 1/2/3/5R 与 10R 仅展示价格；5R–10R 插入中间值 7.5R（默认折叠，展开可见）；末行 S = 原开仓价。
 * 时间范围接在原策略结束后再排 9 个周期。
 */
function buildCounterTrendConcessions(row) {
  const entryPrice = toNumber(row?.entryPrice);
  const stopLoss = toNumber(row?.stopLossPrice);
  if (entryPrice == null || stopLoss == null || entryPrice === stopLoss) {
    return { items: [], stopLoss: null, refTakeProfit: null };
  }

  const decimalPlaces = getAdminPriceDecimalPlacesFromRow(row);
  const counterStop = calcTakeProfit(entryPrice, stopLoss, COUNTER_TREND_STOP_MULTIPLE);
  if (counterStop == null) {
    return { items: [], stopLoss: null, refTakeProfit: null };
  }

  const refTakeProfit = formatTrimmedFixedDecimals(entryPrice, decimalPlaces);
  const items = [];
  for (const { rate: multiple, isMidpoint } of getCounterTrendRateRows()) {
    const price = calcTakeProfit(entryPrice, stopLoss, multiple);
    if (price == null) continue;
    if (!isMidpoint && COUNTER_TREND_ENTRY_MULTIPLES.includes(multiple) && price === counterStop) continue;
    items.push({
      rate: multiple,
      display: true,
      hideQuantity: true,
      showSideActions: true,
      isMidpoint,
      price: formatTrimmedFixedDecimals(price, decimalPlaces),
      quantity: '',
    });
  }
  // 1R 下方：S = 原开仓价（原「止盈」展示值）
  items.push({
    rate: 0,
    rateLabel: 'S',
    display: true,
    hideQuantity: true,
    showSideActions: true,
    price: refTakeProfit,
    quantity: '',
  });
  return {
    items,
    stopLoss: formatTrimmedFixedDecimals(counterStop, decimalPlaces),
    refTakeProfit,
  };
}

function getCounterTrendTimeRange(row) {
  const unitMin = Number(row?.timeframeMinutes) > 0
    ? Number(row.timeframeMinutes)
    : getTimeframeMinutes(row?.timeframe);
  const spanMs = unitMin * getStrategyDurationPeriods(null, row?.timeframe) * 60 * 1000;
  const originalEnd = getStrategyEndAt(row);
  const originalStart = getStrategyStartAt(row);
  const startAt = originalEnd
    || (originalStart ? new Date(originalStart.getTime() + spanMs) : null);
  if (!startAt) return { startAt: null, endAt: null };
  return {
    startAt,
    endAt: new Date(startAt.getTime() + spanMs),
  };
}

function canShowCounterTrend(row) {
  if (getAdminStrategyTypeInfo(row).type !== 'trend') return false;
  const entryPrice = toNumber(row?.entryPrice);
  const stopLoss = toNumber(row?.stopLossPrice);
  if (entryPrice == null || stopLoss == null || entryPrice === stopLoss) return false;
  const counterStop = calcTakeProfit(entryPrice, stopLoss, COUNTER_TREND_STOP_MULTIPLE);
  return counterStop != null;
}

function getStrategyNameKey(name) {
  return formatStrategyCardTitle(name);
}

function isDemoStrategyName(name) {
  return getStrategyNameKey(name) === DEMO_STRATEGY_NAME;
}

function isDemoStrategy(row) {
  return isDemoStrategyName(row?.strategyName ?? row?.strategy_name);
}

function findRelatedTrendRow(row) {
  const key = getStrategyNameKey(row?.strategyName);
  if (!key || key === '未命名') return null;
  const selfId = String(row?.id ?? '').trim();
  const rows = Array.isArray(latestAdminRows) ? latestAdminRows : [];
  return rows.find((item) => {
    if (!item || String(item?.id ?? '').trim() === selfId) return false;
    if (getStrategyNameKey(item?.strategyName) !== key) return false;
    return getAdminStrategyTypeInfo(item).type === 'trend';
  }) || null;
}

/** 修改入口：仅趋势立项可直接编辑 */
function resolveEditableStrategyRow(row) {
  if (!row) return null;
  const type = getAdminStrategyTypeInfo(row).type;
  if (type === 'trend') return row;
  return findRelatedTrendRow(row);
}

function findRelatedTierAssistRow(row) {
  const key = getStrategyNameKey(row?.strategyName);
  if (!key || key === '未命名') return null;
  const selfId = String(row?.id ?? '').trim();
  const rows = Array.isArray(latestAdminRows) ? latestAdminRows : [];
  return rows.find((item) => {
    if (!item || String(item?.id ?? '').trim() === selfId) return false;
    if (getStrategyNameKey(item?.strategyName) !== key) return false;
    return getAdminStrategyTypeInfo(item).type === 'tier_assist';
  }) || null;
}

function getTierAssistSourceRate(row) {
  const fromState = Number(normalizeViewState(row?.viewState).sourceRate);
  if (Number.isFinite(fromState)) return fromState;
  const desc = String(row?.description ?? '');
  const matched = desc.match(/来源\s*(\d+(?:\.\d+)?)R/i);
  if (!matched) return null;
  const rate = Number(matched[1]);
  return Number.isFinite(rate) ? rate : null;
}

/** 去掉趋势辅助自动写入的「趋势辅助·做多/做空；来源 xR」前缀 */
function stripTierAssistMetaDescription(description) {
  return String(description ?? '')
    .replace(/^趋势辅助·(?:做多|做空)(?:；\s*来源\s*\d+(?:\.\d+)?R)?；?/i, '')
    .trim();
}

function isCounterTrendItemCurrentTierAssist(item, parentRow) {
  if (!item || !parentRow) return false;
  const assist = findRelatedTierAssistRow(parentRow);
  if (!assist) return false;

  const entry = toNumber(assist?.inputPrice ?? assist?.entryPrice);
  const price = toNumber(item?.price);
  if (entry != null && price != null) {
    const eps = Math.max(Math.abs(entry) * 1e-6, 1e-6);
    if (Math.abs(entry - price) <= eps) return true;
  }

  const sourceRate = getTierAssistSourceRate(assist);
  const itemRate = Number(item?.rate);
  return sourceRate != null
    && Number.isFinite(itemRate)
    && Math.abs(sourceRate - itemRate) < 1e-9;
}

function getSelectedConcessionFromRow(row) {
  const raw = normalizeViewState(row?.viewState).selectedConcession;
  if (!raw || typeof raw !== 'object') return null;
  const rate = Number(raw.rate);
  const price = toNumber(raw.price);
  if (!Number.isFinite(rate) && price == null) return null;
  return {
    rate: Number.isFinite(rate) ? rate : null,
    price,
  };
}

function isConcessionItemSelected(item, row) {
  if (!item || item.isMidpoint) return false;
  const selected = getSelectedConcessionFromRow(row);
  if (!selected) return false;
  const itemRate = Number(item?.rate);
  if (selected.rate != null && Number.isFinite(itemRate) && Math.abs(itemRate - selected.rate) < 1e-9) {
    return true;
  }
  const itemPrice = toNumber(item?.price);
  return selected.price != null && itemPrice != null && itemPrice === selected.price;
}

function isAdminConcessionCurrentItem(item, row) {
  // 趋势力预测：选中态跟随已创建的趋势辅助档位；趋势立项不再做闪耀高亮
  if (isAdminCounterTrendView(row)) {
    return isCounterTrendItemCurrentTierAssist(item, row);
  }
  return false;
}

async function setSelectedConcession(strategyId, row, nextSelection) {
  const id = String(strategyId ?? '').trim();
  if (!id || !row) return false;
  const prevViewState = normalizeViewState(row?.viewState);
  const nextViewState = { ...prevViewState };
  if (nextSelection) {
    nextViewState.selectedConcession = {
      rate: nextSelection.rate,
      price: nextSelection.price,
    };
  } else {
    delete nextViewState.selectedConcession;
  }
  latestAdminRows = latestAdminRows.map((item) => (
    String(item?.id ?? '').trim() === id
      ? { ...item, viewState: nextViewState }
      : item
  ));
  renderAdminListItems();
  try {
    await updateStrategyView(id, { viewMode: row?.viewMode, viewState: nextViewState });
    return true;
  } catch (err) {
    console.error('[concession-select]', err);
    latestAdminRows = latestAdminRows.map((item) => (
      String(item?.id ?? '').trim() === id
        ? { ...item, viewState: prevViewState }
        : item
    ));
    renderAdminListItems();
    showToast('选中失败');
    return false;
  }
}

function calcAssistTierPrice(from, to, ratio, decimalPlaces) {
  if (!Number.isFinite(from) || !Number.isFinite(to) || !Number.isFinite(ratio)) return null;
  const price = from + (to - from) * ratio;
  if (!Number.isFinite(price)) return null;
  return Number(formatFixedDecimals(price, decimalPlaces));
}

function buildAssistConcessionItems(from, to, openCostTotal, decimalPlaces, fixedTierOpenCost = null, stopPrice = null) {
  if (
    from == null
    || to == null
    || from === to
    || !hasAdminTierCostBudget(openCostTotal, fixedTierOpenCost)
  ) {
    return [];
  }
  const overrideStop = toNumber(stopPrice);
  const stop = overrideStop != null ? overrideStop : from;
  const minFundedShare = getMinFundedTierCostShare(ASSIST_TIER_RATIOS);
  const items = [];
  const rawQtys = [];
  for (const rateConfig of ASSIST_TIER_RATIOS) {
    const { rate, costShare, reuseMinTierCost } = normalizeConcessionRateConfig(rateConfig);
    const price = calcAssistTierPrice(from, to, rate, decimalPlaces);
    if (price == null || !(price > 0) || price === stop) continue;
    const share = reuseMinTierCost
      ? minFundedShare
      : (costShare != null ? costShare : null);
    const tierOpenCost = share != null && share > 0
      ? resolveTierOpenCost(openCostTotal, share, fixedTierOpenCost)
      : null;
    const qty = tierOpenCost != null ? calcQuantityByRisk(tierOpenCost, price, stop) : null;
    if (share != null && share > 0 && (qty == null || !(qty > 0))) continue;
    const item = {
      rate,
      display: true,
      price: formatTrimmedFixedDecimals(price, decimalPlaces),
      quantity: '',
    };
    if (reuseMinTierCost) item.reuseMinTierCost = true;
    items.push(item);
    rawQtys.push(qty != null && qty > 0 ? qty : 0);
  }
  const decimals = getQuantityDecimalsFromDataset(rawQtys);
  return items.map((item, index) => ({
    ...item,
    quantity: formatQuantity(rawQtys[index], decimals),
  }));
}

function buildAssistConcessionsFromRow(row) {
  const from = toNumber(row?.inputPrice ?? row?.stopLossPrice);
  const to = toNumber(row?.inputStopLoss);
  const decimalPlaces = Math.max(3, getAdminPriceDecimalPlacesFromRow(row));
  return buildAssistConcessionItems(from, to, null, decimalPlaces, getAssistDisplayTierOpenCost(row));
}

function getTrendCorePrice(row) {
  return toNumber(row?.inputPrice ?? row?.entryPrice);
}

function getTrendStopPrice(row) {
  return toNumber(row?.stopLossPrice ?? row?.inputStopLoss);
}

function canShowPlanOrder(row) {
  if (getAdminStrategyTypeInfo(row).type !== 'trend') return false;
  const core = getTrendCorePrice(row);
  const stop = getTrendStopPrice(row);
  return core != null && stop != null && core !== stop;
}

function isAdminPlanOrderView(row) {
  return canShowPlanOrder(row)
    && normalizeViewState(row?.viewState).adminPlanOrder === true;
}

function withAdminPlanOrderFlag(viewState, enabled) {
  const next = { ...normalizeViewState(viewState) };
  if (enabled) next.adminPlanOrder = true;
  else delete next.adminPlanOrder;
  return next;
}

function isAdminCounterTrendView(row) {
  return ADMIN_COUNTER_TREND_MODE_ENABLED
    && !isAdminPlanOrderView(row)
    && canShowCounterTrend(row)
    && normalizeStrategyViewMode(row?.viewMode) === STRATEGY_VIEW_MODE_COUNTER;
}

function isAdminTierAssistView(_row) {
  return false;
}

function getAdminDisplayViewMode(row) {
  if (isAdminCounterTrendView(row)) return STRATEGY_VIEW_MODE_COUNTER;
  return STRATEGY_VIEW_MODE_TREND;
}

function coerceSupportedViewMode(value) {
  return normalizeStrategyViewMode(value) === STRATEGY_VIEW_MODE_COUNTER
    ? STRATEGY_VIEW_MODE_COUNTER
    : STRATEGY_VIEW_MODE_TREND;
}

function isStandaloneTierAssistRow(row) {
  return getAdminStrategyTypeInfo(row).type === 'tier_assist';
}

function getAdminVisibleRows(rows = latestAdminRows) {
  const list = Array.isArray(rows) ? rows : [];
  // 趋势立项 / 趋势辅助各自成卡；顺势而为不出现在列表
  return list.filter((row) => {
    const type = getAdminStrategyTypeInfo(row).type;
    return type === 'trend' || type === 'tier_assist';
  });
}

/** 趋势辅助紧挨同名原订单；每个原订单最多保留一张辅助单 */
function arrangeLinkedTierAssistRows(rows) {
  const list = Array.isArray(rows) ? rows.slice() : [];
  if (!list.length) return list;
  const assistsByKey = new Map();
  const primaries = [];
  for (const row of list) {
    if (getAdminStrategyTypeInfo(row).type === 'tier_assist') {
      const key = getStrategyNameKey(row?.strategyName);
      if (!key || key === '未命名') {
        primaries.push(row);
        continue;
      }
      if (!assistsByKey.has(key)) assistsByKey.set(key, []);
      assistsByKey.get(key).push(row);
      continue;
    }
    primaries.push(row);
  }
  const result = [];
  const usedKeys = new Set();
  for (const row of primaries) {
    result.push(row);
    if (getAdminStrategyTypeInfo(row).type !== 'trend') continue;
    const key = getStrategyNameKey(row?.strategyName);
    if (!key || key === '未命名' || !assistsByKey.has(key)) continue;
    result.push(...assistsByKey.get(key));
    usedKeys.add(key);
  }
  for (const [key, assists] of assistsByKey) {
    if (!usedKeys.has(key)) result.push(...assists);
  }
  return result;
}

async function setAdminStrategyViewMode(strategyId, row, nextViewMode, extra = {}) {
  const id = String(strategyId ?? '').trim();
  const requested = String(nextViewMode ?? '').trim();
  const nextIsPlan = requested === STRATEGY_VIEW_MODE_PLAN;
  const nextMode = nextIsPlan ? STRATEGY_VIEW_MODE_TREND : coerceSupportedViewMode(nextViewMode);
  if (!id || updatingAdminViewModeIds.has(id)) return false;
  if (normalizeStrategyViewMode(nextViewMode) === STRATEGY_VIEW_MODE_TIER_ASSIST) {
    return false;
  }
  if (nextIsPlan && !canShowPlanOrder(row)) {
    showToast('当前单据无法切换计划委托');
    return false;
  }
  if (nextMode === STRATEGY_VIEW_MODE_COUNTER && (!ADMIN_COUNTER_TREND_MODE_ENABLED || !canShowCounterTrend(row))) {
    showToast('当前单据无法切换趋势力预测');
    return false;
  }
  const prevViewMode = normalizeStrategyViewMode(row?.viewMode);
  const prevViewState = normalizeViewState(row?.viewState);
  const baseViewState = extra.viewState !== undefined
    ? normalizeViewState(extra.viewState)
    : prevViewState;
  const nextViewState = withAdminPlanOrderFlag(baseViewState, nextIsPlan);
  const viewStateChanged = JSON.stringify(nextViewState) !== JSON.stringify(prevViewState);
  if (prevViewMode === nextMode && !viewStateChanged) return true;

  updatingAdminViewModeIds.add(id);
  latestAdminRows = latestAdminRows.map((item) => (
    String(item?.id ?? '').trim() === id
      ? { ...item, viewMode: nextMode, viewState: nextViewState }
      : item
  ));
  renderAdminListItems();
  let ok = true;
  try {
    const patch = { viewMode: nextMode };
    if (viewStateChanged || extra.viewState !== undefined || nextIsPlan || prevViewState.adminPlanOrder === true) {
      patch.viewState = nextViewState;
    }
    await updateStrategyView(id, patch);
  } catch (err) {
    ok = false;
    console.error('[admin-view-mode-sync]', err);
    latestAdminRows = latestAdminRows.map((item) => (
      String(item?.id ?? '').trim() === id
        ? { ...item, viewMode: prevViewMode, viewState: prevViewState }
        : item
    ));
    showToast('视图切换失败，请先执行 supabase.sql');
  } finally {
    updatingAdminViewModeIds.delete(id);
    renderAdminListItems();
  }
  return ok;
}

const SUPABASE_URL = 'https://rxggjijrfafcrmtkqkuv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_8B1PLTeHhtPou4lPt9cl6w_O2hipMVY';
const AUTH_STORAGE_KEY = 'ok_supabase_session';
const AUTH_REFRESH_LEAD_MS = 10 * 60 * 1000;
const AUTH_ACCESS_TOKEN_SKEW_MS = 2 * 60 * 1000;
const LOGIN_EMAIL_SUFFIX = '@ok.local';
/** 游客账号：仅可访问后台管理页（只读） */
const GUEST_LOGIN_ACCOUNTS = new Set(['youke']);
const AUTH_ENDPOINT = `${SUPABASE_URL}/auth/v1/token`;
const STRATEGIES_ENDPOINT = `${SUPABASE_URL}/rest/v1/strategies`;
const STRATEGY_STATS_ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/get_strategy_stats`;
const RECENT_10_STATS_ENDPOINT = `${SUPABASE_URL}/rest/v1/rpc/get_recent_10_stats`;
const OBSERVATIONS_ENDPOINT = `${SUPABASE_URL}/rest/v1/observation_records`;
const SETTINGS_ENDPOINT = `${SUPABASE_URL}/rest/v1/app_settings`;
const APP_SETTINGS_ID = 'default';
const STRATEGY_GRADE_PREMIUM = '优质';
const STRATEGY_GRADE_NORMAL = '普通';
function getStrategyGradeFromOpenCost(openCost, openCostTotal, tierCount = DEFAULT_TIER_COUNT) {
  const total = openCostTotal != null
    ? Number(openCostTotal)
    : Math.round(Number(openCost) * tierCount);
  if (OPEN_COST_TOTAL_PREMIUM_LEVELS.includes(total)) return STRATEGY_GRADE_PREMIUM;
  if (Number(openCost) === 150) return STRATEGY_GRADE_PREMIUM;
  return STRATEGY_GRADE_NORMAL;
}

function normalizeStrategyGrade(grade) {
  const raw = String(grade ?? '').trim();
  if (raw === STRATEGY_GRADE_PREMIUM) return STRATEGY_GRADE_PREMIUM;
  return STRATEGY_GRADE_NORMAL;
}

const SAVE_LOG_PREFIX = '[strategy-save]';
const METHODOLOGY_SECTIONS = [
  {
    title: '大道至简',
    items: [
      '严格模式',
      '一次性策略',
      '轻仓保底',
      '确认加仓',
      '止损反开',
      '形态破坏就走',
      '生命周期：主线（包括止损反开）、主线结束（时间空间形态满足止盈反开）、反向止盈结束',
    ],
  },
  {
    title: '理论储备',
    items: [
      '所有问题都可以被解决。',
      '预测行情是赌博，执行计划是交易。（观测和分析都没有意义，只有执行才有意义）',
      '踏空莫强行，永远不缺下一个机会。',
      '放弃是一种艺术，妥协是弱者思维。',
      '严格模式：标准信号，一次性策略，不反向开单，止盈结束，过程不操作，不赚零花钱。',
      '失败就减仓重来。',
      '防御性做单：一次性策略、开单带止盈、不反向开单、时间限制、已结束加拐点保守离场',
      '孤独是最大的心病。',
      '机会是等出来的。最好的机会形态是震荡+假信号确认，其他都是小打小闹',
      '轻仓试探，二次确认再重仓出击',
      '分析因素：形态，时间，空间，止盈(阻力位/支撑位），止损。',
      '形态第一，空间第二，时间参考(形态要严，时间可以宽），止盈支撑。',
      '震荡(＜1）＋假信号确认＝趋势99%确定（双倍开单）',
      '震荡(＜1）＋止损 = 下一次',
      '指标：ma7/25 ema21。',
      '信号：三线齐飞',
      '趋势的反向不一定是反向的趋势，关键在于形态和支撑。',
      '纪律性第一，降低标准会放大风险。焦虑和冲动是最大的敌人。',
      '一次性策略，止盈提醒(市价0.01）。实现的后续不可预测。',
      '止损固定，止盈两种情况，空间止盈2.5R（止盈大）/时间止盈12h。',
      '平常心，期待值不要太高。对自己宽容点，赢的执念是心魔。',
      '98%的等待时间和2%的有效决策，这是正确的节奏。',
      '交易要降低频率，减少观测。持仓不观测，观测会塌陷。',
      '长期主义，按月结算。单次的盈亏不代表最终的结果。',
      '风控第一，仓位管理是生存的根本。',
      '用最末尾的交叉口作为核心点位。',
      '前因后果，主浪余波。',
      '资本的原始积累，后期会越来越容易。',
      '起点是三线齐飞形态，重点是止盈大。',
      '碰到标准信号按计划仓位执行，不加大仓位（回测优势偏薄）；失败反开回测亏损，暂不采用。',
      '奇思妙想不可靠，所有的非严格策略都是无用功。',
      '要有两天开一单的心理准备。',
      '酝酿久了，必出大行情。只做趋势大单，不做偷鸡小单。',
      '必出结果：止盈，止损，交叉。',
      '严格模式＋止损反开：回测未验证（失败反开全年 -12.9R），暂不采用。严格模式加开单限制后胜率约56%，靠盈亏比盈利。',
      '操作建议：以日线方向为准，不要求4h一致；起点到止损空间 ≥0.7%；连续亏损3单时重新分析调整交易系统。',
      '空间是盈利的关键：空间 <0.7% 的信号扣掉手续费没有优势，宁可不开。',
    ],
  },
  {
    title: '执行手册：规则',
    items: [
      '顺势而为',
      '三线齐飞',
      '形态＞时间＞空间',
      '只做常规，看以太做其他',
      '到时间操作(撤挂单，止盈，形态坚持)',
      '普适性',
      '在限定的时间空间形态下速战速决，延续不可控。',
      '前期次顶峰，后期少操作',
      '热度榜和星球需要关注，保持最佳节奏',
      '开始挂单，到点撤单，不需要手动操作',
      '实际最佳仓位是10%，超过10%就是贪婪，低于10%就是恐惧',
      '长期主义，渐进增长。螺旋上升已证明不可用',
      '每次1-2个单，太多控制不了。',
      '不回撤就是最快的前进',
      '不要拘泥于自选币种，同时期的选择形态最佳的、交易量最大的',
      '最佳介入机会是第3至第5',
      '本金渐进增强，3连升级',
      '一次性策略，已完成的不再关注（放弃的艺术：已成交的挂单、趋势力实现止盈的不再关注）',
      '主要关注ETH,每天大概3次机会，保持良好的节奏。8/16/24点附近，前后2小时',
      '最重要的是根据操作准则，该坚持的坚持，该放弃的放弃,该原地止损的就原地止损。短线只需要1个15分钟线就能改变一切',
      '等价交易胜率最大，不贪图额外收益',
      '把握节奏，放大止损，最小收益，严格操作。',
      '解决输多赢少问题：档位二合一，视情况转换。两极划线辅助观测。',
    ],
  },
  {
    title: '执行手册：信念',
    items: [
      '没输就能赢，没有触发止损就还有机会（哪怕就差1%也没有关系）',
      '最小收益绝对行',
      '接受有效止损，不接受无效放弃',
      '落子无悔不回收，堵上一切才能取胜',
      '98%的手动干预都是错的，自动成交是对的',
      '扛不住过程的曲折就改为绝不回收，绝不二次进场',
      '绝不改变，绝不手动止损。唯一需要操作的是手动撤单。',
      '目前的方案综合来说已经是最好的了，基本没有可以改进的地方了。不需要再优化了，只需要贯彻执行。',
      '手动操作缺乏信念，破坏了计划的完整性',
      '每个月赚的钱够用了，多想想自己想要什么。合约不需要太多时间，step是5小时左右，保持节奏',
    ],
  },
  {
    title: '执行手册：分仓',
    items: [
      '趋势力大：20%',
      '趋势力小：-20%',
      '趋势力中：00%',
    ],
  },
  {
    title: '执行手册：特点',
    items: [
      '机会很多',
      '时间很快',
      '空间很小',
      '胜率过半',
      '第一时间、一次性策略、必然结果（回测胜率约56%，靠止盈大的盈亏比盈利）',
      '分析无用，本质上是高概率重复性操作。',
      '难度越大，后期盈利越大。难度越小，前期越要止盈',
    ],
  },
  {
    title: '核心',
    items: [
      '右侧交易，趋势立项。风控第一，收益第二，策略唯一。',
      '确定性第一，风险第二，盈亏比第三。做胜率最高的选择，不做盈利最大的选择。',
      '挂单交易。能成交就做，不能成交就算了，机会不止一个。',
      '没有体系结论就不操作。没有明确信号时，不操作就是最好的操作。',
      '趋势明确就跟随，趋势模糊就放弃',
      '正确会赢，不准确会浮亏。追求正确不准确。',
      '右侧交易的真谛：日线方向不变就跟随（EMA21在MA25同侧），日线逆反之后放弃，寻找新的机会。4h逆反只作参考',
      '认准趋势，看大做小，巧用回调。',
      '时间维度比空间维度更重要。',
      '增大收益，必然伴随着放大风险，反之亦然。',
      '在对错结果确认之前，选择浮盈离场是可取的，浮亏离场是无效磨损。',
      '降低难度和期待值，止盈止损空间同步。每天赚几十刀就胜过上班了。单次亏损不超过100刀心里无压力。',
      '做单空间不能太小，否则无法覆盖手续费。',
      '一次只做一个单子，不要同时做多个单子。开单之前就想好是哪个阶段，想清楚全部的结果，做好两手准备。',
      '只做正向，不做反向。趋势的反向并不是反向的机会，风险很大（插针夸张难以预料）。',
      '去捡钱吧，不必做高风险操作。',
      '先活下去，然后再考虑破局。',
      '按月计算，上不上班都不影响收入过万',
      '彻底放松，灵感就会涌现。',
      '只赚自己认知内的钱，不赚自己认知外的钱。',
      '只做右侧正向趋势，一种方法做到极致。',
      '其他想法是路线错误，精力有限顾此失彼。',
      '趋势不够明确才有可能插针。',
      '趋势十分明确需要提前预判。（时间9，止损前峰值插针）',
      '要么大趋势机会，要么小趋势机会。不可能没有机会。',
      '根据形态和生命周期理论，观测和计算出核心点位和止损点位，并以此为依据进行布局，分批挂单兼容让利和插针。在限定的时间和空间取得最佳的结果。',
      '最好的仓位管理是2/5。',
      '找到规则的起点，以此构建完整的生命周期，长期全程跟踪不间断。',
      '历史数据很有用，不要再删除了。',
      '机会范围已经很广了，再扩展只会适得其反。',
      '坦然允许3天没有机会，要有这样的心理准备',
      '开单只看日线方向和空间',
      '重要的是相信的力量',
      '连续亏损3单，重新分析调整交易系统',
      '大趋势参考(4h/1d)，小趋势切入(15m)，三线统一齐飞就是机会',
      '选择标的方向要保持与大盘方向一致,反向会显得无力',
      '等待就是最快的前行',
      '正确方向上的真信号，最小止盈积累本金。不猜顶底，幅度大就等待反转。',
      '黄线为基准，提前准备数据',
      '不期待单边大行情，全作为震荡小行情，赚有限利润（现实点）',
      '同质化行情，只选择交易量最大的标的',
      '顺势多震荡，背离出单边（启动之前会酝酿洗盘）',
      '机会太多不是好事，证明找错了方法',
      '殊途同归，又拐回来了。15分钟和4h是同样的方法，不同的维度。',
      '单纯迷恋15分钟短线是路线错误：没有日线方向的15分钟短线无法持续盈利（回测：不看日线亏损扩大3~4倍；再要求4h一致反而更差）。',
      '严进宽出，选择门槛严格一点。插针/陷阱/背离/通宵/挂不上都是很好的理由。太简单了反而不太正常。',
      '形态>时间>空间',
      '只有真的不在乎才能拿的住',
      '顺序：黄红-白红-白黄（主要看黄红线趋势）',
      '4小时初期的8小时连续性',
      '三线齐飞简化是黄红线',
      '一旦方法论跑通，盈利将是指数级的，哪怕是10刀本金也足够了。在此之前不必着急。',
      '核心思想是：短线趋势形成与背离回归。',
      '需要无视错误信号。（后来的错误信号并不能覆盖前置正确信号）',
      '开单以后，理智就已经下线了。没必要再思考和调整了。',
      '缺乏信念，投降输一半。不用尽全力是无法轻易取得胜利的。',
      '指数升级指南：一次一个，连续3个成功则升级。失败则继续调整。进可攻退可守。',
      '无视过程的曲折性，只看结果的必然性。没输就是赢，拿到大结果。',
      '能否重复操作的指标：形态/时间/空间三占其二'
    ],
  },
  {
    title: '排除法',
    items: [
      '趋势方向不一致不做',
      '与大盘方向相反也不做（非常规很不稳）',
      '趋势未形成不做（前3个不稳,3-5最佳）',
      '未回调不做（错过可以接受，不能亏损）',
      '时间20个单位以外不做（太久远了）',
      '已结束的不做，没结束的不改。自动操作已经证明是最好的操作。',
      '趋势力决策：挂3赢1，挂1赢3',
    ],
  },
  {
    title: '思考点',
    items: [
      '形态/时间/空间==>正式操作，严格限制',
      '三线齐飞（尾线计时） 大中小趋势一致',
      '有效止损/最小止盈',
    ],
  },
  {
    title: '正确不准确的解决方案',
    items: [
      '降低仓位',
      '降低期待值',
      '主动设计浪费空间（让渡让位让利）',
      '全流程自动化，杜绝主观干预',
      '严进宽出，很难会输',
      '258数值定位可以占据一定的空间优势',
      '先来一单试一下盘感',
      'eth更容易结合258点位辅助分析',
      '只赚有限利润（110%已经是最小单位盈利）',
      '反向需要证据，正向只需要时间。',
      '不要急，等时间空间信号。',
      '固定+自由，解决纠结心态',
      '决定好了就不要后悔',
      '无序震荡不操作，只看关键值'
    ],
  },
  {
    title: '失败（错过）原因统计',
    items: [
      'btc/平台币不准确（meme最好也别碰）',
      '凌晨4点容易逆反',
      '错过以后心理上找补瞎操作',
      '明知道是高危操作还不放手',
      '在过程中迷失，然后选择浮亏结束',
      '时间明显不够，只能草草结束',
      '关键时间8点和16点没有提前准备',
      '趋势模糊地带操作，分不清趋势方向，也就无法坚持，在试错中损失本金',
      '大小趋势方向不一致，力量矛盾冲突',
      '以前赢是因为三时间维度方向一致，输是因为有冲突',
      '后知后觉已经晚了，节奏感全乱',
      '行情连续性太差，合二为一了',
      '行情同质化严重，不可同时开单，一次只能一个',
      '6月份和8月份依靠4小时趋势赢得了胜利，后续由于机会变少路线错误导致了亏损',
      '自动成交4小时内只开单不调整，拥有被杀的觉悟才有资格开枪。(不敢开枪瞎举什么)',
      '80%的调整都是在摧毁最初正确的选择',
      '在没行情的时候浪费了本金，行情出现了又丧失机会',
      '价格太大的手续费太高，价格太小的磨损太高（止盈止损空间不宜太小）',
      '太焦虑就会冒进，太迫切想要速胜反而错过了应该把握住的机会。从现在开始也不晚。',
      '直面踏空是终身的课题,不怕等不到，就怕不标准提前进。',
    ],
  },
  {
    title: '三阶段模型',
    items: [
      '最稳：趋势起点。4h/8h趋势跟随。',
      '最快：趋势中期。时间已完成空间未完成。==>15分钟短线预设，止损前高，止盈新10。', 
      '最险：趋势后期。时间空间皆完成，关键位置反弹 xxx',
      '趋势＋调整＋有效时间＝=> 生命周期理论三阶段因素', 
      '判断：日线定方向（4h仅作参考），15m三线齐飞入场。看大做小。时间空间结合。生命周期三阶段。',
      '操作：插针止损。止损前单位极限值。时间空间参考。追求正确不准确。多选择分仓3-5。',
      '时间：好好休息不做过夜单。',
    ],
  },
  {
    title: '操作策略',
    items: [
      '前期：有利润保守止盈，小额积累实现本金增长。（稳健且实际，已经过实践验证）',
      '中期：时间空间指导，整体战略上可以实现收益最大化。',
      '后期：结果二元论，单次可能失败，总体收益很大且省事。',
      '绝对安全感+种类不限+一次一个+时间复利（可以踏空，不能冒险）',
      '等趋势稳定（前3个），再等回调，接近完美',
      '顺势前10-20-30单位大中小趋势力',
      '排除掉全部的干扰，只选择唯一的切入点并做到极致'
    ],
  },
  {
    title: '操作手册',
    items: [
      '规矩要立住',
      '一次一个，专精最佳（行情同质化）',
      '大中小三线一致',
      '金十银九（判断止损可行性，空间太小可能无法覆盖手续费）',
      '正向只需要找到有效止损，反向需要确切证据。',
      '严格执行，不怕失败（盈利覆盖亏损，实现做的越多对的越多。）',
      '自动成交绝不干预，手动操作十次九错，且操作成本很大',
      '成功和失败都有预案，只需要勇气和坚持。',
      '为了战略上的最终胜利，必须允许战术上的偶尔牺牲。',
      '必须赶在ai量化磨平价差之前实现个人目标',
      '不跨线止盈，能走就走不等下一个单位',
      '2个固定挂单位置，金九银十反弹点和三线交叉起点'
    ],
  },
  {
    title: '1、操作守则',
    items: [
      '不加仓，不减仓，不改变。',
      '有利润随意出，浮亏扛到底。',
      '时间和空间指标重合是信号。',
      '不要定不切实际的目标。目标越大，难度越大。目标越小，赚的越快。',
      '4小时/8小时关键时间必须停下一切专注行情。',
    ],
  },
  {
    title: '2、核心理念',
    items: [
      '右侧交易，趋势立项。风控第一，收益第二，策略唯一。',
      '确定性第一，风险第二，盈亏比第三。做胜率最高的选择，不做盈利最大的选择。',
      '挂单交易。能成交就做，不能成交就算了，机会不止一个。',
      '没有体系结论就不操作。没有明确信号时，不操作就是最好的操作。',
      '行情很简单，复杂的是人心。在限定的范围内做正确的事。',
      '方法已经验证过，循环执行，不再改规则。等待就是最快的前行。',
    ],
  },
  {
    title: '3、选择标准',
    items: [
      '以1d方向为准（看EMA21与MA25交叉），不要求4h一致（全年回测：加4h一致收益反而更低）',
      '开单过滤：日线方向一致，空间 ≥0.7%',
      '刚反转的行情一般都不稳定：日线方向不一致就不开（回测：日线交叉后天数没有稳定规律，4h仅作参考）',
      '空间没溢出参考止盈',
      '做15分钟短线',
      '金九十银提前量（反）或三线齐飞起点（正）',
      '理想情况：日线稳住5以上且起点最好是前10单位（4h同向仅作参考）',
      '方法论不可能对全部行情适用，排除矛盾模糊时间段再进行操作(排除逆向前10，其他皆可)',
      '从龙头中择优，避免手续费磨损太多。（ETH是合约最好标的，研究透能解决全部问题）',
    ],
  },
  {
    title: '4、时间',
    items: [
      '1d是方向线',
      '4h是趋势线',
      '8h是规范线（最佳止损点）',
      '15m/1h是调整线（双十生命周期）'
    ],
  },
  {
    title: '5、仓位',
    items: [
      '计划是3个目标 × 3个档位。子弹集中在当时最优势的单子上，不摊薄，也不纠结利用率。',
      '三档挂单。只挂前一半优势单，劣势单最多用1个。',
      '单笔仓位不超过本金的10%。再大，心态会失衡，时间和空间就不起作用。',
      '单笔止损幅度不超过50%，止盈预期不超过一个数量级。',
      '开仓之后仓位固定：不补、不减、不滚。时间才是杠杆。',
    ],
  },
  {
    title: '7、模型',
    items: [
      '生命周期：趋势立项，到趋势力回调，再到调整等待，然后进入下一个周期。对不上这个过程，就不做。',
      '趋势立项前期挂单。拐点10用来避险和验证，验证之后再看回调。',
      '四种形态都用这一套看：趋势立项、反趋势、追涨杀跌、极限逼空。',
      '时间和空间一起走到10，才把行情看成单边。',
      '分析时对照大小周期、形态和数值、理论和实际、过程和结果。执行时不做波段。',
      '数据是用来帮助判断的，不是用来把自己困住。历史数据不要轻易删。',
      '咒语，验证，结局。',
    ],
  },
  {
    title: '8、基本定律',
    items: [
      '盈亏比和确定性互相排斥。确定性已经很高时，剩下的盈亏比往往不大。',
      '做多赢得多，做空盈利快。盈亏同源。日内30%基本是极限。',
      '以大博小。确定性永远排在第一位，以小博大经不起连续失误。',
      '顺境时不要张狂，逆境时不要焦虑。风险和收益一起看，赢的时候也留余地。',
      '见路不走，宽门不进，肥田不耕。',
      '一开始就要接受可能出现的全部结果。错过一些机会，说明风控在起作用。',
    ],
  },
  {
    title: '9、心态',
    items: [
      '长期计划不变：35岁之前退休。手头只盯当前这个小目标。',
      '没到100万都是欢乐豆。本金会剧烈波动，这是把风险限定之后的正常现象。',
      '走渐进，不走螺旋。先保证生存，再谈盈利。',
      '不后悔，不遗憾。钝感力，松弛感。心态不好就停下来，去场外。',
      '最危险的不是市场，是自己的心。真正的考验是关键位置还按不按规则做。',
      '恐惧和贪婪只靠规则约束。谨慎会少赚一点，但这是活着的代价。',
    ],
  },
  {
    title: '10、回归基本功',
    items: [
      '趋势跟随是唯一答案，寻找第二形态是路线错误。',
      '看1d定方向，15m找入场；4h/8h只作参考（回测：加4h一致收益更低，4h入场近四年打平）',
      '严守规则，不符合的找机会离场避险。',
      '已完成的不再关注，寻找新的机会',
      '不完美才是完美，见好就收是大智慧。',
      '多赚钱的核心是：多挂单，多浪费。',
      '大力出奇迹，只有最好的仓位才能重仓赚钱。',
      '信号的上下级别维度都具有参考价值。上级维度决定方向，下级维度决定避险。',
      '方法论没有问题，不要再犯路线错误，要在当前正确的路线上进行开发调整。',
      '合约是平衡的艺术。时间与空间，动能与阻力，让利与插针，概率与确定性。',
      '起步二三分流，挂单或追一小单。',
      '向死而生，生前不想身后事。',
      '过度观测有害，这是人性的弱点，使用定时闹钟解决。',
      '五挡挂单，三级分流。',
      '不猜，不看，不变。',
      '不追求最大利润，只追求合理利润。',
      '不在意一时得失，眼光放全局。',
      '准备的足够充分了，是时候开始行动了。',
      '正确认识浮亏：不浮亏就无法挂上单盈利。开始的浮亏是为了最终的盈利。',
      '没有规则才会迷茫，体系完善坚定执行。',
      '时间就是财富，只有先时间自由才有可能实现财务自由。',
    ],
  },
  {
    title: '11、深入理解：限定方向，时间，空间。',
    items: [
      '限定时间 未结束',
      '限定空间 未实现',
      '限定方向 只正向',
      '一次一个 不贪多',
    ],
  },
  {
    title: '12、难点在于',
    items: [
      '不给机会，挂不上单',
      '已经完成（3倍5倍都有可能）',
      '父子周期方向矛盾',
      '交易量萎缩不符合标准',
      '黑天鹅无法预测',
      '周期往复，需要永远维持理智和克制',
    ],
  },
  {
    title: '13、全自动操作的手动补充',
    items: [
      '开单：观测前2小时，一档都没成交就按20%档的数量市价进场，其余档位继续挂到12小时（回测有正贡献）。',
      '平单：成交满12小时无论盈亏都平仓，不根据8小时维度延迟（回测：延长持有时间结果不稳定，16小时反而更差）。',
    ],
  },
  {
    title: '14、时间空间组合',
    items: [
      '时间空间未完成 ==> 坚持等待',
      '时间完成+空间未完成 ==> 根据多维走势选择继续还是结束',
      '空间完成+时间未完成 ==> 观测选择新的支撑点',
      '时间空间都完成 ==> 做个反弹',
      '4h/8h：趋势参考，不作为开单条件',
      '15m/1h：事件预设+形态确认',
      '1d：方向指导，是开单前提（EMA21与MA25方向一致）',
    ],
  },
  {
    title: '实操中已验证策略可行性',
    items: [
      '1、右侧交易。\n右侧跟随，右侧延续，反向需要强证明（延续此前的方向，直到新的方向确认再改）。\n看日线做15分钟，4小时和1小时不具备参考价值。\n只验证了一种形态，其他的比如止盈反开未得到有效验证。',
      '2、仓位比例10%-5%。\n阶段性目标明确又保证了生存性。',
      '3、分仓三挡递减。\n余量就是心理优势，到时间止盈不亏，还可以分仓兼容恶意止损。',
      '4、空间止盈，时间兜底。\n综合看效果更好，需要强遵循。',
      '5、开单间隔10小时以上，10小时以内的算同一信号延续，止盈按后者保守止盈。',
      '6、只有很小比例情况是挂不上单，不值得为了兼容而调整档位。',
      '7、行情信号总是在人最不清醒的时候出现，所以无法临时决策，只能安计划执行。',
      '8、信号不好别开。\n一般都是诱惑的陷阱，炮灰进场以后，后续很快会出现真信号。',
      '9、其他未验证的策略很有诱惑性，但是未经验证，长期看综合结果一定不如空仓观望。\n要忍得住寂寞，场外做些有意义的事。',
      '10、信念来源于已验证过的可行性。',
      '11、同时使用限价委托、市价委托、计划委托三种模式应对不同的场景。',
      '12、时间空间已结束＋反向信号 这种可开单带个小尾巴保持连续节奏。',
      '13、把交易从预测分析改为数学统计。\n不预测行情。坚持到底＋有利润就出(利润容易就早出，困难就坚持）。',
    ],
  },
  {
    title: '理论胜率90%，实际执行特殊情况',
    items: [
      '1、短线恶意插针，中线形态不变。\n这时候需要半仓扛单或者短线先退出观测。',
      '2、形态很好突然变方向。\n消息面短期影响，止损反开空间更大。',
      '3、观测不准，信号不佳，时间间隔或者空间止损找的不对。这种算无效开单。',
      '4、空间未到目标止盈。时间结束需要尽快离场，否则风险特别大。可能是开口测量不准造成的，保住大头就好。',
      '5、不给回撤，挂不上单。没办法只能错过。',
    ],
  },
];

/** AI 分析：基于 OKX BTC-USDT 历史 K 线的回测结论，供后续分析参考 */
const AI_ANALYSIS_SECTIONS = [
  {
    title: '1、数据与口径',
    items: [
      '数据：OKX BTC-USDT-SWAP 永续合约 15分钟K线（2024-11 ~ 2026-12）、4小时K线（2022-08 ~ 2026-12），本地目录 ~/ok-data，运行 update_klines.py --inst BTC-USDT-SWAP 增量更新；回测时设 OK_INST=btc-usdt-swap。现货数据结论基本一致。',
      'R：单笔计划风险（三档全部成交后打到止损的亏损）。只成交部分档位时，实际风险小于 1R。',
      '手续费按单边 0.04% 计；同一根K线同时碰到止盈和止损，按止损计（保守）。',
      '回测是规则化的代理：12月实单中 27/32 单能对上信号，核心点位偏差中位数 0.06%。手动挑形态的实际效果通常更好，回测结果可视为下限。',
    ],
  },
  {
    title: '2、当前策略规则（回测依据）',
    items: [
      '入场周期：15分钟。日线定方向（EMA21 与 MA25 交叉），不管4小时方向。',
      '日线方向：EMA21 与 MA25 和开单方向一致。开单时自动评测，只提醒不拦截。',
      '时间间隔：与其他单据开始时间间隔 ≥10 小时。开单时自动评测，只提醒不拦截。',
      '开单环境暂不作为开单条件。',
      '信号：15分钟 MA7 / EMA21 / MA25 三线交叉同向。',
      '核心点位 = 三线均值；止损 = 前 25 根K线的高点（做空）/低点（做多）。',
      '三档挂单：20% / -20% / -50%，本金按 1/2、1/4、1/8 逐级递减，按风险计算数量。',
      '观测前 2 小时：一档都没成交时，按 20% 档的数量市价进场；其余档位继续挂到 12 小时。',
      '出场：止盈 / 止损 / 首笔成交满 12 小时，到点无论盈亏都平仓。不做反开。',
      '周期节点：单据有效期 12 小时（原 10 小时）。回测挂单有效期 10h→12h 几乎无差别（+34.2R → +33.7R）；但成交后提前到 10 小时平仓会降到 +30.8R，持有满 12 小时更好。',
      '开单过滤：空间（核心到止损）≥0.7%。',
      '现行口径：三档 20% / -20% / -50%，本金 1/2、1/4、1/8，止盈 2.5R 或 12 小时，保留日线方向、空间、10 小时开单间隔、市价兜底。开单环境暂不使用。连续亏损 3 单时提示重新分析调整交易系统。',
    ],
  },
  {
    title: '3、止盈大 vs 止盈小（2025 + 2026）',
    items: [
      '止盈大 2.5R：327 笔，胜率 51%，合计 +13.9R，最大回撤 -16.4R（2025 年 -4.3R，2026 年 +18.2R）。',
      '止盈小 1.5R：327 笔，胜率 53%，合计 -8.5R，最大回撤 -30.5R（2025 年 -18.8R，2026 年 +10.4R）。',
      '结论：止盈大更好。止盈小胜率只高 2%，但每次少赚 1R，总收益和回撤都更差。',
      '空间 ≥1.1%：止盈大 135 笔 +7.1R，止盈小 +4.3R。单数少了一半以上，总收益反而更低；加上开单限制后门槛 0.7% 仍最好。',
      '不加任何过滤：两年 830 笔 -128.0R。空间和频率过滤是盈利的前提。',
      '三种止盈方案（加四项开单限制）：只用时间止盈 12h（不挂止盈价）172 笔 +47.8R，回撤 -7.6R（2025 年 +14.4R，2026 年 +33.4R）；只用空间止盈 2.5R（最长 7 天）146 笔 +32.0R，回撤 -10.0R，2025 年 -1.5R；结合方案（2.5R 或 12h，现用）173 笔 +33.7R，回撤 -7.9R。',
      '时间止盈胜出的原因：结合方案到 2.5R 就平，截断了继续走的大单（平均盈利 +1.02R vs +1.25R）；只用空间止盈又拖太久，没到 2.5R 的单多数回落到止损。8h / 12h / 16h / 24h / 48h 各时长下，时间止盈都优于结合方案，两年分开看也成立；但具体时长的结果跳动大（12h、24h 高，16h、48h 低），不宜据此改时长。',
      '暂不改止盈，先在实单中观察：记录每单 12 小时到点时的浮盈，与 2.5R 止盈的结果对照。',
      '市价补单（前 2 小时未成交改市价）有正贡献：去掉后合计从 +13.9R 降到 +10.6R。',
    ],
  },
  {
    title: '4、关键规律',
    items: [
      '空间门槛是盈利关键：空间 <0.7% 的信号扣掉手续费没有优势，未过滤信号的空间中位数只有约 0.6%。',
      '日线方向过滤非常重要：不看大方向时亏损扩大 3~4 倍。',
      '价格在日线 EMA21 顺势一侧是必要条件：逆侧（如日线多头但价格已跌破 EMA21）的信号两年都亏；加上这条后合计从 +13.9R 提升到 +19.1R，回撤从 -16.4R 降到 -10.2R。',
      '加 4 小时方向一致没有帮助：在日线之上再要求 4h 一致，收益反而更低，只作参考。',
      '入场周期用 15 分钟优于 4 小时：4h 入场近四年基本打平（多数参数在 ±5R 内）。4h 适合看趋势，15m 找回踩入场。',
      '经典 15 分钟策略（唐奇安突破、EMA 交叉、超级趋势、布林带、RSI 反转、开盘区间突破）全年全部亏损，主要被高频手续费吃掉；低频 + 大空间是本策略能赢的原因。',
      '12 小时到点平仓是主要出场方式（约一半的单），12 小时内到达止盈大的约 1/4。',
      '利润集中在趋势明确的月份（如 2025-11/12、2026-02/06/12），日线方向反复切换的月份接近打平或小亏，不必硬开。',
    ],
  },
  {
    title: '5、过滤维度研究（开单限制依据）',
    items: [
      '方法：在「空间 ≥0.7% + 每天 2 单 + 间隔 12 小时」基础上，按时段、星期、方向、日线强度、偏离日线 EMA21、波动、RSI、15m EMA200、排列翻转次数分组，只保留 2025 和 2026 两年都同向有效的条件。',
      '周末不开：周六、周日信号两年都亏。单独加上合计 +13.9R → +28.4R。',
      '24h ATR 波动 ≥0.25%：低波动时信号大量亏损（不加过滤时 ATR <0.25% 两年 -100R）。单独加上 → +21.8R。',
      '价格在日线 EMA21 顺势侧：逆侧信号两年都亏。单独加上 → +19.1R，回撤 -16.4R → -10.2R。',
      '15m RSI 顺向 <70：追在超买 / 超卖处胜率只有 32%。单独加上 → +20.4R。',
      '四项合并：173 笔，胜率 56%，合计 +34.2R，最大回撤 -7.4R（2025 年 +7.0R，2026 年 +27.2R），两年都转正。',
      '样本外检验（只用 2025 年挑组合，再看 2026 年）：2026 年不加过滤也有 +18.2R，所以「组合全部盈利」主要来自行情本身。更公平的对比是：2025 年排第 1 的组合在 2026 年同样 +18.2R，但单数从 165 降到 97，每笔平均从 +0.11R 升到 +0.19R，回撤从 -8.6R 降到 -6.2R。结论：过滤条件的可靠作用是减少低质量单、降低回撤，多赚多少需实单验证。',
      '阈值敏感度：ATR 阈值 0.2~0.35%、RSI 阈值 65~75 结果都相近，不是靠单一参数凑出来的。',
      '在四项限制下扫参数：止盈 3R（+41.3R）、3.5R（+40.9R）比 2.5R 更好，暂不改，后续再验证；空间门槛 0.7% 仍最合适（0.9% 以上单数太少）；频率限制几乎不再起作用。',
      '无效或不稳定的维度：做多 / 做空、日线均线间距、日线交叉后天数、15m EMA200、具体时段（只有 20~24 点偏弱，不够稳定）。',
    ],
  },
  {
    title: '6、反开回测（暂不采用）',
    items: [
      '失败反开（止损价反向，止损=核心，止盈 9R）：全年 -12.9R，9R 几乎碰不到；止盈改为 1.5~2R 时转为小幅盈利。',
      '止盈反开（止盈大处反向，止损外延 1R，止盈回到止盈小）：12月单边行情 15 次 +5R，全年加日线过滤后接近 0，暂无稳定优势。',
      '不要在止盈小处反开：趋势多数仍在延续，回测全部亏损。',
      '永续合约两年复测（结果按反开单自身风险计，1 = 反开单打满止损）：327 笔原单中 93 笔打止损、78 笔止盈、156 笔到时平仓。',
      '止损反开｜符合开单限制的单：止盈 1R~9R 全部亏损（-17.6 ~ -24.2），胜率只有 26%~36%。好信号打到止损多是插针洗盘，之后趋势继续，反开单又被打回核心点位。',
      '止损反开｜不符合开单限制的单：止盈 1R~3R 合计都在 0 附近；止盈 9R +6.6，但 2025 年 +10.4、2026 年 -3.8，靠少数大单，不稳定。按不符合原因拆分（周末 / 低波动 / EMA21 逆侧）也没有两年都为正的组。',
      '止盈反开：所有分组都亏损（全部 -20.2，符合限制 -3.5，不符合 -16.7）；按波动、RSI、方向、空间拆分，没有一组两年都为正。',
      '综合结论：两种反开都不建议操作。不符合限制的单，最优做法是不开（0R），改做止损反开也只是约 0R，还多付手续费、多占精力；止盈反开稳定亏损。',
    ],
  },
  {
    title: '7、待验证与注意事项',
    items: [
      '不加开单限制时 2025 年小亏、2026 年盈利；加上四项限制后两年都盈利，但笔数少、优势仍偏薄，需要持续按月复盘，不宜加大仓位。',
      '回测未模拟插针、滑点和手动挑形态，实盘建议小仓位验证，每月用「本月单据」统计对照。',
      '回测脚本：~/ok-data/tiers.py（三档挂单）、filters.py / combo.py / robust.py（过滤维度）、mtf.py（多周期）、mtf4h.py（4h 入场）、classic.py（经典策略对比）。',
      '开单限制只读取 BTC-USDT-SWAP 行情，开其他品种时自动校验结果不适用，需手动判断。',
    ],
  },
];

let authSession = null;
let isLoggingIn = false;
let isAuthReady = false;
let authRefreshTimer = null;
let authRefreshInFlight = null;

function loadAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      authSession = null;
      return;
    }
    const parsed = JSON.parse(raw);
    authSession = parsed && parsed.access_token ? parsed : null;
  } catch {
    authSession = null;
  }
}

function saveAuthSession(session) {
  authSession = session;
  if (!session) {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    if (authRefreshTimer) {
      clearTimeout(authRefreshTimer);
      authRefreshTimer = null;
    }
    return;
  }
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  scheduleAuthRefresh();
}

function clearAuthSession() {
  saveAuthSession(null);
}

function isAccessTokenValid() {
  if (!authSession?.access_token || !authSession?.expires_at) return false;
  return Date.now() < authSession.expires_at - AUTH_ACCESS_TOKEN_SKEW_MS;
}

function isAuthRefreshTokenInvalid(err) {
  const code = String(err?.code ?? '').toLowerCase();
  const msg = String(err?.message ?? '').toLowerCase();
  return code === 'invalid_grant'
    || msg.includes('invalid refresh token')
    || msg.includes('refresh token not found')
    || msg.includes('token is expired')
    || msg.includes('session not found');
}

function scheduleAuthRefresh() {
  if (authRefreshTimer) {
    clearTimeout(authRefreshTimer);
    authRefreshTimer = null;
  }
  if (!authSession?.refresh_token || !authSession?.expires_at) return;
  const refreshAt = authSession.expires_at - AUTH_REFRESH_LEAD_MS;
  const delay = Math.max(refreshAt - Date.now(), 1000);
  authRefreshTimer = setTimeout(() => {
    refreshAuthSessionSafe().catch(() => {});
  }, delay);
}

function syncAuthSessionFromStorage() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed?.access_token) return;
    authSession = parsed;
    scheduleAuthRefresh();
  } catch {
    // ignore cross-tab parse errors
  }
}

function parseJwtPayload(token) {
  try {
    const part = String(token ?? '').split('.')[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

function buildAuthSessionFromTokenResponse(data) {
  const expiresIn = Number(data?.expires_in);
  const emailFromUser = String(data?.user?.email ?? '').trim();
  const emailFromToken = String(parseJwtPayload(data?.access_token)?.email ?? '').trim();
  return {
    access_token: String(data?.access_token ?? ''),
    refresh_token: String(data?.refresh_token ?? ''),
    expires_at: Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
    // 刷新接口可能不带 user，保留上一份邮箱
    email: emailFromUser || emailFromToken || String(authSession?.email ?? '').trim(),
  };
}

function getAuthEmail() {
  const fromSession = String(authSession?.email ?? '').trim().toLowerCase();
  if (fromSession) return fromSession;
  return String(parseJwtPayload(authSession?.access_token)?.email ?? '').trim().toLowerCase();
}

function getAuthAccountName() {
  const email = getAuthEmail();
  if (!email) return '';
  if (email.endsWith(LOGIN_EMAIL_SUFFIX)) {
    return email.slice(0, -LOGIN_EMAIL_SUFFIX.length);
  }
  return email.split('@')[0] || '';
}

function isGuestAccount() {
  return GUEST_LOGIN_ACCOUNTS.has(getAuthAccountName());
}

function syncGuestAccessUI() {
  const guest = isGuestAccount();
  document.body.classList.toggle('guest-mode', guest);
  const btnFront = document.getElementById('btn-tab-front');
  const btnStats = document.getElementById('btn-tab-stats');
  const moreWrap = document.querySelector('.admin-more');
  if (btnFront) btnFront.hidden = guest;
  if (btnStats) btnStats.hidden = guest;
  if (moreWrap) moreWrap.hidden = guest;
  if (guest) closeAdminMoreMenu();
}

async function authTokenRequest(grantType, payload) {
  const url = `${AUTH_ENDPOINT}?grant_type=${encodeURIComponent(grantType)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error_description || data?.msg || data?.message || '登录失败');
    err.code = data?.error || data?.error_code || '';
    throw err;
  }
  return data;
}

async function refreshAuthSession() {
  if (!authSession?.refresh_token) throw new Error('未登录');
  const data = await authTokenRequest('refresh_token', {
    refresh_token: authSession.refresh_token,
  });
  const nextSession = buildAuthSessionFromTokenResponse(data);
  if (!nextSession.access_token) throw new Error('刷新登录失败');
  saveAuthSession(nextSession);
  return nextSession;
}

async function refreshAuthSessionSafe() {
  if (authRefreshInFlight) return authRefreshInFlight;
  authRefreshInFlight = refreshAuthSession()
    .finally(() => {
      authRefreshInFlight = null;
    });
  return authRefreshInFlight;
}

async function ensureAuthSession() {
  if (isAccessTokenValid()) return authSession;
  if (authSession?.refresh_token) return refreshAuthSessionSafe();
  throw new Error('未登录');
}

function forceLogout(message = '登录已过期，请重新登录') {
  clearAuthSession();
  showLoginPage(message);
}

function normalizeLoginEmail(account) {
  const raw = String(account ?? '').trim();
  if (!raw) return '';
  if (raw.includes('@')) return raw;
  return `${raw}${LOGIN_EMAIL_SUFFIX}`;
}

function showLoginPage(message = '') {
  const loginPage = document.getElementById('login-page');
  const appRoot = document.getElementById('app-root');
  const errorEl = document.getElementById('login-error');
  const accountEl = document.getElementById('login-account');
  document.body.classList.add('login-mode');
  document.body.classList.remove('guest-mode');
  if (loginPage) loginPage.hidden = false;
  if (appRoot) appRoot.hidden = true;
  if (errorEl) errorEl.textContent = message;
  isAuthReady = false;
  clearMethodologyPage();
  clearAiAnalysisPage();
  requestAnimationFrame(() => accountEl?.focus());
}

function showApp() {
  const loginPage = document.getElementById('login-page');
  const appRoot = document.getElementById('app-root');
  document.body.classList.remove('login-mode');
  if (loginPage) loginPage.hidden = true;
  if (appRoot) appRoot.hidden = false;
  isAuthReady = true;
  syncGuestAccessUI();
}

async function loginWithPassword(email, password) {
  const data = await authTokenRequest('password', {
    email: String(email ?? '').trim(),
    password: String(password ?? ''),
  });
  const session = buildAuthSessionFromTokenResponse(data);
  if (!session.access_token) throw new Error('登录失败');
  saveAuthSession(session);
  return session;
}

function getSupabaseHeaders(extra = {}) {
  const token = authSession?.access_token;
  if (!token) throw new Error('未登录');
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${token}`,
    ...extra,
  };
}

async function supabaseFetch(input, init = {}, retried = false) {
  try {
    await ensureAuthSession();
  } catch (err) {
    if (isAuthRefreshTokenInvalid(err)) {
      forceLogout();
    }
    throw err;
  }
  const hasBody = init.body !== undefined && init.body !== null && init.body !== '';
  const headers = {
    ...getSupabaseHeaders(),
    ...(init.headers || {}),
  };
  if (hasBody) {
    if (!headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = 'application/json';
    }
  } else {
    delete headers['Content-Type'];
    delete headers['content-type'];
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401 && !retried && authSession?.refresh_token) {
    try {
      await refreshAuthSessionSafe();
      return supabaseFetch(input, init, true);
    } catch (err) {
      if (isAuthRefreshTokenInvalid(err)) {
        forceLogout();
        throw new Error('登录已过期，请重新登录');
      }
      throw err;
    }
  }
  if (res.status === 401) {
    forceLogout();
    throw new Error('登录已过期，请重新登录');
  }
  return res;
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  if (isLoggingIn) return;
  const accountEl = document.getElementById('login-account');
  const passwordEl = document.getElementById('login-password');
  const errorEl = document.getElementById('login-error');
  const submitBtn = document.getElementById('login-submit');
  const account = String(accountEl?.value ?? '').trim();
  const password = String(passwordEl?.value ?? '');
  if (!account || !password) {
    if (errorEl) errorEl.textContent = '请填写账号和密码。';
    return;
  }
  if (errorEl) errorEl.textContent = '';
  isLoggingIn = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = '登录中';
  }
  try {
    await loginWithPassword(normalizeLoginEmail(account), password);
    await enterAuthenticatedApp();
  } catch (err) {
    if (errorEl) errorEl.textContent = String(err?.message || '登录失败');
  } finally {
    isLoggingIn = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '登录';
    }
  }
}

async function enterAuthenticatedApp() {
  showApp();
  loadDeveloperMode();
  loadDoubleStopLoss();
  loadDefaultTimeframe();
  loadCachedKellyRatioFallback();
  syncDeveloperModeUI();
  syncDefaultTimeframeUI();
  syncUnitCostUI();
  try {
    await fetchAppSettings();
  } catch {
    cachedUnitCostInput = UNIT_COST_DEFAULT;
    loadCachedKellyRatioFallback();
    restoreConfigForm();
  }
  setPage('admin');
}

async function initApp() {
  loadAuthSession();
  if (authSession?.refresh_token) {
    try {
      await ensureAuthSession();
      await enterAuthenticatedApp();
      return;
    } catch (err) {
      if (isAuthRefreshTokenInvalid(err)) {
        clearAuthSession();
      } else if (isAccessTokenValid()) {
        scheduleAuthRefresh();
        await enterAuthenticatedApp();
        return;
      }
    }
  } else if (authSession?.access_token && isAccessTokenValid()) {
    await enterAuthenticatedApp();
    return;
  }
  showLoginPage();
}

function logSave(level, message, detail) {
  const fn = level === 'error'
    ? console.error
    : level === 'warn'
      ? console.warn
      : console.log;
  if (detail === undefined) {
    fn(SAVE_LOG_PREFIX, message);
    return;
  }
  fn(SAVE_LOG_PREFIX, message, detail);
}

function dbValueToString(value) {
  return value == null ? '' : String(value);
}

function normalizeConcessions(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const normalized = {
        rate: Number(item?.rate),
        price: dbValueToString(item?.price),
        quantity: dbValueToString(item?.quantity),
      };
      if (item?.display === true) normalized.display = true;
      return normalized;
    })
    .filter((item) => Number.isFinite(item.rate) && item.price && item.quantity);
}

function enrichConcessionsWithBaseline(concessions, entryPrice, quantity) {
  if (!hasConcessions(concessions)) return concessions;
  if (isAssistConcessionSet(concessions)) return concessions.slice();
  const items = concessions.slice();
  if (!items.some((item) => Number(item.rate) === 0)) {
    const price = String(entryPrice ?? '').trim();
    const qty = String(quantity ?? '').trim();
    if (price && qty) items.unshift({ rate: 0, price, quantity: qty });
  }
  return items;
}

function buildAdminConcessionsForRow(row) {
  const entryPrice = String(row?.entryPrice ?? '').trim();
  const quantity = String(row?.quantity ?? '').trim();
  if (!entryPrice || !quantity) return [];
  if (hasConcessions(row?.concessions)) {
    return enrichConcessionsWithBaseline(row.concessions, entryPrice, quantity);
  }
  return [{ rate: 0, price: entryPrice, quantity }];
}

/** 旧数据无 concessions 字段、为 null 或空数组时返回 null，列表不展示让利区块 */
function parseConcessionsFromDb(value) {
  if (value == null) return null;
  const items = normalizeConcessions(value);
  return items.length ? items : null;
}

function hasConcessions(concessions) {
  return Array.isArray(concessions) && concessions.length > 0;
}

function normalizeOutcomeStatus(outcomeStatus) {
  return outcomeStatus === 'profit' || outcomeStatus === 'loss' || outcomeStatus === 'not_filled' ? outcomeStatus : 'pending';
}

/** 盈亏状态已赋值（盈利/亏损/未成交）后不再倒计时与到期提醒 */
function isOutcomeStatusAssigned(outcomeStatus) {
  const normalized = normalizeOutcomeStatus(outcomeStatus);
  return normalized === 'profit' || normalized === 'loss' || normalized === 'not_filled';
}

function fromDbRecord(row) {
  return {
    id: row.id,
    dbCreatedAt: row.created_at,
    dbUpdatedAt: row.updated_at,
    strategyName: row.strategy_name,
    description: dbValueToString(row.description),
    positionSide: row.position_side,
    inputPrice: dbValueToString(row.input_price),
    inputStopLoss: dbValueToString(row.input_stop_loss),
    entryPrice: dbValueToString(row.entry_price),
    quantity: dbValueToString(row.quantity),
    takeProfitPrice: dbValueToString(row.take_profit_price),
    stopLossPrice: dbValueToString(row.stop_loss_price),
    openCost: row.open_cost,
    openCostMultiplier: row.open_cost_multiplier,
    openCostTotal: row.open_cost_total,
    grade: normalizeStrategyGrade(row.grade ?? getStrategyGradeFromOpenCost(row.open_cost, row.open_cost_total)),
    priceAdjustmentRate: row.price_adjustment_rate,
    priceAdjustment: row.price_adjustment,
    concessions: parseConcessionsFromDb(row.concessions),
    takeProfitRMultiple: row.take_profit_r_multiple,
    timeframe: row.timeframe,
    timeframeMinutes: row.timeframe_minutes,
    timeframeLabel: getTimeframeLabel(row.timeframe),
    validPeriods: row.valid_periods,
    durationMinutes: row.duration_minutes,
    startAt: row.start_at,
    expiresAt: row.expires_at,
    outcomeStatus: row.outcome_status ?? 'pending',
    outcomeRemark: dbValueToString(row.outcome_remark),
    viewMode: normalizeStrategyViewMode(row.view_mode),
    viewState: normalizeViewState(row.view_state),
    starred: row.starred === true,
  };
}

function toDbRecord(record) {
  const startAt = parseDateValue(record.startAt);
  const expiresAt = parseDateValue(record.expiresAt);
  const openCostTotal = Number(record.openCostTotal) || getOpenCostTotal(record.openCostMultiplier);
  const openCostMultiplier = clampOpenCostMultiplier(record.openCostMultiplier ?? openCostTotal / OPEN_COST_BASE);
  return {
    strategy_name: record.strategyName,
    description: String(record.description ?? '').trim(),
    position_side: record.positionSide,
    input_price: toNumber(record.inputPrice),
    input_stop_loss: toNumber(record.inputStopLoss),
    entry_price: toNumber(record.entryPrice),
    quantity: toNumber(record.quantity),
    take_profit_price: toNumber(record.takeProfitPrice),
    stop_loss_price: toNumber(record.stopLossPrice),
    open_cost: Number(record.openCost),
    open_cost_multiplier: openCostMultiplier,
    open_cost_total: openCostTotal,
    grade: normalizeStrategyGrade(record.grade ?? getStrategyGradeFromOpenCost(record.openCost, openCostTotal)),
    price_adjustment_rate: Number(record.priceAdjustmentRate),
    price_adjustment: toNumber(record.priceAdjustment),
    concessions: hasConcessions(record.concessions)
      ? normalizeConcessions(record.concessions)
      : [],
    take_profit_r_multiple: Number(record.takeProfitRMultiple),
    timeframe: normalizeTimeframeMode(record.timeframe),
    timeframe_minutes: Number(record.timeframeMinutes) || getTimeframeMinutes(record.timeframe),
    valid_periods: Number(record.validPeriods),
    duration_minutes: Number(record.durationMinutes),
    start_at: startAt ? startAt.toISOString() : null,
    expires_at: expiresAt ? expiresAt.toISOString() : null,
    outcome_status: normalizeOutcomeStatus(record.outcomeStatus),
    outcome_remark: String(record.outcomeRemark ?? '').trim(),
    view_mode: normalizeStrategyViewMode(record.viewMode),
    view_state: normalizeViewState(record.viewState),
    starred: record.starred === true,
  };
}

function parseSupabaseErrorMessage(err) {
  const raw = String(err?.message || err || '').trim();
  if (!raw) return '';
  try {
    const json = JSON.parse(raw);
    return String(json?.message || json?.details || json?.hint || raw).trim();
  } catch {
    return raw;
  }
}

function formatStrategySaveError(err) {
  const message = parseSupabaseErrorMessage(err);
  if (
    /null value in column "(?:start_at|expires_at)"/i.test(message)
    || (/not-null constraint/i.test(message) && /start_at|expires_at/i.test(message))
  ) {
    return '保存失败：开始时间留空需要升级数据库，请在 Supabase SQL Editor 执行 supabase.sql。';
  }
  if (message && message.length < 180) return `保存失败：${message}`;
  return '保存失败。请检查 Supabase 表和权限。';
}

function isMobileTimePickerEnabled() {
  return window.matchMedia('(max-width: 820px) and (pointer: coarse)').matches;
}

function getTimeSlotsByMode(mode) {
  const slots = [];
  const normalizedMode = normalizeTimeframeMode(mode);
  const stepMinutes = getTimeframeMinutes(normalizedMode);
  const now = new Date();
  const currentSlot = floorDateToStep(now, stepMinutes);
  const lookbackMs = START_TIME_LOOKBACK_HOURS * 60 * 60 * 1000;
  const maxPastSteps = Math.max(0, Math.floor(lookbackMs / (stepMinutes * 60 * 1000)));
  // 当前格往前 8 小时内的历史格；未来时间段不进入选项
  for (let i = maxPastSteps; i >= 0; i -= 1) {
    const at = new Date(currentSlot.getTime() - i * stepMinutes * 60 * 1000);
    if (at.getTime() > now.getTime()) continue;
    slots.push({
      value: formatStartSlotValue(at),
      label: formatSlotLabelForMode(at, now, normalizedMode),
      time: formatHHMM(at.getHours(), at.getMinutes()),
      at,
    });
  }
  return slots;
}

function resolveStartTimeSelection(mode, prevValue) {
  const slots = getTimeSlotsByMode(mode);
  if (!slots.length) return '';
  const prev = String(prevValue ?? '').trim();
  if (prev && slots.some((slot) => slot.value === prev)) return prev;

  const stepMinutes = getTimeframeMinutes(mode);
  const prevAt = parseStartSlotValue(prev);
  if (prevAt) {
    const aligned = formatStartSlotValue(floorDateToStep(prevAt, stepMinutes));
    if (slots.some((slot) => slot.value === aligned)) return aligned;
  }

  const prevM = minutesFromValue(prev);
  if (prevM != null) {
    const match = slots.find((slot) => minutesFromValue(slot.time) === prevM);
    if (match) return match.value;
  }

  // 默认仍选当前时间格，不选未来格
  const currentValue = getCurrentTimeSlot(stepMinutes);
  if (slots.some((slot) => slot.value === currentValue)) return currentValue;
  return slots[slots.length - 1].value;
}

function getStartTimeFieldEls(scope = getFrontFormScope()) {
  if (scope === 'assist') {
    return {
      sel: document.getElementById('assist-start-time'),
      trigger: document.getElementById('assist-start-time-trigger'),
    };
  }
  return {
    sel: document.getElementById('start-time'),
    trigger: document.getElementById('start-time-trigger'),
  };
}

function isStartTimeUserPicked(scope = getFrontFormScope()) {
  return scope === 'assist' ? assistStartTimeUserPicked : startTimeUserPicked;
}

function setStartTimeUserPicked(value, scope = getFrontFormScope()) {
  if (scope === 'assist') assistStartTimeUserPicked = Boolean(value);
  else startTimeUserPicked = Boolean(value);
}

function updateStartTimeTriggerLabel(scope = getFrontFormScope()) {
  const { trigger, sel } = getStartTimeFieldEls(scope);
  if (!trigger || !sel) return;
  const v = String(sel.value ?? '').trim();
  const label = String(sel.selectedOptions?.[0]?.textContent ?? '').trim();
  trigger.textContent = label || v || '请选择开始时间';
}

function renderMobileTimePickerOptions(selectedValue, scope = mobileTimePickerScope) {
  const list = document.getElementById('time-picker-list');
  if (!list) return;
  const mode = getTimeframeMode(scope);
  const slots = getTimeSlotsByMode(mode);
  const rawSelected = String(selectedValue ?? '').trim();
  const fallbackValue = resolveStartTimeSelection(mode, selectedValue);
  const activeValue = slots.some((slot) => slot.value === rawSelected) ? rawSelected : fallbackValue;
  const frag = document.createDocumentFragment();

  for (const slot of slots) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `time-picker__option${slot.value === activeValue ? ' is-selected' : ''}`;
    btn.dataset.value = slot.value;
    btn.textContent = slot.label;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', slot.value === activeValue ? 'true' : 'false');
    frag.appendChild(btn);
  }

  list.innerHTML = '';
  list.append(frag);
}

function scrollMobilePickerToSelected() {
  const list = document.getElementById('time-picker-list');
  const selected = document.querySelector('#time-picker-list .time-picker__option.is-selected');
  if (!list || !selected) return;
  const targetTop = selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
  list.scrollTop = Math.max(0, targetTop);
}

function openMobileTimePicker(scope = getFrontFormScope()) {
  const picker = document.getElementById('start-time-picker');
  const { sel } = getStartTimeFieldEls(scope);
  if (!picker || !sel) return;
  mobileTimePickerScope = scope;
  renderMobileTimePickerOptions(String(sel.value ?? '').trim(), scope);
  picker.hidden = false;
  document.body.style.overflow = 'hidden';
  window.requestAnimationFrame(scrollMobilePickerToSelected);
}

function closeMobileTimePicker() {
  const picker = document.getElementById('start-time-picker');
  if (!picker) return;
  picker.hidden = true;
  document.body.style.overflow = '';
  updateStartTimeTriggerLabel(mobileTimePickerScope);
}

function applyMobileTimePickerValue(value) {
  const { sel } = getStartTimeFieldEls(mobileTimePickerScope);
  if (!sel) {
    closeMobileTimePicker();
    return;
  }
  const selected = String(value ?? '').trim();
  if (sel.value !== selected) {
    if (selected && !Array.from(sel.options).some((opt) => opt.value === selected)) {
      const opt = document.createElement('option');
      opt.value = selected;
      opt.textContent = selected;
      sel.appendChild(opt);
    }
    sel.value = selected;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  } else {
    updateStartTimeTriggerLabel(mobileTimePickerScope);
  }
  closeMobileTimePicker();
}

function bindMobileTimePickerEvents() {
  const picker = document.getElementById('start-time-picker');
  const list = document.getElementById('time-picker-list');
  if (!picker || !list) return;

  ['trend', 'assist'].forEach((scope) => {
    const { trigger } = getStartTimeFieldEls(scope);
    trigger?.addEventListener('click', () => {
      if (!isMobileTimePickerEnabled()) return;
      openMobileTimePicker(scope);
    });
  });

  picker.addEventListener('click', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.getAttribute('data-dismiss') === 'true') {
      closeMobileTimePicker();
      return;
    }
    if (target.classList.contains('time-picker__option')) {
      const v = Object.prototype.hasOwnProperty.call(target.dataset, 'value')
        ? String(target.dataset.value ?? '').trim()
        : '';
      applyMobileTimePickerValue(v);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !picker.hidden) closeMobileTimePicker();
  });
}

function rebuildStartTimeOptions(preferredValue = null, { ensurePreferredSlot = false, scope = getFrontFormScope() } = {}) {
  const { sel } = getStartTimeFieldEls(scope);
  if (!sel) return;

  const mode = getTimeframeMode(scope);
  let slots = getTimeSlotsByMode(mode);
  const preferred = String(preferredValue ?? '').trim();
  const preferredAt = parseStartSlotValue(preferred);
  const preferredIsFuture = Boolean(preferredAt && preferredAt.getTime() > Date.now());
  // ensurePreferredSlot 时保留明确传入的开始时间；空值或未来时间回落到当前格
  const selectedValue = (ensurePreferredSlot && preferred && !preferredIsFuture)
    ? preferred
    : resolveStartTimeSelection(mode, preferredIsFuture ? '' : (preferredValue ?? sel.value));

  if (ensurePreferredSlot && selectedValue && !slots.some((slot) => slot.value === selectedValue)) {
    const extraAt = parseStartSlotValue(selectedValue);
    if (extraAt && extraAt.getTime() <= Date.now()) {
      slots = [{
        value: selectedValue,
        label: formatFullDateTimeLabel(extraAt),
        time: formatHHMM(extraAt.getHours(), extraAt.getMinutes()),
        at: extraAt,
      }, ...slots];
    }
  }

  const frag = document.createDocumentFragment();
  for (const slot of slots) {
    const o = document.createElement('option');
    o.value = slot.value;
    o.textContent = slot.label;
    if (selectedValue && slot.value === selectedValue) o.selected = true;
    frag.appendChild(o);
  }

  sel.innerHTML = '';
  sel.append(frag);

  if (selectedValue && slots.some((slot) => slot.value === selectedValue)) {
    sel.value = selectedValue;
  } else if (slots.length) {
    sel.value = slots[slots.length - 1].value;
  } else {
    sel.value = '';
  }

  updateStartTimeTriggerLabel(scope);
  if (!document.getElementById('start-time-picker')?.hidden && mobileTimePickerScope === scope) {
    renderMobileTimePickerOptions(sel.value, scope);
    scrollMobilePickerToSelected();
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderCopyableNumberHtml(value, className, copyValue) {
  const text = String(value ?? '').trim();
  const copyText = String(copyValue ?? value ?? '').trim() || text;
  const safeClass = String(className || '').trim();
  if (!text || text === '—') {
    return `<span class="${safeClass}">${escapeHtml(text || '—')}</span>`;
  }
  return [
    `<button type="button" class="${safeClass} admin-copy-value" data-copy-text="${escapeHtml(copyText)}" title="点击复制" aria-label="复制 ${escapeHtml(copyText)}">`,
    escapeHtml(text),
    '</button>',
  ].join('');
}

async function copyTextToClipboard(text) {
  const value = String(text ?? '');
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = value;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function clearMethodologyPage() {
  const container = document.querySelector('#methodology-page .methodology-content');
  if (container) container.innerHTML = '';
}

function renderMethodologyBalanceBannerHtml() {
  return [
    '<aside class="methodology-balance" aria-label="生命周期理论">',
    '<div class="methodology-balance__row">',
    '<div class="methodology-balance__side">',
    '<span class="methodology-balance__stage">趋势立项</span>',
    '<span class="methodology-balance__desc">时间9，空间3-5倍</span>',
    '</div>',
    '<span class="methodology-balance__arrow" aria-hidden="true">==&gt;</span>',
    '<div class="methodology-balance__side">',
    '<span class="methodology-balance__stage">趋势力回调</span>',
    '</div>',
    '<span class="methodology-balance__arrow" aria-hidden="true">==&gt;</span>',
    '<div class="methodology-balance__side">',
    '<span class="methodology-balance__stage">调整等待</span>',
    '<span class="methodology-balance__desc">进入下一个周期</span>',
    '</div>',
    '</div>',
    '</aside>',
  ].join('');
}

function renderMethodologySectionsHtml(sections) {
  return (Array.isArray(sections) ? sections : []).map((section) => {
    let body = '';
    if (section.paragraphs?.length) {
      body = section.paragraphs
        .map((p) => `<p class="methodology-section__text">${escapeHtml(p)}</p>`)
        .join('');
    } else if (section.items?.length) {
      body = `<ul class="methodology-section__list">${section.items
        .map((item) => `<li>${escapeHtml(item).replace(/\n/g, '<br>')}</li>`)
        .join('')}</ul>`;
    }
    return `<article class="methodology-section"><h3 class="methodology-section__title">${escapeHtml(section.title)}</h3><div class="methodology-section__body">${body}</div></article>`;
  }).join('');
}

function renderMethodologyPage() {
  if (!isAuthReady) return;
  const container = document.querySelector('#methodology-page .methodology-content');
  if (!container) return;
  container.innerHTML = `${renderMethodologyBalanceBannerHtml()}${renderMethodologySectionsHtml(METHODOLOGY_SECTIONS)}`;
}

function clearAiAnalysisPage() {
  const container = document.querySelector('#ai-analysis-page .ai-analysis-content');
  if (container) container.innerHTML = '';
}

function renderAiAnalysisPage() {
  if (!isAuthReady) return;
  const container = document.querySelector('#ai-analysis-page .ai-analysis-content');
  if (!container) return;
  container.innerHTML = renderMethodologySectionsHtml(AI_ANALYSIS_SECTIONS);
}

let currentStrategyCopyText = '';
let currentStrategyRecord = null;
let currentAssistCopyText = '';
let currentAssistRecord = null;
let editingStrategyId = null;
let editingStrategyPreserve = null;
let pendingAdminFocusId = '';

function clearEditingStrategy() {
  editingStrategyId = null;
  editingStrategyPreserve = null;
  updateSaveButtonLabels();
  syncFrontModeSwitchLock();
}

function syncFrontModeSwitchLock() {
  const wrap = document.querySelector('.front-mode-switch');
  const locked = Boolean(editingStrategyId);
  if (wrap) wrap.classList.toggle('is-locked', locked);
  document.querySelectorAll('.front-mode-switch__btn').forEach((btn) => {
    btn.disabled = locked;
  });
}

function syncFrontModeSwitchUI() {
  document.querySelectorAll('.front-mode-switch__btn').forEach((btn) => {
    const active = btn.getAttribute('data-front-mode') === frontMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  syncFrontModeSwitchLock();
}

function updateSaveButtonLabels() {
  const trendBtn = document.getElementById('btn-copy-strategy');
  const assistBtn = document.getElementById('btn-save-assist');
  const isEditing = Boolean(editingStrategyId);
  if (trendBtn) {
    const label = isEditing && isFrontTrendMode() ? '保存修改' : '保存';
    trendBtn.textContent = label;
    trendBtn.dataset.defaultLabel = label;
  }
  if (assistBtn) {
    const label = isEditing && isFrontAssistMode() ? '保存修改' : '保存';
    assistBtn.textContent = label;
    assistBtn.dataset.defaultLabel = label;
  }
  syncFrontModeSwitchLock();
}

function getStartSlotValueFromRow(row) {
  const startAt = parseDateValue(row?.startAt);
  if (!startAt) return '';
  const mode = normalizeFrontTrendTimeframe(row?.timeframe);
  const stepMinutes = getTimeframeMinutes(mode);
  return formatStartSlotValue(floorDateToStep(startAt, stepMinutes));
}

/**
 * 开单建议：来自 2025+2026 BTC-USDT 15m 两档挂单回测（日线方向 + 15m 三线交叉顺势，持有 ≤12h）。
 * 开单过滤：日线方向 + 空间 ≥0.7% + 与其他单据开始时间间隔 ≥10 小时。
 * 开单环境暂不使用。连续亏损 3 单时提示重新分析调整交易系统；
 * 空间 <0.7% 的信号无优势，门槛再提高单数太少；要求 4h 同向反而收益更低。
 */
const ORDER_ADVICE_RULES = {
  minSpacePct: 0.7,
  lossStreakPause: 3,
  minIntervalHours: 10,
};
const ORDER_ADVICE_HISTORY_TTL_MS = 60 * 1000;
const ORDER_ADVICE_TAG_RE = /^【(合格|注意|不合格|确认|必须)】/;
let orderAdviceHistory = { rows: [], fetchedAt: 0 };
let orderAdviceRequestId = 0;

/** 时间以单据开始时间为准，缺失时回退创建时间 */
async function fetchOrderAdviceHistory({ force = false } = {}) {
  if (!force && Date.now() - orderAdviceHistory.fetchedAt < ORDER_ADVICE_HISTORY_TTL_MS) {
    return orderAdviceHistory.rows;
  }
  const params = [
    'select=id,start_at,created_at,outcome_status',
    `view_mode=eq.${STRATEGY_VIEW_MODE_TREND}`,
    'order=created_at.desc',
    'limit=100',
  ];
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?${params.join('&')}`, {
    headers: getSupabaseHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const list = await res.json();
  const rows = (Array.isArray(list) ? list : [])
    .map((row) => ({
      id: String(row?.id ?? ''),
      startAt: new Date(row?.start_at || row?.created_at),
      outcomeStatus: row?.outcome_status,
    }))
    .filter((row) => Number.isFinite(row.startAt.getTime()));
  orderAdviceHistory = { rows, fetchedAt: Date.now() };
  return rows;
}

/**
 * 日线方向：开单时自动判断。开单环境暂不使用。
 * 只写入评测提醒，不拦截保存；行情取自 OKX 公开接口，获取失败照常开单。
 */
const ORDER_GATE_INST = 'BTC-USDT-SWAP';
const ORDER_GATE_RULES = { minAtrPct: 0.25, atrBars: 96, maxTrendRsi: 70, rsiBars: 14 };
const OKX_HISTORY_CANDLES_URL = 'https://www.okx.com/api/v5/market/history-candles';
const BEIJING_OFFSET_MS = 8 * 3600000;
const BAR_15M_MS = 15 * 60000;
const ORDER_GATE_TTL_MS = 60 * 1000;
const ORDER_GATE_TIMEOUT_MS = 8000;
let orderGateCache = { key: '', fetchedAt: 0, promise: null };

/** 返回早于 beforeMs 的已收盘 K 线，按时间升序：[ts, open, high, low, close] */
async function fetchOkxClosedCandles(bar, beforeMs, count) {
  const rows = [];
  let after = beforeMs;
  while (rows.length < count) {
    const url = `${OKX_HISTORY_CANDLES_URL}?instId=${ORDER_GATE_INST}&bar=${bar}&limit=100&after=${after}`;
    const res = await fetch(url, { signal: AbortSignal.timeout?.(ORDER_GATE_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`OKX ${res.status}`);
    const json = await res.json();
    const data = Array.isArray(json?.data) ? json.data : [];
    if (json?.code !== '0' || !data.length) break;
    data.forEach((c) => {
      if (c[8] === '1') rows.push([Number(c[0]), Number(c[1]), Number(c[2]), Number(c[3]), Number(c[4])]);
    });
    after = data[data.length - 1][0];
  }
  return rows.sort((a, b) => a[0] - b[0]);
}

function calcEmaLast(values, n) {
  const k = 2 / (n + 1);
  return values.reduce((e, v, i) => (i === 0 ? v : v * k + e * (1 - k)), 0);
}

function calcRsiLast(closes, n) {
  let gain = 0;
  let loss = 0;
  for (let i = 1; i < closes.length; i += 1) {
    const ch = closes[i] - closes[i - 1];
    const up = Math.max(ch, 0);
    const down = Math.max(-ch, 0);
    if (i <= n) {
      gain += up / n;
      loss += down / n;
    } else {
      gain = (gain * (n - 1) + up) / n;
      loss = (loss * (n - 1) + down) / n;
    }
  }
  return loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
}

/** 信号K线 = 开始时间所在的 15m K 线（未收盘则取上一根）；日线取开始日（北京时间）之前已收盘的 */
async function loadOrderGateMarket(startAt) {
  const R = ORDER_GATE_RULES;
  const barEnd = Math.min(Math.floor(startAt.getTime() / BAR_15M_MS) * BAR_15M_MS + BAR_15M_MS, Date.now());
  const dayStart = Math.floor((startAt.getTime() + BEIJING_OFFSET_MS) / 86400000) * 86400000 - BEIJING_OFFSET_MS;
  const [bars, days] = await Promise.all([
    fetchOkxClosedCandles('15m', barEnd, 300),
    fetchOkxClosedCandles('1D', dayStart, 100),
  ]);
  if (bars.length <= R.atrBars || days.length < 25) throw new Error('OKX K 线数量不足');
  const closes = bars.map((c) => c[4]);
  const recent = bars.slice(-R.atrBars - 1);
  let trSum = 0;
  for (let i = 1; i < recent.length; i += 1) {
    const [, , high, low] = recent[i];
    const prevClose = recent[i - 1][4];
    trSum += Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
  }
  const price = closes[closes.length - 1];
  const dayCloses = days.map((c) => c[4]);
  return {
    barTs: bars[bars.length - 1][0],
    price,
    atrPct: (trSum / R.atrBars / price) * 100,
    rsi: calcRsiLast(closes, R.rsiBars),
    ema21: calcEmaLast(dayCloses, 21),
    ma25: dayCloses.slice(-25).reduce((s, v) => s + v, 0) / 25,
  };
}

function getOrderGateMarket(startAt, { force = false } = {}) {
  const key = String(Math.floor(startAt.getTime() / BAR_15M_MS));
  const fresh = Date.now() - orderGateCache.fetchedAt < ORDER_GATE_TTL_MS;
  if (!force && fresh && orderGateCache.key === key && orderGateCache.promise) return orderGateCache.promise;
  const promise = loadOrderGateMarket(startAt);
  orderGateCache = { key, fetchedAt: Date.now(), promise };
  promise.catch(() => {
    if (orderGateCache.promise === promise) orderGateCache = { key: '', fetchedAt: 0, promise: null };
  });
  return promise;
}

/** market 为 null 表示行情获取失败；日线方向只写入评测，不在前台弹出提醒 */
function buildOrderGateItems({ open, stop, market }) {
  const side = open > stop ? 1 : -1;
  const sideLabel = side > 0 ? '做多' : '做空';
  const fmt = (v) => Number(v.toFixed(2));
  if (!market) {
    return [{ level: 1, text: `行情：OKX ${ORDER_GATE_INST} 数据获取失败，日线方向未自动评测` }];
  }
  const trendOk = side * (market.ema21 - market.ma25) > 0;
  return [trendOk
    ? { level: 0, text: `日线方向：EMA21 ${fmt(market.ema21)} 在 MA25 ${fmt(market.ma25)} ${side > 0 ? '上方' : '下方'}，与${sideLabel}一致` }
    : { level: 2, text: `日线方向：EMA21 ${fmt(market.ema21)} 在 MA25 ${fmt(market.ma25)} ${side > 0 ? '下方' : '上方'}，与${sideLabel}相反` }];
}

/** 与其他单据开始时间的最近间隔；没有可比较单据时返回 null */
function findNearestStartIntervalHours(history, startAt, excludeId = '') {
  if (!history || !startAt) return null;
  let nearestMs = null;
  history.forEach((row) => {
    if (!row || row.id === excludeId || !(row.startAt instanceof Date)) return;
    const diff = Math.abs(row.startAt.getTime() - startAt.getTime());
    if (!Number.isFinite(diff)) return;
    if (nearestMs == null || diff < nearestMs) nearestMs = diff;
  });
  return nearestMs == null ? null : nearestMs / 3600000;
}

function countLossStreak(history, startAt, excludeId = '') {
  if (!history) return 0;
  const prior = history
    .filter((row) => row.id !== excludeId && row.startAt < startAt)
    .sort((x, y) => y.startAt - x.startAt);
  const settled = prior.filter((row) => row.outcomeStatus === 'profit' || row.outcomeStatus === 'loss');
  let lossStreak = 0;
  while (lossStreak < settled.length && settled[lossStreak].outcomeStatus === 'loss') lossStreak += 1;
  return lossStreak;
}

/**
 * startAt：本单开始时间；history 为 null 表示历史获取失败，只评估空间。
 * 时间间隔与其他单据的开始时间比较，修改时排除自身。连亏只统计开始时间早于本单的已结算单据。
 */
function buildOrderAdviceText({ open, stop, history, startAt = new Date(), excludeId = '', gateItems = [] }) {
  const R = ORDER_ADVICE_RULES;
  const items = [...gateItems];
  const spacePct = (Math.abs(open - stop) / open) * 100;
  const spaceLabel = `${Number(spacePct.toFixed(2))}%`;
  if (spacePct >= R.minSpacePct) {
    items.push({ level: 0, text: `空间 ${spaceLabel}：达到 ≥${R.minSpacePct}% 门槛` });
  } else {
    items.push({ level: 2, text: `空间 ${spaceLabel}：低于 ${R.minSpacePct}% 门槛，回测无优势（手续费与噪音占比过高）` });
  }

  if (history) {
    const intervalHours = findNearestStartIntervalHours(history, startAt, excludeId);
    if (intervalHours == null) {
      items.push({ level: 0, text: `时间间隔：没有其他单据，满足 ≥${R.minIntervalHours} 小时` });
    } else if (intervalHours >= R.minIntervalHours) {
      items.push({
        level: 0,
        text: `时间间隔 ${Number(intervalHours.toFixed(1))} 小时：达到 ≥${R.minIntervalHours} 小时`,
      });
    } else {
      items.push({
        level: 2,
        text: `时间间隔 ${Number(intervalHours.toFixed(1))} 小时：低于 ${R.minIntervalHours} 小时，属于同一信号延续`,
      });
    }
    const lossStreak = countLossStreak(history, startAt, excludeId);
    if (lossStreak >= R.lossStreakPause) {
      items.push({ level: 2, text: `连续亏损 ${lossStreak} 单：重新分析调整交易系统` });
    }
  } else {
    items.push({ level: 1, text: '时间间隔：历史单据获取失败，未评估' });
    items.push({ level: 1, text: '连亏：历史单据获取失败，未评估' });
  }

  const worst = Math.max(...items.map((item) => item.level));
  const conclusion = ['建议开单', '谨慎开单', '不建议开单'][worst];
  const tags = ['【合格】', '【注意】', '【不合格】'];
  return [
    `开单评测：${conclusion}`,
    ...items.map((item) => `${tags[item.level]}${item.text}`),
  ].join('\n');
}

/** 去掉备注里已有的评测块，保留其余手写内容 */
function stripOrderAdviceText(text) {
  const lines = String(text ?? '').split('\n');
  const kept = [];
  let inAdvice = false;
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('开单评测：')) {
      inAdvice = true;
      return;
    }
    if (inAdvice && ORDER_ADVICE_TAG_RE.test(trimmed)) return;
    inAdvice = false;
    kept.push(line);
  });
  return kept.join('\n').trim();
}

function syncRemarkInputHeight() {
  const remarkEl = document.getElementById('remark-input');
  if (!remarkEl) return;
  remarkEl.style.height = 'auto';
  const nextHeight = remarkEl.scrollHeight;
  if (nextHeight > 0) remarkEl.style.height = `${nextHeight}px`;
}

function setRemarkAdviceText(adviceText) {
  const remarkEl = document.getElementById('remark-input');
  if (!remarkEl) return;
  const rest = stripOrderAdviceText(remarkEl.value);
  remarkEl.value = [adviceText, rest].filter(Boolean).join('\n');
  syncRemarkInputHeight();
}

function clearOrderAdvice() {
  orderAdviceRequestId += 1;
  setRemarkAdviceText('');
}

function getTrendStartAtForAdvice() {
  const sel = getStartTimeFieldEls('trend').sel;
  const value = sel && 'value' in sel ? String(sel.value).trim() : '';
  return (value && getStartDateTime(value)) || new Date();
}

/** 返回 { limits: 不满足的开单限制文案[] }；被更新的请求覆盖时返回 null */
async function refreshOrderAdvice(open, stop, { force = false } = {}) {
  const requestId = ++orderAdviceRequestId;
  const excludeId = String(editingStrategyId ?? '');
  const startAt = getTrendStartAtForAdvice();
  const [historyResult, marketResult] = await Promise.allSettled([
    fetchOrderAdviceHistory({ force }),
    getOrderGateMarket(startAt, { force }),
  ]);
  if (historyResult.status === 'rejected') {
    logSave('warn', '开单评测：历史单据获取失败', { message: historyResult.reason?.message || String(historyResult.reason) });
  }
  if (marketResult.status === 'rejected') {
    logSave('warn', '开单评测：OKX 行情获取失败', { message: marketResult.reason?.message || String(marketResult.reason) });
  }
  if (requestId !== orderAdviceRequestId) return null;
  const market = marketResult.status === 'fulfilled' ? marketResult.value : null;
  const history = historyResult.status === 'fulfilled' ? historyResult.value : null;
  const gateItems = buildOrderGateItems({ open, stop, market });
  setRemarkAdviceText(buildOrderAdviceText({
    open,
    stop,
    history,
    startAt,
    excludeId,
    gateItems,
  }));
  return { lossStreak: countLossStreak(history, startAt, excludeId) };
}

function getStrategyDescription(scope = getFrontFormScope()) {
  const normalized = scope === 'assist' ? scope : 'trend';
  if (normalized === 'trend') {
    const remarkEl = document.getElementById('remark-input');
    return String(remarkEl?.value ?? editingStrategyPreserve?.description ?? '').trim();
  }
  if (editingStrategyId && editingStrategyPreserve) {
    return String(editingStrategyPreserve.description ?? '').trim();
  }
  return '';
}

function getSubmitStrategyName() {
  const nameEl = document.getElementById('name-input');
  const typed = String(nameEl?.value ?? '').trim();
  if (typed) return typed;
  if (editingStrategyId && editingStrategyPreserve) {
    const preserved = String(editingStrategyPreserve.strategyName ?? '').trim();
    if (preserved) return preserved;
  }
  return DEFAULT_STRATEGY_NAME;
}

function isDefaultStrategyName(name) {
  return formatStrategyCardTitle(name) === DEFAULT_STRATEGY_NAME;
}

function getAdminVisibleStrategyName(name) {
  const raw = String(name ?? '').trim();
  if (!raw || isDefaultStrategyName(raw)) return '';
  return formatStrategyCardTitle(raw);
}

function populateTrendFormFromRow(row) {
  const nameEl = document.getElementById('name-input');
  const openEl = document.getElementById('open-price-input');
  const stopEl = document.getElementById('stop-price-input');
  const remarkEl = document.getElementById('remark-input');
  if (nameEl) nameEl.value = String(row?.strategyName ?? '').trim() || DEFAULT_STRATEGY_NAME;
  if (openEl) openEl.value = String(row?.inputPrice ?? '').trim();
  if (stopEl) stopEl.value = String(row?.inputStopLoss ?? '').trim();
  if (remarkEl) remarkEl.value = String(row?.description ?? '').trim();
  syncRemarkInputHeight();
  setFrontTimeframeMode(row?.timeframe || getConfiguredDefaultTimeframe(), { refresh: false, scope: 'trend', allowHistorical: true });
  const startSlot = getStartSlotValueFromRow(row);
  setStartTimeUserPicked(true, 'trend');
  rebuildStartTimeOptions(startSlot, { ensurePreferredSlot: true, scope: 'trend' });
}

function populateAssistFormFromRow(row) {
  const descEl = document.getElementById('assist-desc-input');
  const fromEl = document.getElementById('assist-from-input');
  const toEl = document.getElementById('assist-to-input');
  if (descEl) descEl.value = String(row?.description ?? '').trim();
  if (fromEl) fromEl.value = String(row?.inputPrice ?? '').trim();
  if (toEl) toEl.value = String(row?.inputStopLoss ?? '').trim();
  setFrontTimeframeMode(row?.timeframe || DEFAULT_ASSIST_TIMEFRAME, { refresh: false, scope: 'assist', allowHistorical: true });
  const startSlot = getStartSlotValueFromRow(row);
  setStartTimeUserPicked(true, 'assist');
  rebuildStartTimeOptions(startSlot, { ensurePreferredSlot: true, scope: 'assist' });
}

function readFrontFormDraft(scope) {
  const isAssist = scope === 'assist';
  const { sel } = getStartTimeFieldEls(isAssist ? 'assist' : 'trend');
  return {
    name: String(document.getElementById('name-input')?.value ?? ''),
    timeframe: getTimeframeMode(isAssist ? 'assist' : 'trend'),
    startTime: String(sel?.value ?? '').trim(),
    startTimePicked: isStartTimeUserPicked(isAssist ? 'assist' : 'trend'),
    priceA: String(document.getElementById(isAssist ? 'assist-from-input' : 'open-price-input')?.value ?? ''),
    priceB: String(document.getElementById(isAssist ? 'assist-to-input' : 'stop-price-input')?.value ?? ''),
  };
}

function applyFrontFormDraft(draft, scope) {
  const isAssist = scope === 'assist';
  const nameEl = document.getElementById('name-input');
  const priceAEl = document.getElementById(isAssist ? 'assist-from-input' : 'open-price-input');
  const priceBEl = document.getElementById(isAssist ? 'assist-to-input' : 'stop-price-input');
  if (nameEl && !isAssist) nameEl.value = String(draft.name ?? '').trim() || DEFAULT_STRATEGY_NAME;
  if (priceAEl) priceAEl.value = draft.priceA ?? '';
  if (priceBEl) priceBEl.value = draft.priceB ?? '';
  setFrontTimeframeMode(
    draft.timeframe || (isAssist ? DEFAULT_ASSIST_TIMEFRAME : getConfiguredDefaultTimeframe()),
    { refresh: false, scope: isAssist ? 'assist' : 'trend', allowHistorical: Boolean(editingStrategyId) },
  );
  const startTime = String(draft.startTime ?? '').trim();
  setStartTimeUserPicked(Boolean(draft.startTimePicked), isAssist ? 'assist' : 'trend');
  rebuildStartTimeOptions(startTime, {
    ensurePreferredSlot: Boolean(draft.startTimePicked),
    scope: isAssist ? 'assist' : 'trend',
  });
}

function startEditStrategy(row, { focusId = '' } = {}) {
  if (isGuestAccount()) {
    showToast('游客账号仅可查看后台');
    return;
  }
  const target = resolveEditableStrategyRow(row) || row;
  const id = String(target?.id ?? '').trim();
  if (!id) return;

  const strategyType = getAdminStrategyTypeInfo(target);
  if (strategyType.type !== 'trend') {
    showToast('仅支持修改趋势立项单据');
    return;
  }
  pendingAdminFocusId = String(focusId || row?.id || id).trim();

  resetAssistPage();
  populateTrendFormFromRow(target);

  setPage('front', {
    preserveFrontForm: true,
    frontMode: FRONT_MODE_TREND,
    forceFrontMode: true,
  });

  editingStrategyId = id;
  editingStrategyPreserve = {
    outcomeStatus: target?.outcomeStatus,
    outcomeRemark: target?.outcomeRemark,
    viewMode: coerceSupportedViewMode(target?.viewMode),
    viewState: target?.viewState,
    description: target?.description,
    strategyName: target?.strategyName,
    starred: target?.starred === true,
  };

  generate();

  updateSaveButtonLabels();
  updateHeaderClearButton();
  syncFrontModeSwitchLock();
  window.scrollTo(0, 0);
}

function clearStrategyState() {
  currentStrategyCopyText = '';
  currentStrategyRecord = null;
  clearOrderAdvice();
}

function setStrategyState(strategy) {
  if (!strategy) {
    clearStrategyState();
    return;
  }
  currentStrategyCopyText = String(strategy.copyText ?? '').trim();
  currentStrategyRecord = strategy.record ?? null;
}

function getPositionSideMod(side) {
  return side === 'long' || side === 'short' ? side : 'flat';
}

function getPositionSideLabel(side) {
  const sideMod = getPositionSideMod(side);
  if (sideMod === 'long') return '做多';
  if (sideMod === 'short') return '做空';
  return '';
}

function getTimeframeTagHtml(timeframe) {
  // 追模式（15m）不展示时间维度标签
  if (normalizeTimeframeMode(timeframe) === '15m') return '';
  const label = getTimeframeShortLabel(timeframe);
  if (!label) return '';
  return `<span class="admin-item__timeframe admin-item__timeframe--${escapeHtml(label)}" aria-label="时间维度 ${label}">${escapeHtml(label)}</span>`;
}

function formatStrategyCardTitle(name) {
  const base = String(name || '未命名').trim() || '未命名';
  return /[A-Z]/.test(base) ? base.toLowerCase() : base;
}

function splitOrderAdviceBlock(description) {
  const lines = String(description ?? '').split('\n');
  const advice = [];
  const rest = [];
  let inAdvice = false;
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('开单评测：')) {
      inAdvice = true;
      advice.push(line);
      return;
    }
    if (inAdvice && ORDER_ADVICE_TAG_RE.test(trimmed)) {
      if (!trimmed.startsWith('【确认】')) advice.push(line);
      return;
    }
    inAdvice = false;
    rest.push(line);
  });
  return { advice: advice.join('\n').trim(), rest: rest.join('\n').trim() };
}

function renderAdminDescriptionHtml(description) {
  const text = String(description ?? '').trim();
  if (!text) return '';
  const { advice, rest } = splitOrderAdviceBlock(text);
  if (!advice) {
    return [
      `<div class="admin-item__desc" aria-label="备注：${escapeHtml(text)}">`,
      `<p class="admin-item__desc-text">${escapeHtml(text)}</p>`,
      '</div>',
    ].join('');
  }
  const summary = advice.split('\n')[0].trim();
  return [
    '<div class="admin-item__desc">',
    '<button type="button" class="admin-item__advice" aria-expanded="false">',
    `<span class="admin-item__advice-summary">${escapeHtml(summary)}</span>`,
    `<span class="admin-item__advice-detail" hidden>${escapeHtml(advice)}</span>`,
    '</button>',
    rest ? `<p class="admin-item__desc-text">${escapeHtml(rest)}</p>` : '',
    '</div>',
  ].join('');
}

function formatAdminCardTitlePlain(name) {
  return formatStrategyCardTitle(name);
}

function buildStrategyCopyText({ price, quantity, takeProfit, stopLoss }) {
  return [
    `开始价格：${String(price ?? '').trim()}`,
    `数量：${String(quantity ?? '').trim()}`,
    `止盈：${String(takeProfit ?? '').trim()}`,
    `止损价格：${String(stopLoss ?? '').trim()}`,
  ].join('\n');
}

function enrichStrategyRecordForSubmit(record) {
  if (!record) return null;
  const timeframe = getTimeframeMode();
  const timeframeMinutes = getTimeframeMinutes(timeframe);
  const validPeriods = getStrategyDurationPeriods(record?.strategyName, timeframe);
  const durationMinutes = timeframeMinutes * validPeriods;
  const next = {
    ...record,
    timeframe,
    timeframeMinutes,
    timeframeLabel: getTimeframeLabel(timeframe),
    validPeriods,
    durationMinutes,
    description: getStrategyDescription(),
  };
  const timeEl = getStartTimeFieldEls().sel;
  const startValue = timeEl && 'value' in timeEl ? String(timeEl.value).trim() : '';
  if (startValue) {
    const startAt = getStartDateTime(startValue);
    const endAt = addPeriodToStart(startValue, durationMinutes);
    next.startAt = startAt ? startAt.toISOString() : null;
    next.expiresAt = endAt ? endAt.toISOString() : null;
  } else {
    next.startAt = null;
    next.expiresAt = null;
  }
  if (editingStrategyId && editingStrategyPreserve) {
    next.outcomeStatus = editingStrategyPreserve.outcomeStatus ?? next.outcomeStatus;
    next.outcomeRemark = editingStrategyPreserve.outcomeRemark ?? '';
    next.viewMode = editingStrategyPreserve.viewMode ?? next.viewMode;
    next.viewState = normalizeViewState(editingStrategyPreserve.viewState);
    next.starred = editingStrategyPreserve.starred === true;
  }
  return next;
}

/** 价格下限为 0：算穿或极限值按 0 展示，不拦截创建 */
function clampPriceAtZero(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return n < 0 ? 0 : n;
}

/** 止盈价：盈利 = multiplier×开仓成本 → 价差移动 = multiplier×|价格-止损|；0R=开仓价 */
function calcTakeProfit(open, stop, multiplier = 1) {
  const stopDiff = Math.abs(open - stop);
  const m = Number(multiplier);
  if (!(stopDiff > 0) || !Number.isFinite(m) || m < 0) return null;
  if (m === 0) return clampPriceAtZero(open);
  const move = stopDiff * m;
  const raw = open > stop ? open + move : open - move;
  return clampPriceAtZero(raw);
}

/** 顺势而为止盈：以 from→to 为 1 倍空间，默认 2 倍 */
function calcAssistTakeProfitPrice(from, to, multiple = ASSIST_TAKE_PROFIT_MULTIPLE) {
  const start = Number(from);
  const end = Number(to);
  const m = Number(multiple);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end || !Number.isFinite(m) || m <= 0) {
    return null;
  }
  const tp = start + m * (end - start);
  return Number.isFinite(tp) && tp > 0 ? tp : null;
}

function getPriceDecimalPlacesFromValues(...values) {
  return values.reduce((max, value) => {
    const places = getDecimalPlacesFromInput(String(value ?? ''));
    return Math.max(max, places);
  }, 0);
}

function getAdminPriceDecimalPlacesFromRow(row) {
  const inputDecimals = getPriceDecimalPlacesFromValues(row?.inputPrice, row?.inputStopLoss);
  const storedDecimals = getPriceDecimalPlacesFromValues(
    row?.entryPrice,
    row?.stopLossPrice,
    row?.takeProfitPrice,
    ...(Array.isArray(row?.concessions) ? row.concessions.map((item) => item?.price) : []),
  );
  return Math.max(inputDecimals, storedDecimals);
}

function normalizeReferenceTakeProfitPrice(price) {
  return clampPriceAtZero(price);
}

/** 止盈：普通「止盈小」3R；追模式按做多/做空分别取止盈大 */
function buildReferenceTakeProfitLabel(entryPrice, stopLoss, decimalPlaces, { chase = false, chaseSideOrRow = null } = {}) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) return '—';
  const tp = calcTakeProfit(
    entry,
    stop,
    chase ? getChaseTakeProfitLargeR(chaseSideOrRow) : REF_TAKE_PROFIT_R,
  );
  if (tp == null) return '—';
  const normalized = normalizeReferenceTakeProfitPrice(tp);
  if (normalized == null) return '—';
  const decimals = decimalPlaces ?? getPriceDecimalPlacesFromValues(entryPrice, stopLoss);
  return formatTrimmedFixedDecimals(normalized, decimals);
}

function buildAdminReferenceTakeProfitLabel(entryPrice, stopLoss, decimalPlaces = 0, { chase = false, chaseSideOrRow = null } = {}) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) return '—';
  const tp = calcTakeProfit(
    entry,
    stop,
    chase ? getChaseTakeProfitLargeR(chaseSideOrRow) : REF_TAKE_PROFIT_R,
  );
  if (tp == null) return '—';
  const normalized = normalizeReferenceTakeProfitPrice(tp);
  if (normalized == null) return '—';
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(normalized, decimals);
}

function buildAdminChaseTakeProfitLabel(entryPrice, stopLoss, takeProfitR, decimalPlaces = 0) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) return '—';
  const tp = calcTakeProfit(entry, stop, Number(takeProfitR));
  if (tp == null) return '—';
  const normalized = normalizeReferenceTakeProfitPrice(tp);
  if (normalized == null) return '—';
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(normalized, decimals);
}

/** 趋势立项最佳止盈点位：4.5R，方向随多空（开>止为多，开<止为空） */
function buildAdminBestTakeProfitLabel(entryPrice, stopLoss, decimalPlaces = 0) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) return '—';
  const tp = calcTakeProfit(entry, stop, BEST_TAKE_PROFIT_R);
  if (tp == null) return '—';
  const normalized = normalizeReferenceTakeProfitPrice(tp);
  if (normalized == null) return '—';
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(normalized, decimals);
}

function renderAdminTpSlBlock(modClass, label, value, ariaLabel, {
  copyable = true,
  current = false,
  copyText = null,
} = {}) {
  const text = String(value ?? '').trim() || '—';
  const copyValue = String(copyText ?? text).trim() || text;
  const canCopy = copyable && Boolean(copyValue && copyValue !== '—');
  const className = [
    'admin-item__tp-sl-item',
    modClass,
    canCopy ? 'admin-copy-value' : '',
    current ? 'is-current' : '',
  ].filter(Boolean).join(' ');
  const tag = canCopy ? 'button' : 'span';
  const copyAttrs = canCopy
    ? ` type="button" data-copy-text="${escapeHtml(copyValue)}" title="点击复制" aria-label="复制${escapeHtml(label)} ${escapeHtml(copyValue)}"`
    : ` aria-label="${escapeHtml(ariaLabel)}"`;
  return `<${tag} class="${className}"${copyAttrs}><span class="admin-item__tp-sl-label">${escapeHtml(label)}</span><span class="admin-item__tp-sl-value">${escapeHtml(text)}</span></${tag}>`;
}

/** 止损复制价：沿远离核心点位方向，再让出差值的 2% 空间 */
function buildStopLossCopyLabel(entryPrice, stopLoss, decimalPlaces = 0, spaceMultiple = 1) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) {
    return formatAdminPriceFromValue(stopLoss, decimalPlaces) || '—';
  }
  const stopDiff = Math.abs(entry - stop);
  const awayFromEntry = stop > entry ? 1 : -1;
  const cushioned = clampPriceAtZero(stop + awayFromEntry * (spaceMultiple - 1 + STOP_LOSS_COPY_CUSHION_RATE) * stopDiff);
  if (cushioned == null) return formatAdminPriceFromValue(stopLoss, decimalPlaces) || '—';
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(cushioned, decimals);
}

/** 双倍止损展示价：核心点位到止损的距离放大为 2 倍；无法计算时返回 null */
function buildDoubleStopLossLabel(entryPrice, stopLoss, decimalPlaces = 0) {
  const entry = toNumber(entryPrice);
  const stop = toNumber(stopLoss);
  if (entry == null || stop == null || entry === stop) return null;
  const doubled = clampPriceAtZero(entry + (stop - entry) * DOUBLE_STOP_LOSS_MULTIPLE);
  if (doubled == null) return null;
  const decimals = Math.max(0, Math.min(20, Math.floor(Number(decimalPlaces) || 0)));
  return formatTrimmedFixedDecimals(doubled, decimals);
}

function buildAdminPlanOrderDisplay(row) {
  const core = getTrendCorePrice(row);
  const stop = getTrendStopPrice(row);
  const capital = Number(getAdminTierFixedOpenCost(row));
  const decimalPlaces = getAdminPriceDecimalPlacesFromRow(row);
  if (core == null || stop == null || core === stop || !(capital > 0)) return null;
  const trendSide = getTrendPositionSide(row);
  const side = trendSide === 'short' ? 'long' : 'short';
  const price = stop;
  const planStop = core;
  const qtyRaw = calcQuantityByRisk(capital * PLAN_ORDER_CAPITAL_FACTOR, price, planStop);
  const tp = calcTakeProfit(price, planStop, PLAN_ORDER_TAKE_PROFIT_R);
  if (qtyRaw == null || !(qtyRaw > 0) || tp == null) return null;
  return {
    side,
    price: formatAdminPriceFromValue(price, decimalPlaces) || formatTrimmedFixedDecimals(price, decimalPlaces),
    quantity: formatQuantity(qtyRaw),
    takeProfit: formatAdminPriceFromValue(tp, decimalPlaces) || formatTrimmedFixedDecimals(tp, decimalPlaces),
    stopLoss: formatAdminPriceFromValue(planStop, decimalPlaces) || formatTrimmedFixedDecimals(planStop, decimalPlaces),
  };
}

function renderAdminPlanOrderGridHtml(plan, title) {
  return [
    `<p class="admin-item__plan-title">${escapeHtml(title)}</p>`,
    `<div class="admin-item__plan-order" aria-label="${escapeHtml(title)}">`,
    renderAdminTpSlBlock('admin-item__tp-sl-item--plan-price', '价格', plan.price, `${title}价格`),
    renderAdminTpSlBlock('admin-item__tp-sl-item--plan-qty', '数量', plan.quantity, `${title}数量`),
    renderAdminTpSlBlock('admin-item__tp-sl-item--plan-tp', '止盈', plan.takeProfit, `${title}止盈`),
    renderAdminTpSlBlock('admin-item__tp-sl-item--plan-sl', '止损', plan.stopLoss, `${title}止损`),
    '</div>',
  ].join('');
}

function renderAdminPlanOrderHtml(plan) {
  if (!plan) return '';
  return [
    '<div class="admin-item__plan-group" aria-label="计划委托">',
    renderAdminPlanOrderGridHtml(plan, '止损反开'),
    '</div>',
  ].join('');
}

function renderAdminTakeProfitStopHtml(takeProfitSmallLabel, takeProfitLargeLabel, stopLossLabel, {
  hideTakeProfitLarge = false,
  takeProfitSmallTitle = '止盈小',
  /** 追模式旧布局：止盈大在左、止盈在中（已由三档布局替代） */
  takeProfitLargeOnLeft = false,
  stopLossCopyLabel = null,
  stopLossTitle = '止损',
} = {}) {
  const tpSmallRaw = String(takeProfitSmallLabel ?? '').trim() || '—';
  const tpLargeRaw = String(takeProfitLargeLabel ?? '').trim() || '—';
  const slRaw = String(stopLossLabel ?? '').trim() || '—';
  const slCopyRaw = String(stopLossCopyLabel ?? slRaw).trim() || slRaw;
  const smallTitle = String(takeProfitSmallTitle ?? '').trim() || '止盈小';
  const placeholder = '<span class="admin-item__tp-sl-item admin-item__tp-sl-item--placeholder" aria-hidden="true"></span>';

  let leftBlock;
  let centerBlock;
  if (takeProfitLargeOnLeft) {
    leftBlock = renderAdminTpSlBlock('admin-item__tp-sl-item--tp-small', '止盈大', tpLargeRaw, '止盈大价格');
    centerBlock = renderAdminTpSlBlock('admin-item__tp-sl-item--tp', smallTitle, tpSmallRaw, `${smallTitle}价格`);
  } else if (hideTakeProfitLarge) {
    leftBlock = placeholder;
    centerBlock = renderAdminTpSlBlock('admin-item__tp-sl-item--tp', smallTitle, tpSmallRaw, `${smallTitle}价格`);
  } else {
    // 普通：止盈小 | 止盈大 | 止损
    leftBlock = renderAdminTpSlBlock('admin-item__tp-sl-item--tp-small', smallTitle, tpSmallRaw, `${smallTitle}价格`);
    centerBlock = renderAdminTpSlBlock('admin-item__tp-sl-item--tp', '止盈大', tpLargeRaw, '止盈大价格');
  }

  return [
    '<div class="admin-item__tp-sl" aria-label="止盈止损">',
    leftBlock,
    centerBlock,
    renderAdminTpSlBlock('admin-item__tp-sl-item--sl', stopLossTitle, slRaw, `${stopLossTitle}价格`, {
      copyText: slCopyRaw,
    }),
    '</div>',
  ].join('');
}

function calcAdjustedOpenPrice(open, stop, decimalPlaces) {
  return Number(formatFixedDecimals(open, decimalPlaces));
}

/** 趋势立项让利价；reverse 仅用于兼容旧数据重算 */
function calcConcessionalEntryPrice(entryPrice, stopLoss, rate, decimalPlaces, reverse = false) {
  const stopDiff = Math.abs(entryPrice - stopLoss);
  if (!(stopDiff > 0) || !Number.isFinite(rate)) return null;
  const awayFromStop = entryPrice > stopLoss ? 1 : -1;
  const direction = reverse ? -awayFromStop : awayFromStop;
  const price = clampPriceAtZero(entryPrice + direction * rate * stopDiff);
  if (price == null) return null;
  return Number(formatFixedDecimals(price, decimalPlaces));
}

function calcQuantityByRisk(openCost, entryPrice, stopLoss) {
  const stopDiff = Math.abs(entryPrice - stopLoss);
  if (!(stopDiff > 0) || openCost == null || !(openCost > 0)) return null;
  return openCost / stopDiff;
}

function isDisplayRateConfig(rateConfig) {
  const { rate, display } = normalizeConcessionRateConfig(rateConfig);
  return Number(rate) !== 0 || display === true;
}

function isFundedRateConfig(rateConfig) {
  const config = normalizeConcessionRateConfig(rateConfig);
  return !config.reuseMinTierCost && isDisplayRateConfig(rateConfig);
}

function countDisplayRateConfigs(rates) {
  if (!Array.isArray(rates)) return 0;
  return rates.filter(isDisplayRateConfig).length;
}

function countFundedRateConfigs(rates) {
  if (!Array.isArray(rates)) return 0;
  return rates.filter(isFundedRateConfig).length;
}

function getMinFundedTierCostShare(rates) {
  if (!Array.isArray(rates) || !rates.length) return null;
  const funded = rates
    .map((rateConfig) => normalizeConcessionRateConfig(rateConfig))
    .filter((config) => !config.reuseMinTierCost && Number.isFinite(config.rate));
  if (!funded.length) return null;
  funded.sort((a, b) => a.rate - b.rate);
  const minFunded = funded[0];
  if (minFunded.costShare != null) return minFunded.costShare;
  const fundedCount = countFundedRateConfigs(rates);
  return fundedCount > 0 ? 1 / fundedCount : null;
}

function getTierOpenCostBudget(openCostTotal, costShare) {
  const total = Number(openCostTotal);
  const share = Number(costShare);
  if (!(total > 0) || !(share > 0)) return null;
  return total * share;
}

function resolveTierOpenCost(openCostTotal, costShare, fixedTierOpenCost = null) {
  const fixed = Number(fixedTierOpenCost);
  if (Number.isFinite(fixed) && fixed > 0) return fixed;
  return getTierOpenCostBudget(openCostTotal, costShare);
}

function formatConcessionPercent(rate) {
  const n = Number(rate);
  if (Math.abs(n - 0.5) < 1e-9) return '50%（手动）';
  const pct = Math.round(n * 100);
  if (!Number.isFinite(pct)) return '—';
  if (pct < 0) return `-${String(Math.abs(pct)).padStart(2, '0')}%`;
  return `${String(pct).padStart(2, '0')}%`;
}

function getTrendConcessionLabel(rate) {
  const matched = CONCESSION_RATES.find((item) => Math.abs(Number(item.rate) - Number(rate)) < 1e-9);
  return matched?.label || formatConcessionPercent(rate);
}

function getChaseConcessionLabel(rate, sideOrRow = null) {
  const defs = sideOrRow != null
    ? getChaseDisplayTierDefs(sideOrRow)
    : [...CHASE_LONG_TIER_DEFS, ...CHASE_SHORT_TIER_DEFS, ...PREVIOUS_CHASE_TIER_DEFS, ...LEGACY_CHASE_TIER_DEFS];
  const matched = defs.find((item) => Math.abs(Number(item.rate) - Number(rate)) < 1e-9);
  return matched?.label || formatConcessionPercent(rate);
}

function formatCounterTrendRate(rate) {
  const n = Number(rate);
  if (!Number.isFinite(n)) return '—';
  const rounded = Math.round(n);
  if (Math.abs(n - rounded) < 1e-9) return `${rounded}R`;
  return `${String(Number(n.toFixed(2)))}R`;
}

/** -20% / 00% / 20% 统一标记为 best三选一 */
const BEST_CONCESSION_RATE_MAX = 0.2;

function isBestConcessionRate(rate) {
  const n = Number(rate);
  return Number.isFinite(n) && Math.abs(n) <= BEST_CONCESSION_RATE_MAX + 1e-9;
}

function withBestConcessionLabel(label, rate) {
  const text = String(label ?? '');
  if (!isBestConcessionRate(rate)) return text;
  if (
    text.includes('（best三选一）')
    || text.includes('（best）')
    || text.includes('（三选一）')
  ) return text;
  return `${text}（best三选一）`;
}

function stripRateAnnotation(label) {
  // 仅去掉 best/三选一 注解；保留「手动」等业务标注
  return String(label ?? '')
    .replace(/\s*[（(](?:best三选一|best|三选一)[）)]/gi, '')
    .trim();
}

function getDisplayConcessionItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => Number(item.rate) !== 0 || item.display === true)
    .slice()
    .sort((a, b) => Number(a.rate) - Number(b.rate));
}

/** 档位统一：可用本金多的在前（数量大≈本金多）；无有效数量时按让利从高到低 */
function sortConcessionItemsCapitalDesc(items) {
  return (Array.isArray(items) ? items : []).slice().sort((a, b) => {
    const qa = toNumber(String(a?.quantity ?? '').replace(/,/g, ''));
    const qb = toNumber(String(b?.quantity ?? '').replace(/,/g, ''));
    if (qa != null && qb != null && Math.abs(qa - qb) > 1e-12) return qb - qa;
    return Number(b?.rate) - Number(a?.rate);
  });
}

function normalizeConcessionRateConfig(rateConfig) {
  if (rateConfig && typeof rateConfig === 'object') {
    const costShare = Number(rateConfig.costShare);
    const capitalFactor = Number(rateConfig.capitalFactor);
    return {
      rate: Number(rateConfig.rate),
      display: rateConfig.display === true,
      costShare: Number.isFinite(costShare) && costShare > 0 ? costShare : null,
      capitalFactor: Number.isFinite(capitalFactor) && capitalFactor > 0 ? capitalFactor : null,
      reuseMinTierCost: rateConfig.reuseMinTierCost === true,
    };
  }
  return {
    rate: Number(rateConfig),
    display: false,
    costShare: null,
    capitalFactor: null,
    reuseMinTierCost: false,
  };
}

function buildConcessionItems(entryPrice, stopLoss, openCostTotal, decimalPlaces, rates = getConcessionRates(), reverse = false, options = {}) {
  const fixedTierOpenCost = options?.fixedTierOpenCost ?? null;
  const fundedCount = countFundedRateConfigs(rates);
  const minFundedShare = getMinFundedTierCostShare(rates);
  const items = [];
  const rawQtys = [];
  for (const rateConfig of rates) {
    const { rate, display, costShare, capitalFactor, reuseMinTierCost } = normalizeConcessionRateConfig(rateConfig);
    const price = calcConcessionalEntryPrice(entryPrice, stopLoss, rate, decimalPlaces, reverse);
    const share = reuseMinTierCost
      ? minFundedShare
      : (costShare != null ? costShare : (fundedCount > 0 ? 1 / fundedCount : null));
    let tierOpenCost = share != null && share > 0
      ? resolveTierOpenCost(openCostTotal, share, fixedTierOpenCost)
      : null;
    // 固定每档本金时，再按档位 capitalFactor 缩放（1/2、1/4、1/8、1/16）
    if (
      tierOpenCost != null
      && Number.isFinite(Number(fixedTierOpenCost))
      && Number(fixedTierOpenCost) > 0
      && capitalFactor != null
      && capitalFactor !== 1
    ) {
      tierOpenCost *= capitalFactor;
    }
    const qty = price == null ? null : calcQuantityByRisk(tierOpenCost, price, stopLoss);
    if (price == null || qty == null) continue;
    const item = {
      rate,
      price: formatTrimmedFixedDecimals(price, decimalPlaces),
      quantity: '',
    };
    if (display) item.display = true;
    if (reuseMinTierCost) item.reuseMinTierCost = true;
    items.push(item);
    rawQtys.push(qty);
  }
  return applyDatasetQuantityFormat(items, rawQtys);
}

function reverseConcessionPriceQty(displayItems) {
  if (!Array.isArray(displayItems) || displayItems.length < 2) return displayItems;
  const prices = displayItems.map((item) => item.price);
  const quantities = displayItems.map((item) => item.quantity);
  prices.reverse();
  quantities.reverse();
  return displayItems.map((item, index) => ({
    ...item,
    price: prices[index],
    quantity: quantities[index],
  }));
}

function isCounterTrendHighRate(rate) {
  const n = Number(rate);
  return Number.isFinite(n) && n > COUNTER_TREND_COLLAPSED_MAX_RATE + 1e-9;
}

function isCounterTrendRatesExpanded(strategyId) {
  return expandedCounterTrendIds.has(String(strategyId ?? '').trim());
}

function filterCounterTrendConcessionItems(items, expanded) {
  if (!Array.isArray(items)) return [];
  if (expanded) return items;
  return items.filter((item) => {
    if (item?.isMidpoint) return false;
    return !isCounterTrendHighRate(item?.rate);
  });
}

function renderCounterTrendFoldLinkHtml(strategyId) {
  const id = escapeHtml(String(strategyId ?? '').trim());
  if (!id) return '';
  const expanded = isCounterTrendRatesExpanded(strategyId);
  const label = expanded ? '收起' : '展开';
  const action = expanded ? 'collapse' : 'expand';
  return `<button type="button" class="admin-concession__fold-link" data-counter-fold="${action}" data-id="${id}" aria-expanded="${expanded ? 'true' : 'false'}" aria-label="${expanded ? '收起中间值与高倍数' : '展开中间值与高倍数'}">${label}<span class="admin-concession__fold-caret" aria-hidden="true">${expanded ? '▴' : '▾'}</span></button>`;
}

function renderCounterTrendSideActionsHtml(strategyId, item) {
  const id = escapeHtml(String(strategyId ?? '').trim());
  const rateNum = Number(item?.rate);
  const rateLabel = String(item?.rateLabel ?? '').trim().toUpperCase();
  const isSRow = rateLabel === 'S' || rateLabel === 'R';
  if (!id || isSRow || item?.isMidpoint) {
    return '<span class="admin-concession__actions"></span>';
  }
  const rate = escapeHtml(String(Number.isFinite(rateNum) ? rateNum : '').trim());
  const price = escapeHtml(String(item?.price ?? '').trim());
  const isLowR = Math.abs(rateNum - 1) < 1e-9 || Math.abs(rateNum - 2) < 1e-9;
  if (isLowR) {
    return '<span class="admin-concession__actions"></span>';
  }
  // 只显示与原趋势相反的一侧：原单做空→只做多；原单做多→只做空
  const parentRow = (Array.isArray(latestAdminRows) ? latestAdminRows : [])
    .find((row) => String(row?.id ?? '').trim() === String(strategyId ?? '').trim());
  if (!parentRow) {
    return '<span class="admin-concession__actions"></span>';
  }
  const trendSide = getTrendPositionSide(parentRow);
  const counterSide = trendSide === 'short' ? 'long' : 'short';
  const sideClass = counterSide === 'long'
    ? 'admin-concession__side-btn--long'
    : 'admin-concession__side-btn--short';
  const sideLabel = counterSide === 'long' ? '做多' : '做空';
  return [
    '<span class="admin-concession__actions">',
    `<button type="button" class="admin-concession__side-btn ${sideClass}" data-counter-side-action="${counterSide}" data-id="${id}" data-rate="${rate}" data-price="${price}" title="创建趋势辅助（${sideLabel}）">${sideLabel}</button>`,
    '</span>',
  ].join('');
}

function getCounterTrendDisplayItems(row) {
  const { items } = buildCounterTrendConcessions(row);
  return getDisplayConcessionItems(items).slice().reverse();
}

function findCounterTrendItemIndex(items, rate, price) {
  const rateNum = Number(rate);
  const priceNum = toNumber(price);
  let index = (Array.isArray(items) ? items : []).findIndex((item) => (
    Number.isFinite(rateNum) && Math.abs(Number(item.rate) - rateNum) < 1e-9
  ));
  if (index < 0 && priceNum != null) {
    index = items.findIndex((item) => toNumber(item.price) === priceNum);
  }
  return index;
}

/** 可见整档 + 最高档之上一档（如 10 之上用 20）用于两档中间止损，即使更高档未展示 */
function getCounterTrendGeometryFullRates() {
  const visible = [...COUNTER_TREND_ENTRY_MULTIPLES, ...COUNTER_TREND_PRICE_ONLY_MULTIPLES]
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);
  if (!visible.length) return [];
  const top = visible[visible.length - 1];
  const impliedNext = top * 2;
  if (!(impliedNext > top)) return visible;
  return [...visible, impliedNext];
}

function findCounterTrendRateNeighbors(rate) {
  const rates = getCounterTrendGeometryFullRates();
  const rateNum = Number(rate);
  const idx = rates.findIndex((item) => Math.abs(item - rateNum) < 1e-9);
  if (idx < 0) return null;
  return {
    higher: idx < rates.length - 1 ? rates[idx + 1] : null,
    lower: idx > 0 ? rates[idx - 1] : null,
  };
}

/**
 * 开仓=当前整档；止损=当前档与更高一档的中间值（如 5↔10→7.5，10↔20→15）；
 * 止盈在创建时统一为 S（原趋势开仓价）。
 */
function findCounterTrendNeighborPrices(row, rate, price) {
  const displayItems = getCounterTrendDisplayItems(row);
  if (!displayItems.length) return null;
  const index = findCounterTrendItemIndex(displayItems, rate, price);
  if (index < 0) return null;
  const current = displayItems[index];
  const entryPrice = toNumber(current?.price);
  if (entryPrice == null) return null;
  if (current?.isMidpoint) return null;

  const currentRate = Number(current?.rate);
  const parentEntry = toNumber(row?.entryPrice);
  const parentStop = toNumber(row?.stopLossPrice);
  const rateNeighbors = findCounterTrendRateNeighbors(
    Number.isFinite(currentRate) ? currentRate : rate,
  );
  const higherRate = rateNeighbors?.higher;
  if (
    !Number.isFinite(currentRate)
    || !Number.isFinite(higherRate)
    || higherRate === currentRate
    || parentEntry == null
    || parentStop == null
  ) {
    return null;
  }

  // 止损统一取两档中间值（当前档 ↔ 更高一档）
  const midRate = (currentRate + higherRate) / 2;
  const stopPrice = calcTakeProfit(parentEntry, parentStop, midRate);
  if (stopPrice == null) return null;

  return {
    currentPrice: entryPrice,
    stopLong: stopPrice,
    stopShort: stopPrice,
    takeProfitLong: null,
    takeProfitShort: null,
    isMidpoint: false,
    currentRate,
    decimalPlaces: getAdminPriceDecimalPlacesFromRow(row),
  };
}

function buildTierAssistRecord({
  parentRow,
  side,
  entryPrice,
  stopLoss,
  takeProfit,
  rate,
  decimalPlaces,
}) {
  const name = String(parentRow?.strategyName ?? '').trim() || 'test';
  const openCostTotal = getOpenCostTotal();
  const tierOpenCost = getAdminTierFixedOpenCost(name);
  const concessionItems = buildConcessionItems(
    entryPrice,
    stopLoss,
    openCostTotal,
    decimalPlaces,
    TIER_ASSIST_RATES,
    false,
    { fixedTierOpenCost: tierOpenCost },
  );
  if (!concessionItems.length) return null;
  const primaryItem = concessionItems[0];
  const entryLabel = formatTrimmedFixedDecimals(entryPrice, decimalPlaces);
  const stopLabel = formatTrimmedFixedDecimals(stopLoss, decimalPlaces);
  const tpLabel = formatTrimmedFixedDecimals(takeProfit, decimalPlaces);
  const timeRange = getCounterTrendTimeRange(parentRow);
  const timeframe = normalizeTimeframeMode(parentRow?.timeframe);
  const timeframeMinutes = Number(parentRow?.timeframeMinutes) > 0
    ? Number(parentRow.timeframeMinutes)
    : getTimeframeMinutes(timeframe);
  const validPeriods = getStrategyDurationPeriods(name, timeframe);
  const durationMinutes = timeframeMinutes * validPeriods;
  const rateNum = Number(rate);
  const description = String(parentRow?.description ?? '').trim();

  return {
    strategyName: name,
    description,
    positionSide: side,
    inputPrice: entryLabel,
    inputStopLoss: stopLabel,
    entryPrice: primaryItem.price,
    quantity: primaryItem.quantity,
    takeProfitPrice: tpLabel,
    stopLossPrice: stopLabel,
    openCost: tierOpenCost,
    openCostMultiplier: OPEN_COST_MULTIPLIER_DEFAULT,
    openCostTotal,
    tierCount: TIER_ASSIST_RATES.length,
    tradeMode: TRADE_MODE_NORMAL,
    grade: getStrategyGradeFromOpenCost(tierOpenCost, openCostTotal, TIER_ASSIST_RATES.length),
    priceAdjustmentRate: 0,
    priceAdjustment: '0',
    concessions: concessionItems,
    takeProfitRMultiple: TIER_ASSIST_TAKE_PROFIT_MULTIPLE,
    timeframe,
    timeframeMinutes,
    timeframeLabel: getTimeframeLabel(timeframe),
    validPeriods,
    durationMinutes,
    startAt: timeRange?.startAt ? timeRange.startAt.toISOString() : null,
    expiresAt: timeRange?.endAt ? timeRange.endAt.toISOString() : null,
    outcomeStatus: 'pending',
    viewMode: STRATEGY_VIEW_MODE_TREND,
    viewState: {
      kind: 'tier_assist',
      ...(Number.isFinite(rateNum) ? { sourceRate: rateNum } : {}),
    },
  };
}

let isCreatingTierAssist = false;

function collectTierAssistIdsByName(rows, strategyName) {
  const key = getStrategyNameKey(strategyName);
  if (!key || key === '未命名') return [];
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => getStrategyNameKey(row?.strategyName) === key)
    .filter((row) => getAdminStrategyTypeInfo(row).type === 'tier_assist')
    .map((row) => String(row?.id ?? '').trim())
    .filter(Boolean);
}

async function deleteExistingTierAssistsForName(strategyName) {
  const rawName = String(strategyName ?? '').trim();
  const key = getStrategyNameKey(rawName);
  if (!key || key === '未命名') return 0;

  let ids = collectTierAssistIdsByName(latestAdminRows, rawName);
  try {
    const params = [
      'select=id,strategy_name,concessions,take_profit_r_multiple',
      'order=created_at.desc',
    ];
    if (rawName) {
      params.push(`strategy_name=ilike.${encodeURIComponent(rawName)}`);
    }
    const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?${params.join('&')}`, {
      headers: getSupabaseHeaders(),
    });
    if (res.ok) {
      const rows = await res.json();
      const mapped = Array.isArray(rows) ? rows.map(fromDbRecord) : [];
      ids = Array.from(new Set([
        ...ids,
        ...collectTierAssistIdsByName(mapped, rawName),
      ]));
    }
  } catch (err) {
    console.error('[tier-assist-lookup]', err);
  }

  if (!ids.length) return 0;
  await deleteStrategies(ids);
  return ids.length;
}

async function createTierAssistFromCounterAction(parentRow, side, rate, price) {
  if (isCreatingTierAssist) return;
  if (getAdminStrategyTypeInfo(parentRow).type !== 'trend') return;
  const trendSide = getTrendPositionSide(parentRow);
  const expectedSide = trendSide === 'short' ? 'long' : 'short';
  if (side !== expectedSide) {
    showToast(trendSide === 'short' ? '原趋势做空，仅可创建做多辅助' : '原趋势做多，仅可创建做空辅助');
    return;
  }
  const neighbors = findCounterTrendNeighborPrices(parentRow, rate, price);
  if (!neighbors || neighbors.currentPrice == null) {
    showToast('无法定位当前档位');
    return;
  }
  const entryPrice = neighbors.currentPrice;
  const stopLoss = side === 'long' ? neighbors.stopLong : neighbors.stopShort;
  // 止盈统一为 S = 原趋势开仓价
  const takeProfit = toNumber(parentRow?.entryPrice);
  if (stopLoss == null || takeProfit == null) {
    showToast('缺少相邻档位价格，无法创建');
    return;
  }
  if (side === 'long') {
    if (!(entryPrice > stopLoss) || !(takeProfit > entryPrice)) {
      showToast('做多需满足：止损 < 开仓 < 止盈');
      return;
    }
  } else if (!(entryPrice < stopLoss) || !(takeProfit < entryPrice)) {
    showToast('做空需满足：止盈 < 开仓 < 止损');
    return;
  }

  const record = buildTierAssistRecord({
    parentRow,
    side,
    entryPrice,
    stopLoss,
    takeProfit,
    rate: neighbors.currentRate ?? rate,
    decimalPlaces: Math.max(3, neighbors.decimalPlaces || 0),
  });
  if (!record) {
    showToast('无法生成趋势辅助档位');
    return;
  }
  if (!record.startAt || !record.expiresAt) {
    const fallbackTime = buildFallbackTimeRange();
    record.startAt = fallbackTime.startAt;
    record.expiresAt = fallbackTime.expiresAt;
    record.timeframe = fallbackTime.timeframe;
    record.timeframeMinutes = fallbackTime.timeframeMinutes;
    record.timeframeLabel = fallbackTime.timeframeLabel;
    record.validPeriods = fallbackTime.validPeriods;
    record.durationMinutes = fallbackTime.durationMinutes;
  }

  isCreatingTierAssist = true;
  try {
    await deleteExistingTierAssistsForName(parentRow?.strategyName);
    await createStrategy(record);
    showToast(side === 'long' ? '已创建趋势辅助（做多）' : '已创建趋势辅助（做空）');
    await renderAdminList();
  } catch (err) {
    console.error('[tier-assist-create]', err);
    const detail = String(err?.message || '').trim();
    showToast(detail && detail.length < 80 ? `创建失败：${detail}` : '创建趋势辅助失败');
  } finally {
    isCreatingTierAssist = false;
  }
}

function renderConcessionRowHtml({
  rowClass,
  item,
  rateLabel,
  stop,
  hideQuantity = false,
  hideStop = false,
  strikeRate = false,
  copyableNumbers = false,
  extraClass = '',
  sideActionsHtml = '',
  selectable = false,
  strategyId = '',
}) {
  const rateClass = strikeRate
    ? `${rowClass}__rate ${rowClass}__rate--strike`
    : `${rowClass}__rate`;
  const priceHtml = copyableNumbers
    ? renderCopyableNumberHtml(item.price, `${rowClass}__price`)
    : `<span class="${rowClass}__price">${escapeHtml(item.price)}</span>`;
  const hasSideActions = Boolean(String(sideActionsHtml ?? '').trim());
  const qtyHtml = hasSideActions
    ? sideActionsHtml
    : (hideQuantity
      ? `<span class="${rowClass}__qty"></span>`
      : (copyableNumbers
        ? renderCopyableNumberHtml(item.quantity, `${rowClass}__qty`)
        : `<span class="${rowClass}__qty">${escapeHtml(item.quantity)}</span>`));
  const stopHtml = hideStop
    ? ''
    : (copyableNumbers
      ? renderCopyableNumberHtml(stop, `${rowClass}__stop`)
      : `<span class="${rowClass}__stop">${stop}</span>`);
  const selectableClass = selectable ? ` ${rowClass}--selectable is-selectable` : '';
  const rowExtra = extraClass ? ` ${extraClass}` : '';
  const rateNum = Number(item?.rate);
  const rateSelectClass = selectable ? ` ${rowClass}__rate--select` : '';
  const rateSelectAttrs = selectable
    ? [
      ' data-admin-concession-select',
      ` data-id="${escapeHtml(String(strategyId ?? '').trim())}"`,
      ` data-rate="${escapeHtml(Number.isFinite(rateNum) ? String(rateNum) : '')}"`,
      ` data-price="${escapeHtml(String(item?.price ?? '').trim())}"`,
      ' role="button"',
      ' tabindex="0"',
      ' title="点击设为当前"',
    ].join('')
    : '';
  return [
    `<div class="${rowClass}${selectableClass}${rowExtra}">`,
    `<span class="${rateClass}${rateSelectClass}"${rateSelectAttrs}>${escapeHtml(rateLabel)}</span>`,
    priceHtml,
    qtyHtml,
    stopHtml,
    '</div>',
  ].join('');
}

function renderConcessionsHtml({
  prefix,
  items,
  stopLabel,
  stopHeaderLabel = '止损价格',
  rateHeaderLabel = '档位',
  rateHeaderSuffixHtml = '',
  priceHeaderLabel = '价格',
  qtyHeaderPrefixHtml = '',
  qtyHeaderLabel = null,
  wrapperClass,
  reverseOrder = false,
  sortByRateAsc = false,
  sortByChaseDisplayOrder = false,
  chaseSideOrRow = null,
  reversePriceQty = false,
  assistLabels = false,
  formatRate = formatConcessionPercent,
  groupBestPeers = false,
  hideStopColumn = false,
  sideActionsMode = false,
  sideActionsStrategyId = '',
  actionsHeaderHtml = '',
  selectableStrategyId = '',
  isCurrentItem = null,
}) {
  let displayItems = getDisplayConcessionItems(items);
  if (reverseOrder) {
    // 趋势力预测等：按倍数从高到低
    displayItems = displayItems.slice().reverse();
  } else if (sortByChaseDisplayOrder) {
    // 追模式：按做多/做空各自档位定义倒序展示（-50%、-20%、20%）
    displayItems = sortChaseConcessionItemsForDisplay(displayItems, chaseSideOrRow);
  } else if (sortByRateAsc) {
    displayItems = displayItems.slice().sort((a, b) => Number(a.rate) - Number(b.rate));
  } else if (!sideActionsMode && !assistLabels && displayItems.some((item) => toNumber(String(item?.quantity ?? '').replace(/,/g, '')) != null)) {
    // 趋势立项 / 趋势辅助：可用本金多的在前
    displayItems = sortConcessionItemsCapitalDesc(displayItems);
  }
  if (reversePriceQty) displayItems = reverseConcessionPriceQty(displayItems);
  if (!displayItems.length) return '';
  const stop = escapeHtml(String(stopLabel ?? '').trim() || '—');
  const stopHeader = escapeHtml(String(stopHeaderLabel ?? '').trim() || '止损价格');
  const rateHeader = escapeHtml(String(rateHeaderLabel ?? '').trim() || '档位');
  const rowClass = `${prefix}-concession`;
  const rateFormatter = assistLabels
    ? (rate) => getAssistTierLabel(rate)
    : (formatRate === formatConcessionPercent ? getTrendConcessionLabel : formatRate);
  let wrapper = hideStopColumn
    ? `${wrapperClass} ${wrapperClass}--no-stop`.trim()
    : wrapperClass;
  if (sideActionsMode) {
    wrapper = `${wrapper} ${wrapperClass}--side-actions`.trim();
  }
  const selectId = String(selectableStrategyId || sideActionsStrategyId || '').trim();

  const buildRow = (item) => {
    const hasCustomRateLabel = item != null && Object.prototype.hasOwnProperty.call(item, 'rateLabel');
    const formatted = item?.isMidpoint
      ? ''
      : (hasCustomRateLabel ? String(item.rateLabel ?? '') : rateFormatter(item.rate));
    const rateLabel = prefix === 'admin'
      ? stripRateAnnotation(formatted)
      : withBestConcessionLabel(formatted, item.rate);
    const useSideActions = sideActionsMode || item.showSideActions === true;
    const isCurrent = typeof isCurrentItem === 'function'
      ? Boolean(isCurrentItem(item))
      : false;
    const selectable = Boolean(prefix === 'admin' && selectId && !item?.isMidpoint);
    const strikeTrendRow = !assistLabels && shouldStrikeTrendConcessionRate(item.rate);
    const rateSignMod = (prefix !== 'admin'
      && !assistLabels
      && !sideActionsMode
      && !item?.isMidpoint)
      ? getConcessionRateSignMod(item.rate)
      : '';
    const extraClass = [
      isCurrent ? `${rowClass}--current is-current` : '',
      item?.isMidpoint ? `${rowClass}--mid` : '',
      strikeTrendRow ? `${rowClass}--strike` : '',
      rateSignMod ? `${rowClass}--${rateSignMod}` : '',
    ].filter(Boolean).join(' ');
    return renderConcessionRowHtml({
      rowClass,
      item,
      rateLabel,
      stop,
      hideQuantity: item.hideQuantity === true
        || useSideActions
        || (assistLabels && prefix !== 'admin' && shouldHideAssistQuantity(item.rate)),
      hideStop: hideStopColumn,
      strikeRate: (assistLabels && shouldHideAssistQuantity(item.rate)) || strikeTrendRow,
      copyableNumbers: prefix === 'admin',
      extraClass,
      sideActionsHtml: useSideActions && prefix === 'admin'
        ? renderCounterTrendSideActionsHtml(sideActionsStrategyId, item)
        : '',
      selectable,
      strategyId: selectId,
    });
  };

  let bodyHtml = '';
  if (groupBestPeers) {
    const chunks = [];
    let bestChunk = [];
    const flushBest = () => {
      if (!bestChunk.length) return;
      chunks.push([
        `<div class="${prefix}-concession-best-group" aria-label="平级三选一">`,
        bestChunk.map(buildRow).join(''),
        '</div>',
      ].join(''));
      bestChunk = [];
    };
    for (const item of displayItems) {
      if (isBestConcessionRate(item.rate)) {
        bestChunk.push(item);
      } else {
        flushBest();
        chunks.push(buildRow(item));
      }
    }
    flushBest();
    bodyHtml = chunks.join('');
  } else {
    bodyHtml = displayItems.map(buildRow).join('');
  }

  const suffixHtml = String(rateHeaderSuffixHtml ?? '').trim();
  const rateHeaderInner = suffixHtml
    ? `${rateHeader}${suffixHtml}`
    : rateHeader;
  const priceHeaderInner = escapeHtml(String(priceHeaderLabel ?? '').trim());
  const qtyPrefixHtml = String(qtyHeaderPrefixHtml ?? '').trim();
  const qtyHeaderInner = qtyHeaderLabel != null
    ? escapeHtml(String(qtyHeaderLabel))
    : (qtyPrefixHtml ? `${qtyPrefixHtml}数量` : '数量');

  return [
    `<div class="${wrapper}" aria-label="${assistLabels ? '顺势而为位置' : '档位'}">`,
    `<div class="${rowClass} ${rowClass}--head">`,
    `<span class="${rowClass}__rate">${rateHeaderInner}</span>`,
    `<span class="${rowClass}__price">${priceHeaderInner}</span>`,
    sideActionsMode
      ? `<span class="${rowClass}__actions">${String(actionsHeaderHtml ?? '').trim() || qtyHeaderInner}</span>`
      : `<span class="${rowClass}__qty">${qtyHeaderInner}</span>`,
    hideStopColumn ? '' : `<span class="${rowClass}__stop">${stopHeader}</span>`,
    '</div>',
    bodyHtml,
    '</div>',
  ].join('');
}

function formatAdminConcessionItems(items, priceDecimalPlaces = 0) {
  if (!Array.isArray(items)) return [];
  const decimals = getQuantityDecimalsFromDataset(items.map((item) => item?.quantity));
  return items.map((item) => ({
    ...item,
    price: formatAdminPriceFromValue(item?.price, priceDecimalPlaces),
    quantity: formatQuantityFromValue(item?.quantity, decimals),
  }));
}

function renderAdminConcessionsHtml(concessions, stopLabel, options = {}) {
  const priceDecimalPlaces = options.priceDecimalPlaces ?? 0;
  const hideStopColumn = options.hideStopColumn !== false;
  return renderConcessionsHtml({
    prefix: 'admin',
    items: formatAdminConcessionItems(concessions, priceDecimalPlaces),
    stopLabel: hideStopColumn ? '' : formatAdminPriceFromValue(stopLabel, priceDecimalPlaces),
    stopHeaderLabel: options.stopHeaderLabel,
    rateHeaderLabel: options.rateHeaderLabel,
    rateHeaderSuffixHtml: options.rateHeaderSuffixHtml,
    priceHeaderLabel: options.priceHeaderLabel,
    qtyHeaderPrefixHtml: options.qtyHeaderPrefixHtml,
    qtyHeaderLabel: options.qtyHeaderLabel,
    wrapperClass: 'admin-item__concessions',
    reversePriceQty: options.reversePriceQty === true,
    reverseOrder: options.reverseOrder === true,
    sortByRateAsc: options.sortByRateAsc === true,
    sortByChaseDisplayOrder: options.sortByChaseDisplayOrder === true,
    chaseSideOrRow: options.chaseSideOrRow ?? null,
    assistLabels: options.assistLabels === true,
    formatRate: options.formatRate,
    groupBestPeers: options.groupBestPeers !== false,
    hideStopColumn,
    sideActionsMode: options.sideActionsMode === true,
    sideActionsStrategyId: options.sideActionsStrategyId || '',
    actionsHeaderHtml: options.actionsHeaderHtml || '',
    selectableStrategyId: options.selectableStrategyId || options.sideActionsStrategyId || '',
    isCurrentItem: typeof options.isCurrentItem === 'function' ? options.isCurrentItem : null,
  });
}

function getStartDateTime(startValue) {
  const parsed = parseStartSlotValue(startValue);
  if (parsed) return parsed;

  const startMins = minutesFromValue(startValue);
  if (startMins == null) return null;

  const mode = getTimeframeMode();
  const slots = getTimeSlotsByMode(mode);
  const match = slots.find((slot) => minutesFromValue(slot.time) === startMins);
  if (match) return new Date(match.at.getTime());

  const now = new Date();
  const startAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  startAt.setMinutes(startMins);
  if (startMins > now.getHours() * 60 + now.getMinutes()) {
    startAt.setDate(startAt.getDate() - 1);
  }
  return startAt;
}

function buildTrendFollowingStrategy(open, stop, startTimeValue, startTimeLabel, openCost, priceDecimalPlaces, tradeMode = getTradeMode()) {
  const timeframe = getTimeframeMode();
  const unitMin = getTimeframeMinutes(timeframe);
  const reverse = false;
  const adjustedOpen = calcAdjustedOpenPrice(open, stop, priceDecimalPlaces);
  const openCostMultiplier = OPEN_COST_MULTIPLIER_DEFAULT;
  const openCostTotal = getOpenCostTotal(openCostMultiplier) ?? openCost * DEFAULT_TIER_COUNT;
  const quantity = calcQuantityByRisk(openCost, adjustedOpen, stop);
  const primaryConcessionalPrice = calcConcessionalEntryPrice(adjustedOpen, stop, PRICE_ADJUSTMENT_RATE, priceDecimalPlaces, reverse);
  const priceAdjustment = primaryConcessionalPrice == null ? 0 : Math.abs(adjustedOpen - primaryConcessionalPrice);
  const tp = calcTakeProfit(adjustedOpen, stop, TAKE_PROFIT_R_MULTIPLE);
  const tpDecimals = Math.max(0, priceDecimalPlaces);

  const strategyName = getSubmitStrategyName();
  const side = adjustedOpen > stop ? 'long' : 'short';
  const validPeriods = getStrategyDurationPeriods(null, timeframe);
  const spanMinutes = unitMin * validPeriods;
  const startAt = getStartDateTime(startTimeValue);
  const endAt = addPeriodToStart(startTimeValue, spanMinutes);

  const priceLabel = formatTrimmedFixedDecimals(adjustedOpen, priceDecimalPlaces);
  const tpLabel = formatTrimmedFixedDecimals(tp, tpDecimals);
  const stopLabel = formatPrice(stop);
  const concessionRates = getConcessionRates(timeframe, side);
  const concessionItems = buildConcessionItems(adjustedOpen, stop, openCostTotal, priceDecimalPlaces, concessionRates, reverse);
  const primaryItem = concessionItems.find((item) => Math.abs(Number(item.rate) - PRICE_ADJUSTMENT_RATE) < 1e-9);
  const qty = primaryItem?.quantity ?? formatQuantity(quantity);

  const copyText = buildStrategyCopyText({
    price: priceLabel,
    quantity: qty,
    takeProfit: tpLabel,
    stopLoss: stopLabel,
  });
  const record = {
    strategyName,
    description: '',
    positionSide: side,
    inputPrice: formatPrice(open),
    inputStopLoss: formatPrice(stop),
    entryPrice: priceLabel,
    quantity: qty,
    takeProfitPrice: tpLabel,
    stopLossPrice: stopLabel,
    openCost,
    openCostMultiplier,
    openCostTotal,
    tierCount: isChaseMode(timeframe) ? concessionItems.length : DEFAULT_TIER_COUNT,
    tradeMode,
    grade: getStrategyGradeFromOpenCost(openCost, openCostTotal, DEFAULT_TIER_COUNT),
    priceAdjustmentRate: PRICE_ADJUSTMENT_RATE,
    priceAdjustment: formatTrimmedFixedDecimals(priceAdjustment, priceDecimalPlaces),
    concessions: concessionItems,
    takeProfitRMultiple: TAKE_PROFIT_R_MULTIPLE,
    timeframe,
    timeframeMinutes: unitMin,
    timeframeLabel: getTimeframeLabel(timeframe),
    validPeriods,
    durationMinutes: spanMinutes,
    startAt: startAt ? startAt.toISOString() : null,
    expiresAt: endAt ? endAt.toISOString() : null,
    outcomeStatus: 'pending',
    viewMode: STRATEGY_VIEW_MODE_TREND,
  };

  return { copyText, record };
}

function buildStrategy(open, stop, startTimeValue, startTimeLabel, openCost, priceDecimalPlaces, tradeMode = getTradeMode()) {
  return buildTrendFollowingStrategy(open, stop, startTimeValue, startTimeLabel, openCost, priceDecimalPlaces, tradeMode);
}

function generate() {
  const openEl = document.getElementById('open-price-input');
  const stopEl = document.getElementById('stop-price-input');
  const timeEl = document.getElementById('start-time');
  const errEl = document.getElementById('error');

  const open = toNumber(openEl && 'value' in openEl ? openEl.value : '');
  const stop = toNumber(stopEl && 'value' in stopEl ? stopEl.value : '');
  const openCost = getOpenCost();
  const startTime = timeEl && 'value' in timeEl ? String(timeEl.value).trim() : '';
  const startTimeLabel = timeEl ? String(timeEl.selectedOptions?.[0]?.textContent ?? '').trim() : '';
  const tradeMode = getTradeMode();

  if (errEl) errEl.textContent = '';

  if (open === null || stop === null) {
    if (errEl) errEl.textContent = '请输入有效的核心点位与止损点位（数字）。';
    clearStrategyState();
    return;
  }

  if (open <= 0 || stop <= 0) {
    if (errEl) errEl.textContent = '核心点位和止损点位须为大于 0 的数字。';
    clearStrategyState();
    return;
  }

  if (openCost === null) {
    if (errEl) errEl.textContent = '请输入有效的开仓成本（大于 0 的数字）。';
    clearStrategyState();
    return;
  }

  if (open === stop) {
    if (errEl) errEl.textContent = '核心点位与止损点位不能相同，无法计算数量与方向。';
    clearStrategyState();
    return;
  }

  const openRaw = openEl && 'value' in openEl ? String(openEl.value) : '';
  const stopRaw = stopEl && 'value' in stopEl ? String(stopEl.value) : '';
  const priceDecimals = Math.max(getDecimalPlacesFromInput(openRaw), getDecimalPlacesFromInput(stopRaw)) + 1;
  const adjustedOpen = calcAdjustedOpenPrice(open, stop, priceDecimals);
  const takeProfit = calcTakeProfit(adjustedOpen, stop, TAKE_PROFIT_R_MULTIPLE);
  if (!Number.isFinite(adjustedOpen) || adjustedOpen <= 0 || takeProfit == null) {
    if (errEl) errEl.textContent = '核心点位无效，请检查核心点位与止损点位。';
    clearStrategyState();
    return;
  }
  const strategy = buildStrategy(open, stop, startTime, startTimeLabel, openCost, priceDecimals, tradeMode);
  setStrategyState(strategy);
  refreshOrderAdvice(open, stop).then((advice) => {
    if (errEl && advice?.lossStreak >= ORDER_ADVICE_RULES.lossStreakPause) {
      errEl.textContent = `提醒：连续亏损 ${advice.lossStreak} 单，重新分析调整交易系统`;
    }
  });
  logSave('info', '策略已生成，可保存', {
    strategyName: strategy.record?.strategyName,
    hasCopyText: Boolean(strategy.copyText),
    hasRecord: Boolean(strategy.record),
    recordPreview: strategy.record,
  });
}

rebuildStartTimeOptions(null, { scope: 'trend' });
rebuildStartTimeOptions(null, { scope: 'assist' });
bindMobileTimePickerEvents();

const openInput = document.getElementById('open-price-input');
const stopInput = document.getElementById('stop-price-input');
const startTimeSelect = document.getElementById('start-time');
const assistStartTimeSelect = document.getElementById('assist-start-time');

function onEnter(e) {
  if (e.key === 'Enter') generate();
}
if (openInput) openInput.addEventListener('keydown', onEnter);
if (stopInput) stopInput.addEventListener('keydown', onEnter);
if (startTimeSelect) {
  startTimeSelect.addEventListener('keydown', onEnter);
  startTimeSelect.addEventListener('change', () => {
    updateStartTimeTriggerLabel('trend');
    setStartTimeUserPicked(true, 'trend');
    autoGenerateIfReady();
  });
}
if (assistStartTimeSelect) {
  assistStartTimeSelect.addEventListener('change', () => {
    updateStartTimeTriggerLabel('assist');
    setStartTimeUserPicked(true, 'assist');
    autoGenerateAssistIfReady();
  });
}

function autoGenerateIfReady() {
  const openVal = String(openInput?.value ?? '').trim();
  const stopVal = String(stopInput?.value ?? '').trim();
  if (openVal && stopVal) {
    generate();
    return;
  }
  const errEl = document.getElementById('error');
  if (errEl) errEl.textContent = '';
  clearStrategyState();
}

if (openInput) openInput.addEventListener('input', autoGenerateIfReady);
if (stopInput) stopInput.addEventListener('input', autoGenerateIfReady);
const nameInput = document.getElementById('name-input');
if (nameInput) {
  nameInput.addEventListener('input', autoGenerateIfReady);
  nameInput.addEventListener('keydown', onEnter);
}
const remarkInput = document.getElementById('remark-input');
if (remarkInput) {
  remarkInput.addEventListener('input', syncRemarkInputHeight);
  window.addEventListener('resize', syncRemarkInputHeight);
  syncRemarkInputHeight();
}

function resetFrontPage() {
  closeMobileTimePicker();
  setStartTimeUserPicked(false, 'trend');
  clearEditingStrategy();
  setFrontTimeframeMode(getConfiguredDefaultTimeframe(), { refresh: false, scope: 'trend' });
  rebuildStartTimeOptions(null, { scope: 'trend' });
  if (openInput) openInput.value = '';
  if (stopInput) stopInput.value = '';
  if (nameInput) nameInput.value = DEFAULT_STRATEGY_NAME;
  const remarkEl = document.getElementById('remark-input');
  if (remarkEl) remarkEl.value = '';
  syncRemarkInputHeight();
  const errEl = document.getElementById('error');
  if (errEl) errEl.textContent = '';
  clearStrategyState();
}

function clearAssistState() {
  currentAssistCopyText = '';
  currentAssistRecord = null;
}

function resetAssistPage() {
  const descEl = document.getElementById('assist-desc-input');
  const fromEl = document.getElementById('assist-from-input');
  const toEl = document.getElementById('assist-to-input');
  const errEl = document.getElementById('assist-error');
  if (descEl) descEl.value = '';
  if (fromEl) fromEl.value = '';
  if (toEl) toEl.value = '';
  if (errEl) errEl.textContent = '';
  setStartTimeUserPicked(false, 'assist');
  setFrontTimeframeMode(DEFAULT_ASSIST_TIMEFRAME, { refresh: false, scope: 'assist' });
  rebuildStartTimeOptions(null, { scope: 'assist' });
  clearAssistState();
}

function buildAssistStrategy(from, to, openCostTotal, priceDecimalPlaces) {
  const name = getSubmitStrategyName();
  const side = to > from ? 'long' : 'short';
  const stop = from;
  const takeProfit = calcAssistTakeProfitPrice(from, to);
  if (takeProfit == null) return null;
  const stopLabel = formatTrimmedFixedDecimals(stop, priceDecimalPlaces);
  const tpLabel = formatTrimmedFixedDecimals(takeProfit, priceDecimalPlaces);
  const concessionItems = buildAssistConcessionItems(from, to, openCostTotal, priceDecimalPlaces);
  if (!concessionItems.length) return null;
  const primaryItem = concessionItems[0];
  const timeframe = getTimeframeMode('assist');
  const unitMin = getTimeframeMinutes(timeframe);
  const spanMinutes = unitMin * ASSIST_DURATION_PERIODS;
  const timeEl = getStartTimeFieldEls('assist').sel;
  const startValue = timeEl && 'value' in timeEl ? String(timeEl.value).trim() : '';
  const startAt = startValue ? getStartDateTime(startValue) : null;
  const endAt = startValue ? addPeriodToStart(startValue, spanMinutes) : null;
  const openCostMultiplier = OPEN_COST_MULTIPLIER_DEFAULT;
  const openCost = openCostTotal / DEFAULT_TIER_COUNT;

  const description = getStrategyDescription('assist');
  const fromLabel = formatTrimmedFixedDecimals(from, priceDecimalPlaces);
  const copyText = [
    formatAssistStrategyTitle(name),
    ...concessionItems.map((item) => {
      const label = withBestConcessionLabel(getAssistTierLabel(item.rate), item.rate);
      return shouldHideAssistQuantity(item.rate)
        ? `${label}：${item.price}`
        : `${label}：${item.price} / ${item.quantity}`;
    }),
    `止盈价格：${tpLabel}`,
    `止损价格：${fromLabel}`,
    ...(description ? [`描述：${description}`] : []),
  ].join('\n');

  const record = {
    strategyName: name,
    description,
    positionSide: side,
    inputPrice: formatTrimmedFixedDecimals(from, priceDecimalPlaces),
    inputStopLoss: formatTrimmedFixedDecimals(to, priceDecimalPlaces),
    entryPrice: primaryItem.price,
    quantity: primaryItem.quantity,
    takeProfitPrice: tpLabel,
    stopLossPrice: stopLabel,
    openCost,
    openCostMultiplier,
    openCostTotal,
    tierCount: DEFAULT_TIER_COUNT,
    tradeMode: TRADE_MODE_NORMAL,
    grade: getStrategyGradeFromOpenCost(openCost, openCostTotal, DEFAULT_TIER_COUNT),
    priceAdjustmentRate: 0,
    priceAdjustment: '0',
    concessions: concessionItems,
    takeProfitRMultiple: ASSIST_TAKE_PROFIT_MULTIPLE,
    timeframe,
    timeframeMinutes: unitMin,
    timeframeLabel: getTimeframeLabel(timeframe),
    validPeriods: ASSIST_DURATION_PERIODS,
    durationMinutes: spanMinutes,
    startAt: startAt ? startAt.toISOString() : null,
    expiresAt: endAt ? endAt.toISOString() : null,
    outcomeStatus: 'pending',
    viewMode: STRATEGY_VIEW_MODE_TREND,
  };

  return { copyText, record };
}

function generateAssist() {
  const fromEl = document.getElementById('assist-from-input');
  const toEl = document.getElementById('assist-to-input');
  const timeEl = getStartTimeFieldEls('assist').sel;
  const errEl = document.getElementById('assist-error');
  const from = toNumber(fromEl && 'value' in fromEl ? fromEl.value : '');
  const to = toNumber(toEl && 'value' in toEl ? toEl.value : '');
  const startTime = timeEl && 'value' in timeEl ? String(timeEl.value).trim() : '';
  const openCostTotal = getOpenCostTotal();

  if (errEl) errEl.textContent = '';

  if (from == null || to == null) {
    if (errEl) errEl.textContent = '请输入有效的 from 与 to（数字）。';
    clearAssistState();
    return;
  }
  if (!(from > 0) || !(to > 0)) {
    if (errEl) errEl.textContent = 'from 和 to 须为大于 0 的数字。';
    clearAssistState();
    return;
  }
  if (from === to) {
    if (errEl) errEl.textContent = 'from 与 to 不能相同。';
    clearAssistState();
    return;
  }
  if (!startTime) {
    if (errEl) errEl.textContent = '请选择开始时间。';
    clearAssistState();
    return;
  }

  const priceDecimals = Math.max(3, getPriceDecimalPlacesFromValues(fromEl?.value, toEl?.value));
  const strategy = buildAssistStrategy(from, to, openCostTotal, priceDecimals);
  if (!strategy) {
    if (errEl) errEl.textContent = '无法生成顺势而为档位，请检查 from / to。';
    clearAssistState();
    return;
  }

  currentAssistCopyText = strategy.copyText;
  currentAssistRecord = strategy.record;
}

function autoGenerateAssistIfReady() {
  if (!isFrontAssistMode()) return;
  const fromEl = document.getElementById('assist-from-input');
  const toEl = document.getElementById('assist-to-input');
  const fromVal = String(fromEl?.value ?? '').trim();
  const toVal = String(toEl?.value ?? '').trim();
  if (fromVal && toVal) {
    generateAssist();
    return;
  }
  const errEl = document.getElementById('assist-error');
  if (errEl) errEl.textContent = '';
  clearAssistState();
}

function syncStartTimeToNow() {
  const picker = document.getElementById('start-time-picker');
  if (picker && !picker.hidden) return;
  let trendChanged = false;
  let assistChanged = false;
  ['trend', 'assist'].forEach((scope) => {
    if (isStartTimeUserPicked(scope)) return;
    const { sel } = getStartTimeFieldEls(scope);
    if (!sel) return;
    const nowSlot = getCurrentTimeSlot(getTimeframeMinutes(getTimeframeMode(scope)));
    if (sel.value === nowSlot) return;
    rebuildStartTimeOptions(nowSlot, { scope });
    if (scope === 'assist') assistChanged = true;
    else trendChanged = true;
  });
  if (trendChanged) autoGenerateIfReady();
  if (assistChanged) autoGenerateAssistIfReady();
}

setInterval(syncStartTimeToNow, 30 * 1000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) syncStartTimeToNow();
});
window.addEventListener('focus', syncStartTimeToNow);

function getLocalDayRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, 0, 0, 0, 0);
  return { start, end };
}

function buildStrategiesQuery(filterValue = 'all') {
  const filter = normalizeAdminTimeFilter(filterValue);
  const params = ['select=*', 'order=created_at.desc'];
  if (filter === 'active') {
    // 进行中：时间范围内，展示层过滤（此处拉全量）
  } else if (filter === 'createdToday') {
    const { start, end } = getLocalDayRange();
    params.push(`created_at=gte.${encodeURIComponent(start.toISOString())}`);
    params.push(`created_at=lt.${encodeURIComponent(end.toISOString())}`);
  }
  return params.join('&');
}

async function fetchStrategies(filterValue = 'all') {
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?${buildStrategiesQuery(filterValue)}`, {
    headers: getSupabaseHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map(fromDbRecord) : [];
}

async function fetchAllStrategyDbRows() {
  const pageSize = 1000;
  const all = [];
  const seen = new Set();
  let offset = 0;
  while (true) {
    const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?select=*&order=created_at.desc`, {
      headers: getSupabaseHeaders({
        Range: `${offset}-${offset + pageSize - 1}`,
        Prefer: 'count=exact',
      }),
    });
    if (!res.ok) throw new Error(await res.text());
    const rows = await res.json();
    const page = Array.isArray(rows) ? rows : [];
    let added = 0;
    for (const row of page) {
      const id = String(row?.id ?? '').trim();
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      all.push(row);
      added += 1;
    }
    if (page.length < pageSize || added === 0) break;
    offset += pageSize;
  }
  return all;
}

function dbNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function fromStatsRecord(row) {
  return {
    totalCount: dbNumber(row?.total_count),
    profitCount: dbNumber(row?.profit_count),
    lossCount: dbNumber(row?.loss_count),
    openedCount: dbNumber(row?.opened_count),
    winRate: dbNumber(row?.win_rate),
    openRate: dbNumber(row?.open_rate),
  };
}

function buildStrategyStatsPayload(filterValue = 'all', options = {}) {
  const { ignoreAdminFilters = false } = options;
  const timeFilter = normalizeAdminTimeFilter(filterValue);
  const payload = {
    p_name_search: null,
    p_timeframe: null,
    p_outcome_status: null,
    p_time_filter: timeFilter,
    p_today_start: null,
    p_today_end: null,
    p_now: new Date().toISOString(),
  };

  if (timeFilter === 'createdToday') {
    const { start, end } = getLocalDayRange();
    payload.p_today_start = start.toISOString();
    payload.p_today_end = end.toISOString();
  }

  return payload;
}

async function fetchStrategyStats(filterValue = 'all', options = {}) {
  const res = await supabaseFetch(STRATEGY_STATS_ENDPOINT, {
    method: 'POST',
    headers: getSupabaseHeaders(),
    body: JSON.stringify(buildStrategyStatsPayload(filterValue, options)),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  const row = Array.isArray(data) ? data[0] : data;
  return fromStatsRecord(row || {});
}

async function fetchRecent10Stats() {
  const res = await supabaseFetch(RECENT_10_STATS_ENDPOINT, {
    method: 'POST',
    headers: getSupabaseHeaders(),
    body: JSON.stringify({}),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json();
  const row = Array.isArray(data) ? data[0] : data;
  return {
    totalCount: dbNumber(row?.total_count),
    profitCount: dbNumber(row?.profit_count),
    lossCount: dbNumber(row?.loss_count),
    notFilledCount: dbNumber(row?.not_filled_count),
    pendingCount: dbNumber(row?.pending_count),
    openedCount: dbNumber(row?.opened_count),
    winRate: dbNumber(row?.win_rate),
    openRate: dbNumber(row?.open_rate),
  };
}

function getLocalMonthRange(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return { start, end };
}

/** 本月：按创建时间落在本地自然月内，口径与全部单据一致 */
async function fetchCurrentMonthStats(now = new Date()) {
  const { start, end } = getLocalMonthRange(now);
  const params = [
    'select=outcome_status',
    `created_at=gte.${encodeURIComponent(start.toISOString())}`,
    `created_at=lt.${encodeURIComponent(end.toISOString())}`,
  ];
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?${params.join('&')}`, {
    headers: getSupabaseHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const rows = await res.json();
  const list = Array.isArray(rows) ? rows : [];
  const profitCount = list.filter((row) => row?.outcome_status === 'profit').length;
  const lossCount = list.filter((row) => row?.outcome_status === 'loss').length;
  const openedCount = profitCount + lossCount;
  const totalCount = list.length;
  return {
    totalCount,
    profitCount,
    lossCount,
    openedCount,
    winRate: openedCount > 0 ? (profitCount / openedCount) * 100 : 0,
    openRate: totalCount > 0 ? (openedCount / totalCount) * 100 : 0,
  };
}

async function createStrategy(record) {
  const payload = toDbRecord(record);
  logSave('info', '准备请求 Supabase', {
    endpoint: STRATEGIES_ENDPOINT,
    payload,
  });
  let res;
  try {
    res = await supabaseFetch(STRATEGIES_ENDPOINT, {
      method: 'POST',
      headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify(payload),
    });
  } catch (err) {
    logSave('error', '网络请求失败（未到达 Supabase）', {
      message: err?.message || String(err),
      endpoint: STRATEGIES_ENDPOINT,
    });
    throw err;
  }
  const bodyText = res.ok ? '' : await res.text();
  logSave(res.ok ? 'info' : 'error', 'Supabase 响应', {
    status: res.status,
    ok: res.ok,
    body: bodyText || '(empty)',
  });
  if (!res.ok) throw new Error(bodyText || `HTTP ${res.status}`);
}

async function updateStrategy(id, record) {
  const normalizedId = String(id ?? '').trim();
  if (!normalizedId) throw new Error('缺少策略 ID');
  const payload = toDbRecord(record);
  logSave('info', '准备更新 Supabase 策略', {
    id: normalizedId,
    endpoint: STRATEGIES_ENDPOINT,
    payload,
  });
  let res;
  try {
    res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?id=eq.${encodeURIComponent(normalizedId)}`, {
      method: 'PATCH',
      headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify(payload),
    });
  } catch (err) {
    logSave('error', '网络请求失败（未到达 Supabase）', {
      message: err?.message || String(err),
      endpoint: STRATEGIES_ENDPOINT,
      id: normalizedId,
    });
    throw err;
  }
  const bodyText = res.ok ? '' : await res.text();
  logSave(res.ok ? 'info' : 'error', 'Supabase 更新响应', {
    status: res.status,
    ok: res.ok,
    body: bodyText || '(empty)',
  });
  if (!res.ok) throw new Error(bodyText || `HTTP ${res.status}`);
}

function normalizeStrategyIds(ids) {
  const list = Array.isArray(ids) ? ids : [ids];
  return Array.from(new Set(list.map((id) => String(id ?? '').trim()).filter(Boolean)));
}

async function deleteStrategies(ids) {
  const normalizedIds = normalizeStrategyIds(ids);
  if (!normalizedIds.length) return;
  const idFilter = encodeURIComponent(`(${normalizedIds.join(',')})`);
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?id=in.${idFilter}`, {
    method: 'DELETE',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
  });
  if (!res.ok) throw new Error(await res.text());
}

async function updateStrategyOutcomeStatus(id, outcomeStatus) {
  const encodedId = encodeURIComponent(id);
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?id=eq.${encodedId}`, {
    method: 'PATCH',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
    body: JSON.stringify({
      outcome_status: outcomeStatus,
      outcome_remark: '',
    }),
  });
  if (!res.ok) throw new Error(await res.text());
}

async function updateStrategyView(id, { viewMode, viewState } = {}) {
  const encodedId = encodeURIComponent(id);
  const payload = {
    view_mode: normalizeStrategyViewMode(viewMode),
  };
  if (viewState !== undefined) {
    payload.view_state = normalizeViewState(viewState);
  }
  const res = await supabaseFetch(`${STRATEGIES_ENDPOINT}?id=eq.${encodedId}`, {
    method: 'PATCH',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
}

function getTimeBadgeInfo(endAt, now = new Date()) {
  if (!endAt) return null;
  if (getTimeRangeStatusByEndAt(endAt) === 'ended') return null;
  return {
    label: formatCountdownTo(endAt, now),
    type: 'active',
    timeStatus: 'active',
  };
}

function getOutcomeStatusInfo(outcomeStatus) {
  const normalized = normalizeOutcomeStatus(outcomeStatus);
  if (normalized === 'profit') return { label: '盈利', type: 'profit' };
  if (normalized === 'loss') return { label: '亏损', type: 'loss' };
  if (normalized === 'not_filled') return { label: '未成交', type: 'not-filled' };
  return { label: '待定', type: 'pending' };
}

function getStrategyEndAt(row) {
  const startAt = getStrategyStartAt(row);
  const unitMin = Number(row?.timeframeMinutes) || getTimeframeMinutes(row?.timeframe);
  // 追模式（15m）：展示/筛选统一按开始 + 48 个时间维度周期（12 小时；兼容旧单 expires_at）
  if (isChaseStrategyRow(row) && startAt && Number.isFinite(unitMin) && unitMin > 0) {
    return new Date(startAt.getTime() + unitMin * STRATEGY_DURATION_PERIODS_15M * 60 * 1000);
  }
  return parseDateValue(row?.expiresAt);
}

function getStrategyStartAt(row) {
  return parseDateValue(row?.startAt);
}

function formatCompactDateTimeLabel(d, base = new Date()) {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  const date = d.getFullYear() === base.getFullYear()
    ? `${d.getMonth() + 1}月${d.getDate()}日`
    : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
  return `${date} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 复制倒计时指令 /「即将结束」提醒：开始时间 + 12 小时（与挂单总时长无关） */
const ALARM_COPY_OFFSET_HOURS = 12;
/** 「即将结束」提醒提前 3 分钟触发，方便提前操作 */
const ALERT_LEAD_MINUTES = 3;
const ALERT_LEAD_MS = ALERT_LEAD_MINUTES * 60 * 1000;

function getAlmostEndAlertAt(startAt) {
  if (!(startAt instanceof Date) || Number.isNaN(startAt.getTime())) return null;
  return new Date(startAt.getTime() + ALARM_COPY_OFFSET_HOURS * 60 * 60 * 1000 - ALERT_LEAD_MS);
}

/** 凌晨 0–7 点（未到 7:00）的提醒推迟到当天 7:00；界面倒计时/时间展示不变 */
function resolveAlarmDateTime(at) {
  if (!(at instanceof Date) || Number.isNaN(at.getTime())) return null;
  if (at.getHours() >= 7) return at;
  const adjusted = new Date(at.getTime());
  adjusted.setHours(7, 0, 0, 0);
  return adjusted;
}

function resolveAlarmCopyDateTime(startAt) {
  // 倒计时终点与「即将结束」提醒一致：开始 + 12 小时再提前 3 分钟
  return resolveAlarmDateTime(getAlmostEndAlertAt(startAt));
}

function formatCountdownDurationLabel(diffMs) {
  const totalSeconds = Math.max(1, Math.ceil(diffMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (days > 0) return `${days}天${hours}小时${minutes}分钟`;
  if (hours > 0) return `${hours}小时${minutes}分${pad2(seconds)}秒`;
  if (minutes > 0) return `${minutes}分${pad2(seconds)}秒`;
  return `${seconds}秒`;
}

function buildAlarmCopyText(_name, startAt, now = new Date()) {
  const at = resolveAlarmCopyDateTime(startAt);
  if (!at) return '';
  const duration = formatCountdownDurationLabel(at.getTime() - now.getTime());
  return `请帮我设置一个倒计时：${duration}，标题为周期即将结束，到点提醒我。`;
}

function formatAdminTimeRange(startAt, endAt) {
  const start = startAt ? formatCompactDateTimeLabel(startAt) : '—';
  const end = endAt ? formatCompactDateTimeLabel(endAt) : '—';
  return `${start} — ${end}`;
}

function formatCountdownTo(endAt, now = new Date()) {
  if (!endAt) return '—';
  const diffMs = endAt.getTime() - now.getTime();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return '已到期';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}天${hours}小时${minutes}分钟`;
  if (hours > 0) return `${hours}小时${minutes}分${pad2(seconds)}秒`;
  if (minutes > 0) return `${minutes}分${pad2(seconds)}秒`;
  return `${seconds}秒`;
}

const COUNTDOWN_URGENT_HOURS = 4;

function isCountdownWithinUrgentWindow(endAt, now = new Date()) {
  if (!endAt) return false;
  const diffMs = endAt.getTime() - now.getTime();
  return Number.isFinite(diffMs) && diffMs > 0 && diffMs <= COUNTDOWN_URGENT_HOURS * 60 * 60 * 1000;
}

/** 自「即将结束」提醒点起、尚未真正到期：倒计时红色闪烁 */
function isCountdownInAlmostEndWindow(startAt, endAt, now = new Date()) {
  const almostAt = getAlmostEndAlertAt(startAt);
  if (!almostAt) return false;
  if (!(endAt instanceof Date) || Number.isNaN(endAt.getTime())) return false;
  const nowMs = now.getTime();
  return nowMs >= almostAt.getTime() && nowMs < endAt.getTime();
}

function getTimeRangeStatusByEndAt(endAt) {
  if (!endAt) return 'active';
  const nowTs = Date.now();
  const endTs = endAt.getTime();
  return nowTs >= endTs ? 'ended' : 'active';
}

const ADMIN_TIME_FILTER_LABELS = {
  all: '全部',
  active: '进行中',
};

const DEFAULT_ADMIN_TIME_FILTER = 'active';

let adminTimeFilter = DEFAULT_ADMIN_TIME_FILTER;

/** 筛选后补回关联的趋势辅助（随原订单一起显示） */
function includeLinkedTierAssists(filteredRows, poolRows) {
  const filtered = Array.isArray(filteredRows) ? filteredRows.slice() : [];
  const pool = Array.isArray(poolRows) ? poolRows : filtered;
  if (!filtered.length) return filtered;

  const ids = new Set(
    filtered.map((row) => String(row?.id ?? '').trim()).filter(Boolean),
  );

  for (const row of filtered) {
    if (getAdminStrategyTypeInfo(row).type !== 'trend') continue;
    const key = getStrategyNameKey(row?.strategyName);
    if (!key || key === '未命名') continue;
    for (const item of pool) {
      if (getAdminStrategyTypeInfo(item).type !== 'tier_assist') continue;
      if (getStrategyNameKey(item?.strategyName) !== key) continue;
      const id = String(item?.id ?? '').trim();
      if (!id || ids.has(id)) continue;
      filtered.push(item);
      ids.add(id);
    }
  }
  return filtered;
}

/** 时间进行中：当前落在开始—截止区间内（无开始时仅看未到期） */
function isStrategyTimeActive(row, now = new Date()) {
  const endAt = getStrategyEndAt(row);
  if (!endAt) return false;
  const nowTs = now.getTime();
  if (!(nowTs < endAt.getTime())) return false;
  const startAt = getStrategyStartAt(row);
  if (startAt && nowTs < startAt.getTime()) return false;
  return true;
}

/** 进行中 tab：时间范围内进行中 */
function isStrategyActiveForAdminFilter(row) {
  return isStrategyTimeActive(row);
}

function filterRowsByAdminTimeFilter(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const filter = normalizeAdminTimeFilter(adminTimeFilter);
  if (filter === 'active') {
    return list.filter((row) => {
      if (getAdminStrategyTypeInfo(row).type === 'tier_assist') return false;
      return isStrategyActiveForAdminFilter(row);
    });
  }
  return list;
}

function getFilteredAdminRows(rows = latestAdminRows) {
  const allVisible = getAdminVisibleRows(rows);
  const filtered = filterRowsByAdminTimeFilter(allVisible);
  return includeLinkedTierAssists(filtered, allVisible);
}

function getDisplayAdminRows(rows = latestAdminRows) {
  return arrangeLinkedTierAssistRows(getFilteredAdminRows(rows));
}

function normalizeAdminFilter(value, labels, fallback = 'all') {
  return Object.prototype.hasOwnProperty.call(labels, value) ? value : fallback;
}

function normalizeAdminTimeFilter(value) {
  return normalizeAdminFilter(value, ADMIN_TIME_FILTER_LABELS, DEFAULT_ADMIN_TIME_FILTER);
}

function renderAdminFilterTabs() {
  const tabsEl = document.getElementById('admin-filter-tabs');
  renderAdminTabGroup(tabsEl, ADMIN_TIME_FILTER_LABELS, normalizeAdminTimeFilter(adminTimeFilter), 'admin-time-filter');
}

function renderAdminTabGroup(tabsEl, labels, activeValue, dataAttr) {
  if (!tabsEl) return;
  tabsEl.innerHTML = Object.entries(labels).map(([value, label]) => {
    const active = activeValue === value;
    return `<button type="button" class="admin-filter-tab${active ? ' is-active' : ''}" role="tab" aria-selected="${active ? 'true' : 'false'}" data-${dataAttr}="${value}">${escapeHtml(label)}</button>`;
  }).join('');
}

function renderAdminControls() {
  renderAdminFilterTabs();
}

function scrollAdminItemIntoView(rawId) {
  const id = String(rawId ?? '').trim();
  if (!id) return;
  const listEl = document.getElementById('admin-list');
  if (!listEl) return;
  const safeId = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
    ? CSS.escape(id)
    : id.replace(/["\\]/g, '');
  const itemEl = listEl.querySelector(`.admin-item[data-id="${safeId}"]`)
    || listEl.querySelector(`[data-id="${safeId}"]`)?.closest('.admin-item');
  if (!itemEl) return;
  itemEl.classList.add('is-focused');
  const align = () => {
    itemEl.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
  };
  requestAnimationFrame(() => requestAnimationFrame(align));
  window.setTimeout(() => {
    itemEl.classList.remove('is-focused');
  }, 1800);
}

function clearAdminCopyCurrent() {
  document.querySelectorAll(
    '#admin-list .admin-copy-value.is-current, #admin-list .admin-time-status__value.is-current',
  ).forEach((el) => {
    el.classList.remove('is-current');
  });
}

function markAdminCopyCurrent(el) {
  if (!(el instanceof HTMLElement)) return;
  clearAdminCopyCurrent();
  el.classList.add('is-current');
}

function resetAdminPageState() {
  closeOutcomeStatusPicker();
  clearAdminCopyCurrent();
  adminTimeFilter = DEFAULT_ADMIN_TIME_FILTER;
  isAdminSelectionMode = false;
  selectedStrategyIds.clear();
  visibleAdminStrategyIds = [];
  isDeletingStrategies = false;
  updatingAdminViewModeIds.clear();
  renderAdminControls();
  updateAdminSelectionControls();
}

let selectedStrategyIds = new Set();
let isDeletingStrategies = false;
let isAdminSelectionMode = false;
let visibleAdminStrategyIds = [];
let latestAdminRows = [];
let updatingAdminViewModeIds = new Set();
let expandedCounterTrendIds = new Set();

function getVisibleAdminStrategyIds() {
  const domIds = Array.from(document.querySelectorAll('#admin-list .admin-item__select'))
    .map((el) => String(el.getAttribute('data-id') ?? '').trim())
    .filter(Boolean);
  return domIds.length ? domIds : visibleAdminStrategyIds;
}

function syncAdminSelectionWithRows(rows) {
  visibleAdminStrategyIds = rows.map((row) => String(row?.id ?? '').trim()).filter(Boolean);
  const visibleIds = new Set(visibleAdminStrategyIds);
  selectedStrategyIds = new Set(Array.from(selectedStrategyIds).filter((id) => visibleIds.has(id)));
  updateAdminSelectionControls();
}

function updateAdminSelectionControls() {
  const selectedCount = selectedStrategyIds.size;
  const selectionEl = document.getElementById('admin-selection');
  const countEl = document.getElementById('admin-selection-count');
  const selectAllBtn = document.getElementById('admin-select-all');
  const clearSelectionBtn = document.getElementById('admin-clear-selection');
  const deleteSelectedBtn = document.getElementById('admin-delete-selected');
  const visibleCount = getVisibleAdminStrategyIds().length;

  if (selectionEl) selectionEl.hidden = currentPage !== 'admin' || !isAdminSelectionMode || visibleCount === 0;
  if (countEl) countEl.textContent = `已选 ${selectedCount} 条`;
  if (selectAllBtn) selectAllBtn.disabled = isDeletingStrategies || !isAdminSelectionMode || visibleCount === 0;
  if (clearSelectionBtn) clearSelectionBtn.disabled = isDeletingStrategies || !isAdminSelectionMode;
  if (deleteSelectedBtn) {
    deleteSelectedBtn.disabled = isDeletingStrategies || !isAdminSelectionMode || selectedCount === 0;
    deleteSelectedBtn.setAttribute('aria-busy', isDeletingStrategies ? 'true' : 'false');
  }

  updateHeaderClearButton();
}

function updateHeaderClearButton() {
  const btnClear = document.getElementById('btn-clear');
  if (!btnClear) return;

  if (currentPage === 'admin') {
    if (!isDeveloperMode) {
      btnClear.hidden = true;
      btnClear.textContent = '删除';
      btnClear.disabled = true;
      btnClear.setAttribute('aria-busy', 'false');
      return;
    }
    btnClear.hidden = false;
    const visibleCount = getVisibleAdminStrategyIds().length;
    const selectedCount = selectedStrategyIds.size;
    btnClear.textContent = isAdminSelectionMode
      ? (selectedCount ? `删除所选(${selectedCount})` : '取消删除')
      : '删除';
    btnClear.disabled = isDeletingStrategies || (!isAdminSelectionMode && visibleCount === 0);
    btnClear.setAttribute('aria-busy', isDeletingStrategies ? 'true' : 'false');
    return;
  }

  if (currentPage === 'observations') {
    if (!isDeveloperMode) {
      btnClear.hidden = true;
      btnClear.textContent = '删除';
      btnClear.disabled = true;
      btnClear.setAttribute('aria-busy', 'false');
      return;
    }
    btnClear.hidden = false;
    const visibleCount = getVisibleObservationIds().length;
    const selectedCount = selectedObservationIds.size;
    btnClear.textContent = isObsSelectionMode
      ? (selectedCount ? `删除所选(${selectedCount})` : '取消删除')
      : '删除';
    btnClear.disabled = isDeletingObservations || (!isObsSelectionMode && visibleCount === 0);
    btnClear.setAttribute('aria-busy', isDeletingObservations ? 'true' : 'false');
    return;
  }

  if (isFrontPage() && editingStrategyId) {
    btnClear.hidden = false;
    btnClear.textContent = '取消修改';
    btnClear.disabled = false;
    btnClear.setAttribute('aria-busy', 'false');
    return;
  }

  btnClear.hidden = true;
  btnClear.textContent = '删除';
  btnClear.disabled = false;
  btnClear.setAttribute('aria-busy', 'false');
}

function enterAdminSelectionMode() {
  if (isGuestAccount()) {
    showToast('游客账号仅可查看后台');
    return;
  }
  isAdminSelectionMode = true;
  renderAdminList().catch(() => updateAdminSelectionControls());
}

function resetAdminSelectionMode() {
  isAdminSelectionMode = false;
  selectedStrategyIds.clear();
  updateAdminSelectionControls();
}

function exitAdminSelectionMode() {
  resetAdminSelectionMode();
  renderAdminList().catch(() => updateAdminSelectionControls());
}

function setAdminDeleteLoading(loading) {
  isDeletingStrategies = loading;
  document.querySelectorAll('.admin-item__select').forEach((el) => {
    el.disabled = loading;
  });
  document.querySelectorAll('.admin-item__selector').forEach((el) => {
    el.classList.toggle('is-disabled', loading);
  });
  updateAdminSelectionControls();
}

function setVisibleAdminSelection(selected) {
  document.querySelectorAll('#admin-list .admin-item__select').forEach((el) => {
    const id = String(el.getAttribute('data-id') ?? '').trim();
    if (!id) return;
    if (selected) selectedStrategyIds.add(id);
    else selectedStrategyIds.delete(id);
    el.checked = selected;
  });
  updateAdminSelectionControls();
}

function confirmDeleteStrategies() {
  return true;
}

function showAdminDeleteError() {
}

async function deleteStrategyIdsWithConfirm(ids, options = {}) {
  const { exitSelectionMode = false } = options;
  const normalizedIds = normalizeStrategyIds(ids);
  if (!normalizedIds.length || isDeletingStrategies) return;
  if (!confirmDeleteStrategies(normalizedIds.length)) return;
  setAdminDeleteLoading(true);
  try {
    await deleteStrategies(normalizedIds);
    normalizedIds.forEach((id) => selectedStrategyIds.delete(id));
    if (exitSelectionMode) isAdminSelectionMode = false;
    await renderAdminList();
  } catch {
    showAdminDeleteError();
  } finally {
    setAdminDeleteLoading(false);
  }
}

async function deleteSelectedStrategies() {
  await deleteStrategyIdsWithConfirm(Array.from(selectedStrategyIds), { exitSelectionMode: true });
}

let pendingOutcomeStatusRecordId = '';
let pendingOutcomeStatusSelection = '';

function setOutcomeStatusPickerLoading(loading) {
  document.querySelectorAll('#status-picker button').forEach((btn) => {
    btn.disabled = loading;
  });
}

function setOutcomeStatusPickerError(message) {
  const errEl = document.getElementById('status-picker-error');
  if (errEl) errEl.textContent = message;
}

function resetOutcomeStatusPickerForm() {
  pendingOutcomeStatusSelection = '';
  document.querySelectorAll('#status-picker [data-outcome-status]').forEach((btn) => {
    btn.classList.remove('is-selected');
    btn.setAttribute('aria-pressed', 'false');
  });
}

function selectOutcomeStatusInPicker(outcomeStatus) {
  const next = String(outcomeStatus ?? '').trim();
  if (!isOutcomeStatusChoice(next)) return;
  pendingOutcomeStatusSelection = next;
  document.querySelectorAll('#status-picker [data-outcome-status]').forEach((btn) => {
    const selected = btn.getAttribute('data-outcome-status') === next;
    btn.classList.toggle('is-selected', selected);
    btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
  });
}

function openOutcomeStatusPicker(id, currentStatus) {
  if (isGuestAccount()) {
    showToast('游客账号仅可查看后台');
    return;
  }
  const picker = document.getElementById('status-picker');
  if (!picker || !id) return;
  pendingOutcomeStatusRecordId = id;
  setOutcomeStatusPickerLoading(false);
  setOutcomeStatusPickerError('');
  resetOutcomeStatusPickerForm();

  const normalized = normalizeOutcomeStatus(currentStatus);
  if (isOutcomeStatusChoice(normalized)) {
    selectOutcomeStatusInPicker(normalized);
  }

  picker.hidden = false;
  document.body.style.overflow = 'hidden';
  window.requestAnimationFrame(() => {
    document.getElementById('status-picker-profit')?.focus({ preventScroll: true });
  });
}

function closeOutcomeStatusPicker() {
  const picker = document.getElementById('status-picker');
  if (!picker) return;
  pendingOutcomeStatusRecordId = '';
  resetOutcomeStatusPickerForm();
  setOutcomeStatusPickerLoading(false);
  setOutcomeStatusPickerError('');
  picker.hidden = true;
  document.body.style.overflow = '';
}

function isOutcomeStatusChoice(value) {
  return value === 'profit' || value === 'loss' || value === 'not_filled';
}

async function submitOutcomeStatusFromPicker() {
  const id = pendingOutcomeStatusRecordId;
  const nextOutcomeStatus = pendingOutcomeStatusSelection;
  if (!id || !isOutcomeStatusChoice(nextOutcomeStatus)) {
    setOutcomeStatusPickerError('请先选择盈利状态。');
    return;
  }
  setOutcomeStatusPickerLoading(true);
  setOutcomeStatusPickerError('');
  try {
    await updateStrategyOutcomeStatus(id, nextOutcomeStatus);
    closeOutcomeStatusPicker();
    await renderAdminList();
  } catch {
    setOutcomeStatusPickerError('提交失败，请检查网络或 Supabase 权限。');
    setOutcomeStatusPickerLoading(false);
  }
}

function renderStatsCards(targetEl, stats = {}, { showOpenRate = true } = {}) {
  if (!targetEl) return;
  const total = dbNumber(stats.totalCount);
  const winRate = `${Math.round(dbNumber(stats.winRate))}%`;
  const cards = [
    `<div class="admin-stat"><span class="admin-stat__label">数量</span><span class="admin-stat__value">${total}</span></div>`,
    `<div class="admin-stat"><span class="admin-stat__label">胜率</span><span class="admin-stat__value">${winRate}</span></div>`,
  ];
  if (showOpenRate) {
    const openRate = `${Math.round(dbNumber(stats.openRate))}%`;
    cards.push(`<div class="admin-stat"><span class="admin-stat__label">开单率</span><span class="admin-stat__value">${openRate}</span></div>`);
  } else {
    const profit = dbNumber(stats.profitCount);
    const loss = dbNumber(stats.lossCount);
    cards.push(`<div class="admin-stat"><span class="admin-stat__label">盈/亏</span><span class="admin-stat__value">${profit}/${loss}</span></div>`);
  }
  targetEl.innerHTML = cards.join('');
}

function renderAdminStats(stats = {}) {
  renderStatsCards(document.getElementById('admin-stats'), stats, { showOpenRate: true });
}

async function renderWinratePage() {
  const hintEl = document.getElementById('winrate-hint');
  const allEl = document.getElementById('winrate-stats');
  const monthEl = document.getElementById('winrate-month-stats');
  const monthTitleEl = document.getElementById('winrate-month-title');
  const recentEl = document.getElementById('winrate-recent-stats');
  const now = new Date();
  if (monthTitleEl) monthTitleEl.textContent = `本月单据（${now.getMonth() + 1}月）`;
  if (hintEl) hintEl.textContent = '加载中…';
  try {
    const [allStats, monthStats, recentStats] = await Promise.all([
      fetchStrategyStats('all', { ignoreAdminFilters: true }),
      fetchCurrentMonthStats(now),
      fetchRecent10Stats(),
    ]);
    renderStatsCards(allEl, allStats, { showOpenRate: true });
    renderStatsCards(monthEl, monthStats, { showOpenRate: true });
    renderStatsCards(recentEl, recentStats, { showOpenRate: false });
    if (hintEl) hintEl.textContent = '';
  } catch (err) {
    if (allEl) allEl.innerHTML = '';
    if (monthEl) monthEl.innerHTML = '';
    if (recentEl) recentEl.innerHTML = '';
    if (hintEl) hintEl.textContent = String(err?.message || '统计加载失败').slice(0, 80);
  }
}

const STRATEGY_EXPORT_COLUMNS = [
  ['id', '单据ID'],
  ['created_at', '创建时间'],
  ['updated_at', '更新时间'],
  ['position_side', '方向'],
  ['input_price', '核心点位'],
  ['input_stop_loss', '止损点位'],
  ['entry_price', '开仓价格'],
  ['quantity', '数量'],
  ['take_profit_price', '止盈价格'],
  ['stop_loss_price', '止损价格'],
  ['open_cost', '单位本金'],
  ['open_cost_multiplier', '本金倍数'],
  ['open_cost_total', '总本金'],
  ['grade', '等级'],
  ['price_adjustment_rate', '让利比例'],
  ['price_adjustment', '让利幅度'],
  ['concessions', '档位'],
  ['take_profit_r_multiple', '止盈倍数'],
  ['timeframe', '时间维度'],
  ['timeframe_minutes', '周期分钟'],
  ['valid_periods', '有效周期'],
  ['duration_minutes', '持续分钟'],
  ['start_at', '开始时间'],
  ['expires_at', '结束时间'],
  ['outcome_status', '盈亏状态'],
  ['outcome_remark', '盈亏备注'],
  ['view_mode', '视图模式'],
  ['view_state', '视图状态'],
];

function csvEscape(value) {
  const text = value == null
    ? ''
    : (typeof value === 'object' ? JSON.stringify(value) : String(value));
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function formatStrategyExportCell(key, value) {
  if (key === 'position_side') {
    if (value === 'long') return '做多';
    if (value === 'short') return '做空';
  }
  if (key === 'outcome_status') {
    if (value === 'profit') return '盈利';
    if (value === 'loss') return '亏损';
    if (value === 'not_filled') return '未成交';
    if (value === 'pending') return '未结算';
  }
  return value;
}

function buildStrategiesExportCsv(rows) {
  const header = STRATEGY_EXPORT_COLUMNS.map(([, label]) => csvEscape(label)).join(',');
  const lines = (Array.isArray(rows) ? rows : []).map((row) => (
    STRATEGY_EXPORT_COLUMNS.map(([key]) => csvEscape(formatStrategyExportCell(key, row?.[key]))).join(',')
  ));
  return `\uFEFF${[header, ...lines].join('\n')}`;
}

function downloadTextFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function buildStrategyExportFilename(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `单据数据_${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.csv`;
}

let isExportingStrategies = false;

async function exportAllStrategies() {
  if (isGuestAccount()) {
    showToast('游客账号仅可查看后台');
    return;
  }
  if (isExportingStrategies) return;
  const btn = document.getElementById('btn-export-strategies');
  const hintEl = document.getElementById('winrate-hint');
  isExportingStrategies = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = '导出中…';
  }
  if (hintEl) hintEl.textContent = '正在导出全部单据…';
  try {
    const rows = await fetchAllStrategyDbRows();
    downloadTextFile(
      buildStrategyExportFilename(),
      buildStrategiesExportCsv(rows),
      'text/csv;charset=utf-8',
    );
    if (hintEl) hintEl.textContent = `已导出 ${rows.length} 条单据`;
    showToast(`已导出 ${rows.length} 条单据`);
  } catch (err) {
    if (hintEl) hintEl.textContent = String(err?.message || '导出失败').slice(0, 80);
    showToast('导出失败');
  } finally {
    isExportingStrategies = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = '导出全部单据';
    }
  }
}

async function renderAdminList() {
  const listEl = document.getElementById('admin-list');
  if (!listEl) return;
  renderAdminFilterTabs();
  let rows = [];
  try {
    // 进行中在展示层过滤，拉取全量以便关联趋势辅助能找到
    const fetchFilter = adminTimeFilter === 'active'
      ? 'all'
      : adminTimeFilter;
    rows = await fetchStrategies(fetchFilter);
  } catch (err) {
    selectedStrategyIds.clear();
    visibleAdminStrategyIds = [];
    latestAdminRows = [];
    updatingAdminViewModeIds.clear();
    listEl.innerHTML = `<div class="admin-sync-error">${escapeHtml(String(err?.message || '同步失败'))}</div>`;
    updateAdminSelectionControls();
    return;
  }
  latestAdminRows = rows;
  renderAdminListItems();
}

function getAdminCurrentModeTagHtml(row) {
  const type = getAdminStrategyTypeInfo(row).type;
  if (type === 'tier_assist') {
    return '<span class="admin-tier-assist-tag" aria-label="趋势辅助">趋势辅助</span>';
  }
  if (type !== 'trend') return '';
  const id = String(row?.id ?? '').trim();
  if (!id) return '';
  const syncing = updatingAdminViewModeIds.has(id);
  const isPlan = isAdminPlanOrderView(row);
  const isCounter = isAdminCounterTrendView(row);
  const canCycle = (isPlan || isCounter || (ADMIN_COUNTER_TREND_MODE_ENABLED && canShowCounterTrend(row)) || canShowPlanOrder(row)) && !syncing;
  const label = isPlan ? '计划委托' : (isCounter ? '趋势力预测' : '趋势立项');
  const mod = isPlan ? 'plan' : (isCounter ? 'counter' : 'trend');
  if (!canCycle) {
    return `<span class="admin-mode-tag admin-mode-tag--${mod}" aria-label="${label}">${label}</span>`;
  }
  return [
    '<button type="button"',
    ` class="admin-mode-tag admin-mode-tag--${mod} is-clickable${syncing ? ' is-syncing' : ''}"`,
    ` data-admin-mode-cycle data-id="${escapeHtml(id)}"`,
    ` aria-label="点击切换模式，当前${label}"`,
    ' title="点击切换模式"',
    '>',
    label,
    '</button>',
  ].join('');
}


function getNextCycledViewMode(row) {
  if (isAdminPlanOrderView(row)) return STRATEGY_VIEW_MODE_TREND;
  if (isAdminCounterTrendView(row)) {
    return canShowPlanOrder(row) ? STRATEGY_VIEW_MODE_PLAN : STRATEGY_VIEW_MODE_TREND;
  }
  if (ADMIN_COUNTER_TREND_MODE_ENABLED && canShowCounterTrend(row)) return STRATEGY_VIEW_MODE_COUNTER;
  if (canShowPlanOrder(row)) return STRATEGY_VIEW_MODE_PLAN;
  return null;
}

function buildAdminListItemHtml(row) {
  const rawId = String(row?.id ?? '').trim();
  const id = escapeHtml(rawId);
  const sideRaw = String(row?.positionSide ?? '').trim();
  const nameRaw = String(row?.strategyName ?? '').trim();
  const visibleName = getAdminVisibleStrategyName(nameRaw);
  const showPlanOrder = Boolean(rawId && isAdminPlanOrderView(row));
  const planOrder = showPlanOrder ? buildAdminPlanOrderDisplay(row) : null;
  const showCounterTrend = Boolean(rawId && !showPlanOrder && isAdminCounterTrendView(row));
  const showTierAssistView = Boolean(rawId && isAdminTierAssistView(row));
  const linkedTier = showTierAssistView ? buildLinkedTierAssistDisplay(row) : null;
  const baseSideMod = getPositionSideMod(sideRaw);
  const sideMod = planOrder
    ? getPositionSideMod(planOrder.side)
    : (linkedTier ? getPositionSideMod(linkedTier.side) : baseSideMod);
  const strategyType = getAdminStrategyTypeInfo(row);
  const isAssistStrategy = strategyType.type === 'assist';
  const isTierAssistStrategy = strategyType.type === 'tier_assist';
  const isAssistLikeStrategy = isAssistStrategy;
  const isDemo = isDemoStrategy(row);
  const hasTimeRange = Boolean(getStrategyStartAt(row) && getStrategyEndAt(row));
  const showTimeMeta = !isDemo && strategyType.type === 'trend' && hasTimeRange;
  const priceDecimalPlaces = getAdminPriceDecimalPlacesFromRow(row);
  let concessions;
  let stopLabel;
  let takeProfitSmallLabel = '—';
  let takeProfitLargeLabel = '—';
  if (showCounterTrend) {
    const counter = buildCounterTrendConcessions(row);
    concessions = filterCounterTrendConcessionItems(
      counter.items,
      isCounterTrendRatesExpanded(rawId),
    );
    // 趋势力预测：止盈=原开仓价，止损=10R（计算逻辑不变，仅改展示位置）
    takeProfitLargeLabel = counter.refTakeProfit || '—';
    stopLabel = counter.stopLoss || '—';
  } else if (showTierAssistView) {
    concessions = linkedTier?.concessions || [];
    takeProfitLargeLabel = linkedTier?.takeProfitLabel || '—';
    stopLabel = linkedTier?.stopLabel || '—';
  } else if (isTierAssistStrategy) {
    const saved = hasConcessions(row?.concessions) ? row.concessions : [];
    const stopLoss = toNumber(row?.stopLossPrice);
    const allowedRates = getConfiguredDisplayRates(getTierAssistRates());
    concessions = applyAdminFixedTierQuantities(saved, stopLoss, {
      fixedTierOpenCost: getAdminTierFixedOpenCost(row),
    }).filter((item) => (
      allowedRates.some((rate) => Math.abs(Number(item.rate) - rate) < 1e-9)
    ));
    takeProfitLargeLabel = formatAdminPriceFromValue(row?.takeProfitPrice, priceDecimalPlaces) || '—';
    stopLabel = formatAdminPriceFromValue(row?.stopLossPrice, priceDecimalPlaces) || '—';
  } else if (isAssistLikeStrategy) {
    concessions = buildAdminAssistConcessionsForDisplay(row);
    // 顺势而为：2 倍，止损=from
    const assistFrom = toNumber(row?.inputPrice ?? row?.stopLossPrice);
    const assistTo = toNumber(row?.inputStopLoss);
    const assistTp = calcAssistTakeProfitPrice(assistFrom, assistTo, ASSIST_TAKE_PROFIT_MULTIPLE);
    takeProfitLargeLabel = assistTp != null
      ? formatTrimmedFixedDecimals(assistTp, priceDecimalPlaces)
      : (formatAdminPriceFromValue(row?.takeProfitPrice, priceDecimalPlaces) || '—');
    stopLabel = formatAdminPriceFromValue(row?.inputPrice ?? row?.stopLossPrice, priceDecimalPlaces) || '—';
  } else {
    concessions = buildAdminDisplayConcessions(row);
    stopLabel = formatAdminPriceFromValue(row?.stopLossPrice, priceDecimalPlaces) || '—';
    if (isChaseStrategyRow(row)) {
      // 追模式：做多 / 做空均为止盈小 1.5R、止盈大 2.5R
      takeProfitSmallLabel = buildAdminChaseTakeProfitLabel(
        row?.entryPrice,
        row?.stopLossPrice,
        getChaseTakeProfitSmallR(row),
        priceDecimalPlaces,
      );
      takeProfitLargeLabel = buildAdminChaseTakeProfitLabel(
        row?.entryPrice,
        row?.stopLossPrice,
        getChaseTakeProfitLargeR(row),
        priceDecimalPlaces,
      );
    } else {
      // 普通：止盈小 3R + 止盈大 4.5R
      takeProfitSmallLabel = buildAdminReferenceTakeProfitLabel(
        row?.entryPrice,
        row?.stopLossPrice,
        priceDecimalPlaces,
        { chase: false },
      );
      takeProfitLargeLabel = buildAdminBestTakeProfitLabel(
        row?.entryPrice,
        row?.stopLossPrice,
        priceDecimalPlaces,
      );
    }
  }
  const isChaseTrend = Boolean(
    isChaseStrategyRow(row)
    && strategyType.type === 'trend'
    && !showPlanOrder
    && !showTierAssistView
    && !isAssistLikeStrategy
    && !isTierAssistStrategy,
  );
  const baseStartAt = getStrategyStartAt(row);
  const baseEndAt = getStrategyEndAt(row);
  const counterTimeRange = showCounterTrend ? getCounterTrendTimeRange(row) : null;
  const startAt = showCounterTrend ? counterTimeRange?.startAt : baseStartAt;
  const endAt = showCounterTrend ? counterTimeRange?.endAt : baseEndAt;
  const sideLabel = getPositionSideLabel(sideMod);
  const guestReadOnly = isGuestAccount();
  const sideTagHtml = sideLabel
    ? `<span class="admin-item__side admin-item__side--${sideMod}" aria-label="${sideLabel}">${sideLabel}</span>`
    : '';
  const stopRefEntry = isAssistLikeStrategy
    ? (row?.inputStopLoss ?? row?.entryPrice)
    : row?.entryPrice;
  const stopRefPrice = isAssistLikeStrategy
    ? (row?.inputPrice ?? row?.stopLossPrice)
    : row?.stopLossPrice;
  const doubleStopLabel = isDoubleStopLoss
    ? buildDoubleStopLossLabel(stopRefEntry, stopRefPrice, priceDecimalPlaces)
    : null;
  const tableBodyHtml = showPlanOrder
    ? renderAdminPlanOrderHtml(planOrder)
    : [
      renderAdminConcessionsHtml(concessions, stopLabel, {
        priceDecimalPlaces,
        assistLabels: isAssistLikeStrategy,
        hideStopColumn: true,
        selectableStrategyId: '',
        isCurrentItem: (item) => isAdminConcessionCurrentItem(item, row),
        // 趋势力预测：倍数由高到低；追模式：按定义倒序；其余趋势立项/趋势辅助：本金多的在前
        reverseOrder: showCounterTrend,
        ...(isChaseTrend
          ? {
            formatRate: (rate) => getChaseConcessionLabel(rate, row),
            sortByChaseDisplayOrder: true,
            chaseSideOrRow: row,
          }
          : {}),
        ...(showCounterTrend
          ? {
            formatRate: formatCounterTrendRate,
            rateHeaderLabel: '倍数',
            actionsHeaderHtml: renderCounterTrendFoldLinkHtml(rawId),
          }
          : {}),
      }),
      // 游客不展示止盈小 / 止盈大 / 止损
      (showCounterTrend || guestReadOnly)
        ? ''
        : renderAdminTakeProfitStopHtml(takeProfitSmallLabel, takeProfitLargeLabel, doubleStopLabel ?? stopLabel, {
          stopLossTitle: doubleStopLabel != null ? '双倍止损' : '止损',
          stopLossCopyLabel: buildStopLossCopyLabel(
            stopRefEntry,
            stopRefPrice,
            priceDecimalPlaces,
            doubleStopLabel != null ? DOUBLE_STOP_LOSS_MULTIPLE : 1,
          ),
        }),
    ].join('');
  const timeRange = showTimeMeta
    ? escapeHtml(formatAdminTimeRange(startAt, endAt))
    : '';
  const expiresAt = endAt ? escapeHtml(endAt.toISOString()) : '';
  const checked = rawId && selectedStrategyIds.has(rawId) ? ' checked' : '';
  const disabled = isDeletingStrategies ? ' disabled' : '';
  const selectorDisabled = isDeletingStrategies ? ' is-disabled' : '';
  const selectHtml = rawId && isAdminSelectionMode
    ? [
      `<label class="admin-item__selector${selectorDisabled}" aria-label="选择单据">`,
      `<input type="checkbox" class="admin-item__select" data-id="${id}"${checked}${disabled}>`,
      '<span class="admin-item__checkmark" aria-hidden="true"></span>',
      '</label>',
    ].join('')
    : '';
  const editTargetRow = resolveEditableStrategyRow(row);
  const editTargetId = String(editTargetRow?.id ?? '').trim();
  const outcomeAssigned = isOutcomeStatusAssigned(row?.outcomeStatus);
  // 盈亏已赋值 / 游客：隐藏修改；游客只读后台
  const canShowEdit = Boolean(editTargetId && !isAdminSelectionMode && !outcomeAssigned && !guestReadOnly);
  const timeBadge = showTimeMeta && !outcomeAssigned ? getTimeBadgeInfo(endAt) : null;
  const timeBadgeUrgent = timeBadge?.type === 'active' && isCountdownInAlmostEndWindow(baseStartAt, endAt)
    ? ' admin-time-status--urgent'
    : '';
  const alarmText = !outcomeAssigned ? buildAlarmCopyText('', baseStartAt) : '';
  const startAtIso = baseStartAt ? escapeHtml(baseStartAt.toISOString()) : '';
  const startAtAttr = startAtIso ? ` data-start-at="${startAtIso}"` : '';
  const timeBadgeHtml = timeBadge && expiresAt
    ? [
      `<div class="admin-time-status admin-time-status--${timeBadge.type}${timeBadgeUrgent}">`,
      alarmText
        ? [
          '<button type="button"',
          ` class="admin-time-status__tag admin-time-status__value"`,
          ` data-copy-text="${escapeHtml(alarmText)}"`,
          ` data-expires-at="${expiresAt}"`,
          startAtAttr,
          ` data-time-status="${timeBadge.timeStatus}"`,
          ' title="点击复制倒计时指令"',
          ' aria-label="复制倒计时指令"',
          `>${escapeHtml(timeBadge.label)}</button>`,
        ].join('')
        : `<span class="admin-time-status__tag admin-time-status__value" data-expires-at="${expiresAt}"${startAtAttr} data-time-status="${timeBadge.timeStatus}">${escapeHtml(timeBadge.label)}</span>`,
      '</div>',
    ].join('')
    : '';
  const currentModeTagHtml = isDemo ? '' : getAdminCurrentModeTagHtml(row);
  const timeframeTagHtml = !isDemo && strategyType.type === 'trend'
    ? getTimeframeTagHtml(row?.timeframe)
    : '';
  const titleHtml = visibleName
    ? `<span class="admin-item__title">${escapeHtml(visibleName)}</span>`
    : '';
  const titleGroupHtml = [
    '<div class="admin-item__title-wrap">',
    titleHtml,
    sideTagHtml,
    timeframeTagHtml,
    currentModeTagHtml,
    '</div>',
  ].join('');
  const headRightInner = `${timeBadgeHtml}`;
  const headRightHtml = headRightInner
    ? `<div class="admin-item__head-right">${headRightInner}</div>`
    : '';
  return [
    `<article class="admin-item admin-item--${sideMod}${showCounterTrend ? ' admin-item--counter-trend' : ''}${showPlanOrder ? ' admin-item--plan-order' : ''}${isAssistStrategy ? ' admin-item--assist' : ''}${showTierAssistView || isTierAssistStrategy ? ' admin-item--tier-assist' : ''}" data-id="${id}"${visibleName ? ` data-strategy-name="${escapeHtml(visibleName)}"` : ''}>`,
    '<header class="admin-item__head">',
    selectHtml,
    '<div class="admin-item__head-main">',
    titleGroupHtml,
    '</div>',
    headRightHtml,
    '</header>',
    '<div class="admin-item__table">',
    tableBodyHtml,
    renderAdminDescriptionHtml(
      isDemo
        ? stripOrderAdviceText(row?.description)
        : (
          isTierAssistStrategy
            ? stripTierAssistMetaDescription(row?.description)
            : row?.description
        ),
    ),
    isTierAssistStrategy
      ? ''
      : (() => {
        const outcomeHtml = (rawId && !isAdminSelectionMode && !isDemo)
          ? (() => {
            const outcomeInfo = getOutcomeStatusInfo(row?.outcomeStatus);
            const outcomeStatus = normalizeOutcomeStatus(row?.outcomeStatus);
            if (guestReadOnly) {
              return [
                `<span class="admin-outcome-btn admin-outcome-btn--${outcomeInfo.type}"`,
                ` aria-label="盈利状态 ${outcomeInfo.label}">`,
                escapeHtml(outcomeInfo.label),
                '</span>',
              ].join('');
            }
            return [
              '<button type="button"',
              ` class="admin-outcome-btn admin-outcome-btn--${outcomeInfo.type}"`,
              ` data-admin-outcome data-id="${id}"`,
              ` data-outcome-status="${escapeHtml(outcomeStatus)}"`,
              ` aria-label="设置盈利状态（当前${outcomeInfo.label}）"`,
              '>',
              escapeHtml(outcomeInfo.label),
              '</button>',
            ].join('');
          })()
          : '';
        const editHtml = canShowEdit
          ? `<button type="button" class="admin-edit-btn" data-admin-edit data-id="${escapeHtml(editTargetId)}" aria-label="修改单据">修改</button>`
          : '';
        if (!timeRange && !outcomeHtml && !editHtml) return '';
        return [
          '<div class="admin-item__sub">',
          `<span class="admin-item__time-range"${timeRange ? ' aria-label="时间范围"' : ' aria-hidden="true"'}>${timeRange || ''}</span>`,
          '<div class="admin-item__sub-actions">',
          outcomeHtml,
          editHtml,
          '</div>',
          '</div>',
        ].join('');
      })(),
    '</div>',
    '</article>',
  ].join('');
}

function renderAdminListItems() {
  const listEl = document.getElementById('admin-list');
  if (!listEl) return;
  const rows = getDisplayAdminRows(latestAdminRows);
  syncAdminSelectionWithRows(rows);
  if (!rows.length) {
    listEl.innerHTML = '';
    updateAdminSelectionControls();
    return;
  }
  listEl.innerHTML = rows.map((row) => {
    try {
      return buildAdminListItemHtml(row);
    } catch (err) {
      console.error('[admin-item-render]', err);
      return '';
    }
  }).join('');
  updateAdminSelectionControls();
  updateAdminCountdowns();
}

const expireAlertShownKeys = new Set();
const expireAlertQueue = [];
let expireAlertOpen = false;
let expireAlertAudioUnlocked = false;
let expireKeepAliveAudio = null;
const EXPIRE_SILENT_AUDIO_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==';

function resolveExpireAlertLabel() {
  return '有单据';
}

function resolveExpireAlertKey(el, endAt) {
  const item = el?.closest?.('.admin-item');
  const id = String(item?.getAttribute('data-id') ?? '').trim();
  if (id) return id;
  if (endAt instanceof Date && !Number.isNaN(endAt.getTime())) return endAt.toISOString();
  return String(el?.getAttribute('data-expires-at') ?? '').trim();
}

function resolveExpireAlertOutcomeAssigned(el) {
  const item = el?.closest?.('.admin-item');
  const id = String(item?.getAttribute('data-id') ?? '').trim();
  if (id && Array.isArray(latestAdminRows)) {
    const row = latestAdminRows.find((entry) => String(entry?.id ?? '').trim() === id);
    if (row) return isOutcomeStatusAssigned(row.outcomeStatus);
  }
  return false;
}

function buildAlmostEndAlertPhrase() {
  return '周期即将结束';
}

function showExpireNotification(phrase) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const text = String(phrase ?? '').trim();
  if (!text) return;
  try {
    const notification = new Notification(text, {
      body: '倒计时已结束，请及时处理。',
      tag: 'expire-alert',
      renotify: true,
      silent: false,
      lang: 'zh-CN',
    });
    notification.onclick = () => {
      try { window.focus(); } catch (_) {}
      notification.close();
    };
  } catch (_) {
    // 通知失败时仍依赖弹框
  }
}

function announceExpireAlert(phrase) {
  const text = String(phrase ?? '').trim();
  if (!text) return;
  // 仅弹框提醒；切后台时用系统通知兜底
  if (document.hidden) showExpireNotification(text);
}

function hasActiveCountdownBadges() {
  return Boolean(document.querySelector('.admin-time-status__value[data-time-status="active"]'));
}

function stopExpireKeepAlive() {
  if (!expireKeepAliveAudio) return;
  try {
    expireKeepAliveAudio.pause();
    expireKeepAliveAudio.currentTime = 0;
  } catch (_) {}
}

async function startExpireKeepAlive() {
  if (!expireAlertAudioUnlocked) return;
  if (!expireKeepAliveAudio) {
    expireKeepAliveAudio = new Audio(EXPIRE_SILENT_AUDIO_URI);
    expireKeepAliveAudio.loop = true;
    expireKeepAliveAudio.preload = 'auto';
    expireKeepAliveAudio.volume = 0.01;
  }
  try {
    await expireKeepAliveAudio.play();
  } catch (_) {
    // 未解锁或被策略拦截时跳过保活
  }
}

function syncExpireKeepAlive() {
  const shouldKeep = expireAlertAudioUnlocked
    && (currentPage === 'admin' || currentPage === 'observations')
    && hasActiveCountdownBadges();
  if (shouldKeep) startExpireKeepAlive();
  else stopExpireKeepAlive();
}

function unlockExpireAlertAudio() {
  if (expireAlertAudioUnlocked) {
    syncExpireKeepAlive();
    return;
  }
  expireAlertAudioUnlocked = true;
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
  startExpireKeepAlive().finally(() => {
    syncExpireKeepAlive();
  });
}

function closeExpireAlert() {
  const alertEl = document.getElementById('expire-alert');
  if (alertEl) alertEl.hidden = true;
  expireAlertOpen = false;
  flushExpireAlertQueue();
}

function openExpireAlert({ name, phrase, desc } = {}) {
  const alertEl = document.getElementById('expire-alert');
  const titleEl = document.getElementById('expire-alert-title');
  const descEl = document.getElementById('expire-alert-desc');
  if (!alertEl || !titleEl || !descEl) return;
  titleEl.textContent = String(phrase ?? '').trim() || buildAlmostEndAlertPhrase();
  descEl.textContent = String(desc ?? '').trim() || '距 12 小时节点还有约 3 分钟，请提前处理。';
  expireAlertOpen = true;
  alertEl.hidden = false;
}

function flushExpireAlertQueue() {
  if (expireAlertOpen) return;
  const next = expireAlertQueue.shift();
  if (!next) return;
  openExpireAlert(next);
}

function enqueueExpireAlert({ key, name, phrase, desc } = {}) {
  const alertKey = String(key ?? '').trim();
  if (!alertKey || expireAlertShownKeys.has(alertKey)) return;
  expireAlertShownKeys.add(alertKey);
  const label = String(name ?? '').trim() || '有单据';
  const nextPhrase = String(phrase ?? '').trim() || buildAlmostEndAlertPhrase();
  const nextDesc = String(desc ?? '').trim() || '距 12 小时节点还有约 3 分钟，请提前处理。';
  // 多个同时提醒：只保留最后一个弹框
  expireAlertQueue.length = 0;
  expireAlertQueue.push({ name: label, phrase: nextPhrase, desc: nextDesc });
  announceExpireAlert(nextPhrase);
  if (expireAlertOpen) openExpireAlert({ name: label, phrase: nextPhrase, desc: nextDesc });
  else flushExpireAlertQueue();
  syncExpireKeepAlive();
}

function enqueueAlmostEndAlert(el, endAt) {
  if (resolveExpireAlertOutcomeAssigned(el)) return;
  const startAt = parseDateValue(el?.getAttribute('data-start-at'));
  const almostAt = getAlmostEndAlertAt(startAt);
  if (!almostAt || !(endAt instanceof Date) || Number.isNaN(endAt.getTime())) return;
  const nowMs = Date.now();
  // 开始 + 12 小时再提前 3 分钟；真正到期前可触发
  if (nowMs < almostAt.getTime() || nowMs >= endAt.getTime()) return;
  const id = resolveExpireAlertKey(el, endAt);
  const label = resolveExpireAlertLabel(el);
  enqueueExpireAlert({
    key: `almost:${id}`,
    name: label,
    phrase: buildAlmostEndAlertPhrase(),
    desc: '距 12 小时节点还有约 3 分钟，请提前处理。',
  });
}

function updateAdminCountdowns() {
  const now = new Date();
  document.querySelectorAll('.admin-time-status__value[data-time-status="active"]').forEach((el) => {
    const endAt = parseDateValue(el.getAttribute('data-expires-at'));
    const container = el.closest('.admin-time-status');
    if (!endAt || getTimeRangeStatusByEndAt(endAt) === 'ended') {
      const item = el.closest('.admin-item');
      const headRight = item?.querySelector('.admin-item__head-right');
      container?.remove();
      if (headRight && !headRight.childElementCount) headRight.remove();
      return;
    }
    if (resolveExpireAlertOutcomeAssigned(el)) {
      container?.remove();
      const item = el.closest('.admin-item');
      const headRight = item?.querySelector('.admin-item__head-right');
      if (headRight && !headRight.childElementCount) headRight.remove();
      return;
    }
    enqueueAlmostEndAlert(el, endAt);
    const nextLabel = formatCountdownTo(endAt, now);
    if (el.textContent !== nextLabel) {
      el.textContent = nextLabel;
      el.classList.remove('is-ticking');
      void el.offsetWidth;
      el.classList.add('is-ticking');
    }
    const startAt = parseDateValue(el.getAttribute('data-start-at'));
    if (el.hasAttribute('data-copy-text')) {
      const nextCopy = buildAlarmCopyText('', startAt, now);
      if (nextCopy) el.setAttribute('data-copy-text', nextCopy);
    }
    container?.classList.toggle(
      'admin-time-status--urgent',
      isCountdownInAlmostEndWindow(startAt, endAt, now),
    );
  });
  syncExpireKeepAlive();
}

let adminCountdownTimer = null;

function syncAdminCountdownTimer() {
  // 切后台也继续跑，才能在安卓后台触发到期弹框/通知
  const shouldRun = currentPage === 'admin' || currentPage === 'observations';
  if (shouldRun && !adminCountdownTimer) {
    updateAdminCountdowns();
    adminCountdownTimer = setInterval(updateAdminCountdowns, 1000);
  } else if (!shouldRun && adminCountdownTimer) {
    clearInterval(adminCountdownTimer);
    adminCountdownTimer = null;
  }
  if (!shouldRun) stopExpireKeepAlive();
  else syncExpireKeepAlive();
}

let currentPage = 'admin';

document.addEventListener('visibilitychange', () => {
  syncAdminCountdownTimer();
});

async function renderConfigPage() {
  restoreConfigForm();
  try {
    // 切到配置菜单时拉取最新 app_settings
    await fetchAppSettings();
  } catch {
    restoreConfigForm();
  }
  try {
    const rows = await fetchStrategies('all');
    latestAdminRows = rows;
  } catch {
    // 配置页不阻断
  }
}

const CASES_DIR = './cases/';
const CASE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
const CASE_MAX_COUNT = 99;

let casesSlideIndex = 0;
let casesImages = [];

function checkCaseImageExists(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
}

async function findCaseImageByIndex(index) {
  const base = String(index).padStart(2, '0');
  const results = await Promise.all(
    CASE_EXTENSIONS.map(async (ext) => {
      const file = `${base}.${ext}`;
      const exists = await checkCaseImageExists(`${CASES_DIR}${file}`);
      return exists ? file : null;
    }),
  );
  return results.find(Boolean) ?? null;
}

/** 按 01、02 … 序号自动扫描 cases 文件夹内的图片 */
async function discoverCaseImages() {
  const images = [];
  for (let i = 1; i <= CASE_MAX_COUNT; i += 1) {
    const found = await findCaseImageByIndex(i);
    if (found) {
      images.push(found);
    } else if (images.length > 0) {
      break;
    }
  }
  return images;
}

function getCasesViewport() {
  return document.querySelector('.cases-carousel__viewport');
}

function goToCaseSlide(index, { animate = true } = {}) {
  const track = document.getElementById('cases-track');
  const viewport = getCasesViewport();
  if (!track || !viewport || casesImages.length === 0) return;
  casesSlideIndex = Math.max(0, Math.min(index, casesImages.length - 1));
  track.style.transition = animate ? 'transform 0.32s ease' : 'none';
  track.style.transform = `translateX(-${casesSlideIndex * viewport.clientWidth}px)`;
}

function setupCasesSwipe(viewport, track) {
  let startX = 0;
  let startTranslate = 0;
  let dragging = false;
  let pointerId = null;

  const getWidth = () => viewport.clientWidth;

  const finishDrag = (clientX) => {
    if (!dragging) return;
    dragging = false;
    viewport.classList.remove('is-dragging');
    const dx = clientX - startX;
    const threshold = getWidth() * 0.18;
    if (dx < -threshold) goToCaseSlide(casesSlideIndex + 1);
    else if (dx > threshold) goToCaseSlide(casesSlideIndex - 1);
    else goToCaseSlide(casesSlideIndex);
  };

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointerId = e.pointerId;
    viewport.setPointerCapture(pointerId);
    dragging = true;
    startX = e.clientX;
    startTranslate = -casesSlideIndex * getWidth();
    track.style.transition = 'none';
    viewport.classList.add('is-dragging');
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - startX;
    const min = -(casesImages.length - 1) * getWidth();
    const max = 0;
    const rubber = getWidth() * 0.25;
    let next = startTranslate + dx;
    next = Math.max(min - rubber, Math.min(max + rubber, next));
    track.style.transform = `translateX(${next}px)`;
  });

  viewport.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointerId) return;
    viewport.releasePointerCapture(pointerId);
    pointerId = null;
    finishDrag(e.clientX);
  });

  viewport.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    finishDrag(e.clientX);
  });

  window.addEventListener('resize', () => {
    if (currentPage === 'cases') goToCaseSlide(casesSlideIndex, { animate: false });
  });
}

async function renderCasesPage() {
  const track = document.getElementById('cases-track');
  const emptyEl = document.getElementById('cases-empty');
  const carouselEl = document.getElementById('cases-carousel');
  if (!track || !emptyEl) return;

  track.innerHTML = '<div class="cases-loading">加载中...</div>';
  emptyEl.hidden = true;
  if (carouselEl) carouselEl.hidden = false;

  casesImages = await discoverCaseImages();

  if (casesImages.length === 0) {
    track.innerHTML = '';
    if (carouselEl) carouselEl.hidden = true;
    emptyEl.hidden = false;
    return;
  }

  track.innerHTML = casesImages.map((file, i) => {
    const src = `${CASES_DIR}${encodeURIComponent(file)}`;
    const alt = file.replace(/\.[^.]+$/, '');
    return `<figure class="cases-carousel__slide"><img class="cases-carousel__img" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="${i === 0 ? 'eager' : 'lazy'}" draggable="false" /></figure>`;
  }).join('');

  const viewport = getCasesViewport();
  if (viewport && !viewport.dataset.swipeBound) {
    setupCasesSwipe(viewport, track);
    viewport.dataset.swipeBound = 'true';
  }

  casesSlideIndex = 0;
  requestAnimationFrame(() => goToCaseSlide(0, { animate: false }));
}

let observationContentColumnAvailable = true;
const OBS_DAILY_TIMEFRAME = '1d';
const OBS_DURATION_PERIODS = 9;
const OPP_RANK_MAX = 10;
const OPP_RANK_ACTIONABLE = 3;
let latestObservationRecords = [];
let isPersistingOpp = false;
let editingOppTarget = null;

function isMissingObservationContentColumnError(errorText) {
  return /content/i.test(String(errorText ?? ''))
    && /(column|schema cache|could not find|not found)/i.test(String(errorText ?? ''));
}

function getObservationDailyTimeSlots() {
  return getTimeSlotsByMode(OBS_DAILY_TIMEFRAME);
}

function formatObservationTimeLabel(timeValue, timeLabel = '') {
  const label = String(timeLabel ?? '').trim();
  if (label) return label;
  const value = String(timeValue ?? '').trim();
  if (!value) return '';
  const at = parseStartSlotValue(value);
  if (!at) return value;
  return formatSlotLabelForMode(at, new Date(), OBS_DAILY_TIMEFRAME);
}

function formatObservationDateLabel(d, base = new Date()) {
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) return '';
  return d.getFullYear() === base.getFullYear()
    ? `${d.getMonth() + 1}月${d.getDate()}日`
    : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatObservationTimeRange(timeValue, timeLabel = '') {
  const startAt = parseStartSlotValue(String(timeValue ?? '').trim());
  if (!startAt) {
    return formatObservationTimeLabel(timeValue, timeLabel) || '—';
  }
  const endAt = getObservationEndAtFromStart(startAt);
  const now = new Date();
  return `${formatObservationDateLabel(startAt, now)} — ${formatObservationDateLabel(endAt, now)}`;
}

function getObservationEndAtFromStart(startAt) {
  if (!(startAt instanceof Date) || Number.isNaN(startAt.getTime())) return null;
  const spanMinutes = getTimeframeMinutes(OBS_DAILY_TIMEFRAME) * OBS_DURATION_PERIODS;
  return new Date(startAt.getTime() + spanMinutes * 60 * 1000);
}

function getObservationEndAt(timeValue) {
  const startAt = parseStartSlotValue(String(timeValue ?? '').trim());
  if (!startAt) return null;
  return getObservationEndAtFromStart(startAt);
}

function renderObservationCountdownBadgeHtml(endAt) {
  const timeBadge = getTimeBadgeInfo(endAt);
  if (!timeBadge || !endAt) return '';
  const expiresAt = escapeHtml(endAt.toISOString());
  const timeBadgeUrgent = timeBadge.type === 'active' && isCountdownWithinUrgentWindow(endAt)
    ? ' admin-time-status--urgent'
    : '';
  return [
    `<div class="admin-time-status admin-time-status--${timeBadge.type}${timeBadgeUrgent}">`,
    `<span class="admin-time-status__tag admin-time-status__value" data-expires-at="${expiresAt}" data-time-status="${timeBadge.timeStatus}">${escapeHtml(timeBadge.label)}</span>`,
    '</div>',
  ].join('');
}

function getObservationTemplateFields(item = {}) {
  return [
    { key: 'heat', label: '热度', value: String(item?.heat ?? '').trim() },
    { key: 'change', label: '涨跌幅', value: String(item?.change ?? '').trim() },
    { key: 'pattern', label: '形态', value: String(item?.pattern ?? '').trim() },
  ].filter((field) => field.value);
}

function normalizeObservationRank(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

function makeObservationItemId() {
  return `oi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getObservationRecordDayDate(record) {
  const createdAt = record?.createdAt ? new Date(record.createdAt) : null;
  if (createdAt && !Number.isNaN(createdAt.getTime())) return createdAt;
  return new Date();
}

function getObservationDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isObservationRecordOnLocalDay(record, date = new Date()) {
  return getObservationDayKey(getObservationRecordDayDate(record)) === getObservationDayKey(date);
}

function getObservationItemKey(recordId, itemId) {
  return `${String(recordId ?? '').trim()}::${String(itemId ?? '').trim()}`;
}

function parseObservationItemKey(key) {
  const raw = String(key ?? '');
  const splitAt = raw.indexOf('::');
  if (splitAt < 0) return { recordId: '', itemId: raw };
  return {
    recordId: raw.slice(0, splitAt),
    itemId: raw.slice(splitAt + 2),
  };
}

function hasObservationItemContent(item = {}) {
  return Boolean(
    String(item?.name ?? '').trim()
    || String(item?.description ?? '').trim()
  );
}

function normalizeObservationItems(items) {
  const source = Array.isArray(items) ? items : [];
  return source
    .map((item) => {
      const legacyDescription = item?.grade == null ? '' : `等级：${String(item.grade).trim()}`;
      const name = String(item?.name ?? '').trim();
      const time = String(item?.time ?? '').trim();
      const timeLabel = formatObservationTimeLabel(time, item?.timeLabel);
      const price = String(item?.price ?? '').trim();
      const stopLoss = String(item?.stopLoss ?? item?.stop ?? item?.stop_loss ?? '').trim();
      const description = String(item?.description ?? item?.desc ?? item?.note ?? legacyDescription).trim();
      const id = String(item?.id ?? '').trim();
      const rank = normalizeObservationRank(item?.rank ?? item?.order);
      return {
        id,
        rank,
        name,
        time,
        timeLabel,
        price,
        stopLoss,
        description,
      };
    })
    .filter((item) => hasObservationItemContent(item));
}

function parseLegacyObservationContent(content) {
  const lines = String(content ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length) return [];
  const [first, ...rest] = lines;
  const colonIndex = first.indexOf(':');
  if (colonIndex > 0 && !rest.length) {
    return [{
      name: first.slice(0, colonIndex).trim(),
      description: first.slice(colonIndex + 1).trim(),
    }];
  }
  return [{
    name: first,
    description: rest.join('\n'),
  }];
}

function fromObservationRecord(row) {
  let items = Array.isArray(row?.items) ? normalizeObservationItems(row.items) : [];
  if (!items.length && typeof row?.content === 'string' && row.content.trim()) {
    items = normalizeObservationItems(parseLegacyObservationContent(row.content));
  }
  return {
    id: String(row?.id ?? '').trim(),
    createdAt: row?.created_at ?? null,
    items,
  };
}

function sortOpportunityItems(items) {
  const source = Array.isArray(items) ? items.slice() : [];
  source.sort((a, b) => {
    const aRank = normalizeObservationRank(a?.rank);
    const bRank = normalizeObservationRank(b?.rank);
    const aHas = aRank != null;
    const bHas = bRank != null;
    if (aHas && bHas && aRank !== bRank) return aRank - bRank;
    if (aHas !== bHas) return aHas ? -1 : 1;
    return 0;
  });
  return source.map((item, index) => ({
    ...item,
    rank: index + 1,
    id: String(item?.id ?? '').trim() || makeObservationItemId(),
  }));
}

function serializeObservationItems(items) {
  return sortOpportunityItems(items)
    .slice(0, OPP_RANK_MAX)
    .map((item, index) => {
      const next = { id: item.id, rank: index + 1 };
      if (item.name) next.name = item.name;
      if (item.description) next.description = item.description;
      return next;
    })
    .filter((item) => hasObservationItemContent(item));
}

function flattenOpportunityItems(records) {
  const list = Array.isArray(records) ? records.slice() : [];
  list.sort((a, b) => {
    const aTs = getObservationRecordDayDate(a).getTime();
    const bTs = getObservationRecordDayDate(b).getTime();
    return aTs - bTs;
  });
  const items = [];
  for (const record of list) {
    const recordId = String(record?.id ?? '').trim();
    const rawItems = normalizeObservationItems(record?.items);
    rawItems.forEach((item, index) => {
      const itemId = String(item?.id ?? '').trim() || `${recordId}:${index}`;
      items.push({
        ...item,
        id: itemId,
        recordId,
        itemKey: getObservationItemKey(recordId, itemId),
      });
    });
  }
  return sortOpportunityItems(items);
}

function groupObservationRecordsByDay(records) {
  const groups = [];
  const byKey = new Map();
  const list = Array.isArray(records) ? records : [];
  for (const record of list) {
    const date = getObservationRecordDayDate(record);
    const key = getObservationDayKey(date);
    if (!key) continue;
    if (!byKey.has(key)) {
      const group = { key, date, records: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    byKey.get(key).records.push(record);
  }
  groups.sort((a, b) => b.date.getTime() - a.date.getTime());
  return groups;
}

function getTodayOpportunityCount(records = latestObservationRecords) {
  const todayRecords = (Array.isArray(records) ? records : [])
    .filter((record) => isObservationRecordOnLocalDay(record));
  return flattenOpportunityItems(todayRecords).length;
}

function getDayRecordsForItemKey(itemKey, records = latestObservationRecords) {
  const { recordId } = parseObservationItemKey(itemKey);
  const match = (Array.isArray(records) ? records : [])
    .find((record) => String(record?.id ?? '').trim() === recordId);
  if (!match) return [];
  const dayKey = getObservationDayKey(getObservationRecordDayDate(match));
  return (Array.isArray(records) ? records : [])
    .filter((record) => getObservationDayKey(getObservationRecordDayDate(record)) === dayKey);
}

async function fetchObservationRecords(filterValue = obsTimeFilter) {
  const selectFields = observationContentColumnAvailable
    ? 'id,created_at,items,content'
    : 'id,created_at,items';
  const params = [`select=${selectFields}`, 'order=created_at.desc'];
  const filter = normalizeObsTimeFilter(filterValue);
  if (filter === 'createdToday') {
    const { start, end } = getLocalDayRange();
    params.push(`created_at=gte.${encodeURIComponent(start.toISOString())}`);
    params.push(`created_at=lt.${encodeURIComponent(end.toISOString())}`);
  }
  const res = await supabaseFetch(`${OBSERVATIONS_ENDPOINT}?${params.join('&')}`, {
    headers: getSupabaseHeaders(),
  });
  if (!res.ok) {
    const errorText = await res.text();
    if (observationContentColumnAvailable && isMissingObservationContentColumnError(errorText)) {
      observationContentColumnAvailable = false;
      return fetchObservationRecords(filterValue);
    }
    throw new Error(errorText);
  }
  const rows = await res.json();
  return Array.isArray(rows) ? rows.map(fromObservationRecord) : [];
}

function buildObservationLegacyContent(items) {
  return normalizeObservationItems(items)
    .map((item) => {
      const fields = getObservationTemplateFields(item)
        .map((field) => `${field.label}：${field.value}`);
      if (item.description) fields.push(item.description);
      if (item.time || item.price || item.stopLoss) {
        const timeRange = formatObservationTimeRange(item.time, item.timeLabel);
        return [
          item.name,
          timeRange ? `时间范围：${timeRange}` : '',
          item.price ? `价格：${item.price}` : '',
          item.stopLoss ? `止损：${item.stopLoss}` : '',
          ...fields,
        ].filter(Boolean).join('\n');
      }
      return [item.name, ...fields].filter(Boolean).join('\n');
    })
    .join('\n\n');
}

async function createObservationRecord(items) {
  const normalizedItems = serializeObservationItems(items);
  if (!normalizedItems.length) throw new Error('记录内容不能为空');
  const legacyContent = buildObservationLegacyContent(normalizedItems);
  const payload = {
    items: normalizedItems,
    content: legacyContent,
  };
  const res = await supabaseFetch(OBSERVATIONS_ENDPOINT, {
    method: 'POST',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
    body: JSON.stringify(observationContentColumnAvailable ? payload : { items: normalizedItems }),
  });
  if (res.ok) return;
  const errorText = await res.text();
  if (observationContentColumnAvailable && isMissingObservationContentColumnError(errorText)) {
    observationContentColumnAvailable = false;
    const retryRes = await supabaseFetch(OBSERVATIONS_ENDPOINT, {
      method: 'POST',
      headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ items: normalizedItems }),
    });
    if (retryRes.ok) return;
    throw new Error(await retryRes.text());
  }
  throw new Error(errorText);
}

async function updateObservationRecord(id, items) {
  const normalizedId = String(id ?? '').trim();
  if (!normalizedId) throw new Error('缺少记录 ID');
  const normalizedItems = serializeObservationItems(items);
  if (!normalizedItems.length) {
    await deleteObservationRecords([normalizedId]);
    return;
  }
  const payload = observationContentColumnAvailable
    ? { items: normalizedItems, content: buildObservationLegacyContent(normalizedItems) }
    : { items: normalizedItems };
  const res = await supabaseFetch(`${OBSERVATIONS_ENDPOINT}?id=eq.${encodeURIComponent(normalizedId)}`, {
    method: 'PATCH',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
    body: JSON.stringify(payload),
  });
  if (res.ok) return;
  const errorText = await res.text();
  if (observationContentColumnAvailable && isMissingObservationContentColumnError(errorText)) {
    observationContentColumnAvailable = false;
    const retryRes = await supabaseFetch(`${OBSERVATIONS_ENDPOINT}?id=eq.${encodeURIComponent(normalizedId)}`, {
      method: 'PATCH',
      headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ items: normalizedItems }),
    });
    if (retryRes.ok) return;
    throw new Error(await retryRes.text());
  }
  throw new Error(errorText);
}

async function persistDayOpportunityBoard(dayRecords, items) {
  const payloadItems = serializeObservationItems(items);
  const records = (Array.isArray(dayRecords) ? dayRecords : [])
    .slice()
    .sort((a, b) => getObservationRecordDayDate(a).getTime() - getObservationRecordDayDate(b).getTime());
  if (!payloadItems.length) {
    await deleteObservationRecords(records.map((record) => record.id));
    return;
  }
  if (!records.length) {
    await createObservationRecord(payloadItems);
    return;
  }
  const keepId = String(records[0]?.id ?? '').trim();
  await updateObservationRecord(keepId, payloadItems);
  const extraIds = records
    .slice(1)
    .map((record) => String(record?.id ?? '').trim())
    .filter((id) => id && id !== keepId);
  if (extraIds.length) await deleteObservationRecords(extraIds);
}

async function deleteObservationRecords(ids) {
  const normalizedIds = Array.from(new Set(
    (Array.isArray(ids) ? ids : [ids])
      .map((id) => String(id ?? '').trim())
      .filter(Boolean),
  ));
  if (!normalizedIds.length) return;
  const idFilter = encodeURIComponent(`(${normalizedIds.join(',')})`);
  const res = await supabaseFetch(`${OBSERVATIONS_ENDPOINT}?id=in.${idFilter}`, {
    method: 'DELETE',
    headers: getSupabaseHeaders({ Prefer: 'return=minimal' }),
  });
  if (!res.ok) throw new Error(await res.text());
}

function renderOpportunityRankItem(item, { index, selectable = true } = {}) {
  const itemKey = escapeHtml(String(item?.itemKey ?? ''));
  const rank = Number(item?.rank) || (index + 1);
  const checked = item?.itemKey && selectedObservationIds.has(item.itemKey) ? ' checked' : '';
  const disabled = isDeletingObservations || isPersistingOpp ? ' disabled' : '';
  const selectorDisabled = (isDeletingObservations || isPersistingOpp) ? ' is-disabled' : '';
  const selectHtml = selectable && item?.itemKey && isObsSelectionMode
    ? [
      `<label class="admin-item__selector${selectorDisabled}" aria-label="选择机会">`,
      `<input type="checkbox" class="admin-item__select" data-id="${itemKey}"${checked}${disabled}>`,
      '<span class="admin-item__checkmark" aria-hidden="true"></span>',
      '</label>',
    ].join('')
    : '';
  const nameHtml = item?.name
    ? `<p class="obs-rank-item__name">${escapeHtml(item.name)}</p>`
    : '<p class="obs-rank-item__name obs-rank-item__name--empty">未命名</p>';
  const descHtml = item?.description
    ? `<p class="obs-rank-item__desc">${escapeHtml(item.description)}</p>`
    : '';
  const canMove = !isObsSelectionMode && !isDeletingObservations && !isPersistingOpp;
  const moveHtml = canMove
    ? [
      `<button type="button" class="obs-rank-item__move" data-opp-move="-1" data-opp-key="${itemKey}" aria-label="上移"${rank <= 1 ? ' disabled' : ''}>`,
      '<svg class="obs-rank-item__move-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14.5 12 8.5l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      '</button>',
    ].join('')
    : '';
  const rankClass = rank <= OPP_RANK_ACTIONABLE ? ` obs-rank-item--${rank}` : '';
  return [
    `<article class="admin-item admin-item--flat obs-rank-item${rankClass}" data-opp-key="${itemKey}">`,
    selectHtml,
    `<span class="obs-rank-item__pos" aria-label="第 ${rank} 名">${rank}</span>`,
    '<div class="obs-rank-item__main">',
    `<div class="obs-rank-item__title">${nameHtml}</div>`,
    descHtml,
    '</div>',
    moveHtml,
    '</article>',
  ].join('');
}

function renderOpportunityBoard(items, { title = '', selectable = true } = {}) {
  const list = Array.isArray(items) ? items : [];
  const titleHtml = title
    ? `<h3 class="obs-board__title">${escapeHtml(title)}</h3>`
    : '';
  if (!list.length) return titleHtml;
  return [
    titleHtml,
    list.map((item, index) => renderOpportunityRankItem(item, {
      index,
      selectable,
    })).join(''),
  ].join('');
}

function renderObservationFormRow(item = {}) {
  const name = escapeHtml(String(item?.name ?? ''));
  const description = escapeHtml(String(item?.description ?? ''));
  return [
    '<div class="obs-form-row">',
    '<label class="obs-form-field">',
    '<span class="obs-form-field__label">名称</span>',
    `<input class="obs-form-row__input obs-form-row__name" type="text" value="${name}" placeholder="必填" autocomplete="off" />`,
    '</label>',
    '<label class="obs-form-field">',
    '<span class="obs-form-field__label">描述</span>',
    `<textarea class="obs-form-row__input obs-form-row__desc" rows="3" autocomplete="off">${description}</textarea>`,
    '</label>',
    '</div>',
  ].join('');
}

function renderObservationFormList(item = {}) {
  const listEl = document.getElementById('obs-form-list');
  const titleEl = document.getElementById('obs-form-title');
  if (!listEl) return;
  listEl.innerHTML = renderObservationFormRow(item);
  if (titleEl) titleEl.textContent = editingOppTarget ? '修改机会' : '加入机会';
  requestAnimationFrame(() => {
    listEl.querySelector('.obs-form-row__name')?.focus();
  });
}

function collectObservationFormItems() {
  return Array.from(document.querySelectorAll('#obs-form-list .obs-form-row'))
    .map((row) => ({
      name: String(row.querySelector('.obs-form-row__name')?.value ?? '').trim(),
      description: String(row.querySelector('.obs-form-row__desc')?.value ?? '').trim(),
    }))
    .filter((item) => String(item.name ?? '').trim());
}

let selectedObservationIds = new Set();
let isDeletingObservations = false;
let isObsSelectionMode = false;
let visibleObservationIds = [];

const OBS_TIME_FILTER_LABELS = {
  all: '全部',
  createdToday: '今日',
};
const DEFAULT_OBS_TIME_FILTER = 'createdToday';
let obsTimeFilter = DEFAULT_OBS_TIME_FILTER;

function normalizeObsTimeFilter(value) {
  return value === 'createdToday' ? 'createdToday' : 'all';
}

function renderObsFilterTabs() {
  const tabsEl = document.getElementById('obs-filter-tabs');
  renderAdminTabGroup(tabsEl, OBS_TIME_FILTER_LABELS, normalizeObsTimeFilter(obsTimeFilter), 'obs-time-filter');
}

function getVisibleObservationIds() {
  const domIds = Array.from(document.querySelectorAll('#obs-list .admin-item__select'))
    .map((el) => String(el.getAttribute('data-id') ?? '').trim())
    .filter(Boolean);
  return domIds.length ? domIds : visibleObservationIds;
}

function syncObsSelectionWithRows(records) {
  const items = flattenOpportunityItems(records);
  visibleObservationIds = items.map((item) => String(item?.itemKey ?? '').trim()).filter(Boolean);
  const visibleIds = new Set(visibleObservationIds);
  selectedObservationIds = new Set(Array.from(selectedObservationIds).filter((id) => visibleIds.has(id)));
  updateObsSelectionControls();
}

function updateObsSelectionControls() {
  const selectedCount = selectedObservationIds.size;
  const selectionEl = document.getElementById('obs-selection');
  const countEl = document.getElementById('obs-selection-count');
  const selectAllBtn = document.getElementById('obs-select-all');
  const clearSelectionBtn = document.getElementById('obs-clear-selection');
  const deleteSelectedBtn = document.getElementById('obs-delete-selected');
  const visibleCount = getVisibleObservationIds().length;

  if (selectionEl) selectionEl.hidden = currentPage !== 'observations' || !isObsSelectionMode || visibleCount === 0;
  if (countEl) countEl.textContent = `已选 ${selectedCount} 条`;
  if (selectAllBtn) selectAllBtn.disabled = isDeletingObservations || !isObsSelectionMode || visibleCount === 0;
  if (clearSelectionBtn) clearSelectionBtn.disabled = isDeletingObservations || !isObsSelectionMode;
  if (deleteSelectedBtn) {
    deleteSelectedBtn.disabled = isDeletingObservations || !isObsSelectionMode || selectedCount === 0;
    deleteSelectedBtn.setAttribute('aria-busy', isDeletingObservations ? 'true' : 'false');
  }

  updateHeaderClearButton();
}

function enterObsSelectionMode() {
  isObsSelectionMode = true;
  renderObservationsPage().catch(() => updateObsSelectionControls());
}

function resetObsSelectionMode() {
  isObsSelectionMode = false;
  selectedObservationIds.clear();
  updateObsSelectionControls();
}

function exitObsSelectionMode() {
  resetObsSelectionMode();
  renderObservationsPage().catch(() => updateObsSelectionControls());
}

function resetObsPageState() {
  isObsSelectionMode = false;
  selectedObservationIds.clear();
  visibleObservationIds = [];
  isDeletingObservations = false;
  editingOppTarget = null;
  updateObsSelectionControls();
  updateObsAddButton();
}

function setObsDeleteLoading(loading) {
  isDeletingObservations = loading;
  document.querySelectorAll('#obs-list .admin-item__select').forEach((el) => {
    el.disabled = loading;
  });
  document.querySelectorAll('#obs-list .admin-item__selector').forEach((el) => {
    el.classList.toggle('is-disabled', loading);
  });
  updateObsSelectionControls();
}

function setVisibleObsSelection(selected) {
  document.querySelectorAll('#obs-list .admin-item__select').forEach((el) => {
    const id = String(el.getAttribute('data-id') ?? '').trim();
    if (!id) return;
    if (selected) selectedObservationIds.add(id);
    else selectedObservationIds.delete(id);
    el.checked = selected;
  });
  updateObsSelectionControls();
}

function confirmDeleteObservations() {
  return true;
}

function showObsDeleteError() {
}

async function deleteSelectedObservations() {
  const keys = Array.from(selectedObservationIds);
  if (!keys.length || isDeletingObservations) return;
  if (!confirmDeleteObservations(keys.length)) return;
  setObsDeleteLoading(true);
  try {
    const remainingByDay = new Map();
    for (const record of latestObservationRecords) {
      const dayKey = getObservationDayKey(getObservationRecordDayDate(record));
      if (!remainingByDay.has(dayKey)) {
        remainingByDay.set(dayKey, {
          records: [],
          items: [],
        });
      }
      remainingByDay.get(dayKey).records.push(record);
    }
    remainingByDay.forEach((group) => {
      group.items = flattenOpportunityItems(group.records)
        .filter((item) => !selectedObservationIds.has(item.itemKey));
    });
    const tasks = [];
    remainingByDay.forEach((group) => {
      const originalCount = flattenOpportunityItems(group.records).length;
      if (group.items.length === originalCount) return;
      tasks.push(persistDayOpportunityBoard(group.records, group.items));
    });
    await Promise.all(tasks);
    selectedObservationIds.clear();
    isObsSelectionMode = false;
    await renderObservationsPage();
  } catch {
    showObsDeleteError();
  } finally {
    setObsDeleteLoading(false);
  }
}

function updateObsAddButton() {
  const btn = document.getElementById('obs-add-btn');
  if (!btn) return;
  const count = getTodayOpportunityCount();
  const full = count >= OPP_RANK_MAX;
  btn.disabled = full || isSavingObservation || isPersistingOpp || isDeletingObservations;
  btn.textContent = full ? `今日已满 ${OPP_RANK_MAX} 个` : '加入机会';
}

async function renderObservationsPage() {
  const listEl = document.getElementById('obs-list');
  if (!listEl) return;

  renderObsFilterTabs();
  listEl.innerHTML = '<p class="obs-loading">加载中...</p>';

  try {
    const records = await fetchObservationRecords(obsTimeFilter);
    latestObservationRecords = records;
    const groups = groupObservationRecordsByDay(records)
      .map((group) => ({
        ...group,
        items: flattenOpportunityItems(group.records),
      }))
      .filter((group) => group.items.length);
    if (!groups.length) {
      visibleObservationIds = [];
      selectedObservationIds.clear();
      listEl.innerHTML = obsTimeFilter === 'createdToday'
        ? '<p class="obs-empty">今日暂无机会，点击下方加入。</p>'
        : '<p class="obs-empty">暂无机会，点击下方加入。</p>';
      updateObsSelectionControls();
      updateObsAddButton();
      syncAdminCountdownTimer();
      return;
    }
    syncObsSelectionWithRows(records);
    const isTodayOnly = obsTimeFilter === 'createdToday';
    listEl.innerHTML = groups.map((group) => {
      const countLabel = `${group.items.length}/${OPP_RANK_MAX}`;
      const title = isTodayOnly
        ? `今日 · ${countLabel}`
        : `${formatObservationDateLabel(group.date)} · ${countLabel}`;
      return `<section class="obs-board">${renderOpportunityBoard(group.items, { title })}</section>`;
    }).join('');
    updateObsSelectionControls();
    updateObsAddButton();
    updateAdminCountdowns();
    syncAdminCountdownTimer();
  } catch (err) {
    latestObservationRecords = [];
    visibleObservationIds = [];
    selectedObservationIds.clear();
    listEl.innerHTML = `<p class="obs-error">加载失败：${escapeHtml(String(err?.message || '未知错误'))}</p>`;
    updateObsSelectionControls();
    updateObsAddButton();
    syncAdminCountdownTimer();
  }
}

function openObservationFormPicker(item = null) {
  const picker = document.getElementById('obs-form-picker');
  const errorEl = document.getElementById('obs-form-error');
  if (!picker) return;
  const source = item && typeof item === 'object' && item.itemKey ? item : null;
  if (!source && getTodayOpportunityCount() >= OPP_RANK_MAX) {
    showToast(`今日最多 ${OPP_RANK_MAX} 个机会`);
    return;
  }
  editingOppTarget = source
    ? { itemKey: source.itemKey, item: source }
    : null;
  renderObservationFormList(source || {});
  if (errorEl) errorEl.textContent = '';
  picker.hidden = false;
}

function closeObservationFormPicker() {
  const picker = document.getElementById('obs-form-picker');
  const listEl = document.getElementById('obs-form-list');
  const errorEl = document.getElementById('obs-form-error');
  if (!picker) return;
  picker.hidden = true;
  editingOppTarget = null;
  if (listEl) listEl.innerHTML = '';
  if (errorEl) errorEl.textContent = '';
}

let isSavingObservation = false;

async function submitObservationForm() {
  const errorEl = document.getElementById('obs-form-error');
  const submitBtn = document.getElementById('obs-form-submit');
  const items = collectObservationFormItems();
  if (!items.length) {
    if (errorEl) errorEl.textContent = '请填写名称。';
    document.querySelector('#obs-form-list .obs-form-row__name')?.focus();
    return;
  }
  const item = items[0];
  if (errorEl) errorEl.textContent = '';
  if (isSavingObservation) return;

  isSavingObservation = true;
  updateObsAddButton();
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = '保存中';
  }

  try {
    if (editingOppTarget?.itemKey) {
      const dayRecords = getDayRecordsForItemKey(editingOppTarget.itemKey);
      const current = flattenOpportunityItems(dayRecords);
      const next = current.map((entry) => (
        entry.itemKey === editingOppTarget.itemKey
          ? {
            ...entry,
            name: item.name,
            description: item.description,
          }
          : entry
      ));
      await persistDayOpportunityBoard(dayRecords, next);
      closeObservationFormPicker();
      showToast('已更新');
    } else {
      const todayRecords = await fetchObservationRecords('createdToday');
      const current = flattenOpportunityItems(todayRecords);
      if (current.length >= OPP_RANK_MAX) {
        throw new Error(`今日最多 ${OPP_RANK_MAX} 个机会`);
      }
      await persistDayOpportunityBoard(todayRecords, [
        ...current,
        {
          id: makeObservationItemId(),
          rank: current.length + 1,
          name: item.name,
          description: item.description,
        },
      ]);
      closeObservationFormPicker();
      showToast('已加入今日榜');
    }
    if (currentPage === 'observations') await renderObservationsPage();
  } catch (err) {
    if (errorEl) errorEl.textContent = `保存失败：${String(err?.message || '未知错误')}`;
  } finally {
    isSavingObservation = false;
    updateObsAddButton();
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = '保存';
    }
  }
}

async function moveOpportunityItem(itemKey, delta) {
  const key = String(itemKey ?? '').trim();
  const step = Number(delta);
  if (!key || !Number.isFinite(step) || !step || isPersistingOpp || isObsSelectionMode) return;
  const dayRecords = getDayRecordsForItemKey(key);
  const current = flattenOpportunityItems(dayRecords);
  const index = current.findIndex((item) => item.itemKey === key);
  const nextIndex = index + step;
  if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return;
  const next = current.slice();
  const [moved] = next.splice(index, 1);
  next.splice(nextIndex, 0, moved);
  isPersistingOpp = true;
  updateObsAddButton();
  try {
    await persistDayOpportunityBoard(dayRecords, next.map((item, rankIndex) => ({
      ...item,
      rank: rankIndex + 1,
    })));
    await renderObservationsPage();
  } catch (err) {
    showToast(`排序失败：${String(err?.message || '未知错误')}`);
  } finally {
    isPersistingOpp = false;
    updateObsAddButton();
  }
}

function findOpportunityItemByKey(itemKey) {
  const records = getDayRecordsForItemKey(itemKey);
  return flattenOpportunityItems(records).find((item) => item.itemKey === itemKey) || null;
}

function setFrontMode(mode, options = {}) {
  const next = normalizeFrontMode(mode);
  if (editingStrategyId && !options.force && next !== frontMode) return;
  frontMode = next;
  const trendPanel = document.getElementById('front-trend-panel');
  if (trendPanel) trendPanel.hidden = frontMode !== FRONT_MODE_TREND;
  syncFrontModeSwitchUI();
  if (!isFrontPage()) return;
  updateSaveButtonLabels();
  updateHeaderClearButton();
  updateTradeModeAppearance();
  autoGenerateIfReady();
}

function setPage(mode, options = {}) {
  const { preserveFrontForm = false } = options;
  if (!isAuthReady) {
    showLoginPage();
    return;
  }
  const front = document.getElementById('front-page');
  const admin = document.getElementById('admin-page');
  const stats = document.getElementById('stats-page');
  const winrate = document.getElementById('winrate-page');
  const methodology = document.getElementById('methodology-page');
  const aiAnalysis = document.getElementById('ai-analysis-page');
  const cases = document.getElementById('cases-page');
  const observations = document.getElementById('observations-page');
  const btnFront = document.getElementById('btn-tab-front');
  const btnAdmin = document.getElementById('btn-tab-admin');
  const btnStats = document.getElementById('btn-tab-stats');
  const btnWinrate = document.getElementById('btn-tab-winrate');
  const btnMethodology = document.getElementById('btn-tab-methodology');
  const btnAiAnalysis = document.getElementById('btn-tab-ai-analysis');
  const btnCases = document.getElementById('btn-tab-cases');
  const btnObservations = document.getElementById('btn-tab-observations');
  if (!front || !admin || !stats || !winrate || !methodology || !aiAnalysis || !cases || !observations || !btnFront || !btnAdmin || !btnStats || !btnWinrate || !btnMethodology || !btnAiAnalysis || !btnCases || !btnObservations) return;

  // 兼容旧入口：trend / assist 都归入前台
  let requestedMode = mode;
  let requestedFrontMode = options.frontMode ?? null;
  if (mode === 'trend' || mode === 'assist') {
    requestedMode = 'front';
    requestedFrontMode = FRONT_MODE_TREND;
  }

  // 游客仅允许后台管理
  syncGuestAccessUI();
  if (isGuestAccount()) {
    requestedMode = 'admin';
    requestedFrontMode = null;
  }

  const allowedPages = ['admin', 'stats', 'winrate', 'methodology', 'ai-analysis', 'cases', 'observations', 'front'];
  const normalizedMode = allowedPages.includes(requestedMode) ? requestedMode : 'front';
  const wasFront = isFrontPage(currentPage);
  const wasEditing = Boolean(editingStrategyId);
  const toAdmin = normalizedMode === 'admin';
  const toStats = normalizedMode === 'stats';
  const toWinrate = normalizedMode === 'winrate';
  const toMethodology = normalizedMode === 'methodology';
  const toAiAnalysis = normalizedMode === 'ai-analysis';
  const toCases = normalizedMode === 'cases';
  const toObservations = normalizedMode === 'observations';
  const toFront = normalizedMode === 'front';

  currentPage = normalizedMode;
  clearAdminCopyCurrent();

  front.hidden = !toFront;
  admin.hidden = !toAdmin;
  stats.hidden = !toStats;
  winrate.hidden = !toWinrate;
  methodology.hidden = !toMethodology;
  aiAnalysis.hidden = !toAiAnalysis;
  cases.hidden = !toCases;
  observations.hidden = !toObservations;

  btnFront.classList.toggle('is-active', toFront);
  btnFront.setAttribute('aria-selected', toFront ? 'true' : 'false');
  btnAdmin.classList.toggle('is-active', toAdmin);
  btnAdmin.setAttribute('aria-selected', toAdmin ? 'true' : 'false');
  btnStats.classList.toggle('is-active', toStats);
  btnStats.setAttribute('aria-selected', toStats ? 'true' : 'false');
  btnWinrate.classList.toggle('is-active', toWinrate);
  btnMethodology.classList.toggle('is-active', toMethodology);
  btnAiAnalysis.classList.toggle('is-active', toAiAnalysis);
  btnCases.classList.toggle('is-active', toCases);
  btnObservations.classList.toggle('is-active', toObservations);

  const moreToggle = document.getElementById('admin-more-toggle');
  if (moreToggle) {
    moreToggle.classList.toggle('is-active', toWinrate || toObservations || toMethodology || toAiAnalysis || toCases);
  }
  closeAdminMoreMenu();

  if (!toObservations) resetObsPageState();

  updateHeaderClearButton();

  if (toAdmin) {
    const restoreId = String(pendingAdminFocusId || '').trim();
    const keepAdminState = Boolean(restoreId) || wasEditing;
    resetFrontPage();
    resetAssistPage();
    if (keepAdminState) closeOutcomeStatusPicker();
    else resetAdminPageState();
    pendingAdminFocusId = '';
    restoreConfigForm();
    renderAdminList()
      .then(() => {
        if (restoreId) scrollAdminItemIntoView(restoreId);
      })
      .catch(() => {});
  } else if (toStats) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    renderConfigPage().catch(() => {});
  } else if (toWinrate) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    renderWinratePage().catch(() => {});
  } else if (toMethodology) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    renderMethodologyPage();
  } else if (toAiAnalysis) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    renderAiAnalysisPage();
  } else if (toCases) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    renderCasesPage().catch(() => {});
  } else if (toObservations) {
    pendingAdminFocusId = '';
    resetFrontPage();
    resetAssistPage();
    resetAdminPageState();
    resetObsPageState();
    renderObservationsPage().catch(() => {});
  } else if (toFront) {
    if (preserveFrontForm) closeOutcomeStatusPicker();
    else resetAdminPageState();
    if (!wasFront) {
      if (!preserveFrontForm) {
        resetFrontPage();
        resetAssistPage();
        frontMode = FRONT_MODE_TREND;
      }
    }
    if (requestedFrontMode) {
      frontMode = normalizeFrontMode(requestedFrontMode);
    }
    setFrontMode(frontMode, { force: options.forceFrontMode === true });
    if (preserveFrontForm) {
      updateSaveButtonLabels();
      updateHeaderClearButton();
    }
    syncFrontTimeframeSwitch('trend');
    syncRemarkInputHeight();
  }

  syncAdminCountdownTimer();
}

function showToast(message, duration = 1500) {
  const toast = document.getElementById('app-toast');
  if (!toast) return;
  if (toast._toastTimer) clearTimeout(toast._toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toast._toastTimer = setTimeout(() => {
    toast.hidden = true;
    toast._toastTimer = null;
  }, duration);
}

function flashCopyStrategyBtn(btn, label, duration = 1200) {
  if (!btn) return;
  if (!btn.dataset.defaultLabel) btn.dataset.defaultLabel = btn.textContent;
  if (btn._flashTimer) clearTimeout(btn._flashTimer);
  btn.textContent = label;
  btn._flashTimer = setTimeout(() => {
    btn.textContent = btn.dataset.defaultLabel || '保存';
    btn._flashTimer = null;
  }, duration);
}

let isSavingStrategy = false;

async function copyStrategyOutput() {
  logSave('info', '点击保存');
  const btn = document.getElementById('btn-copy-strategy');
  const errEl = document.getElementById('error');
  const nameEl = document.getElementById('name-input');
  const name = String(nameEl?.value ?? '').trim();
  logSave('info', '保存前状态', {
    currentPage,
    name,
    hasCopyText: Boolean(currentStrategyCopyText),
    hasRecord: Boolean(currentStrategyRecord),
    copyTextLength: currentStrategyCopyText.length,
  });
  if (!name) {
    logSave('warn', '前端拦截：未填写名称');
    if (errEl) errEl.textContent = '保存前请填写名称。';
    flashCopyStrategyBtn(btn, '请填名称');
    return;
  }
  if (errEl) errEl.textContent = '';
  const text = currentStrategyCopyText;
  if (!text) {
    logSave('warn', '前端拦截：策略未生成（copyText 为空）');
    flashCopyStrategyBtn(btn, '无内容');
    return;
  }

  if (isSavingStrategy) {
    logSave('warn', '前端拦截：正在保存中，忽略重复点击');
    return;
  }
  isSavingStrategy = true;
  if (btn) {
    if (!btn.dataset.defaultLabel) btn.dataset.defaultLabel = btn.textContent;
    if (btn._flashTimer) {
      clearTimeout(btn._flashTimer);
      btn._flashTimer = null;
    }
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = '保存中';
  }

  let saved = false;
  try {
    if (!currentStrategyRecord) {
      logSave('warn', '前端拦截：有 copyText 但缺少 record，未发起接口');
      flashCopyStrategyBtn(btn, '保存失败');
      return;
    }
    const adviceOpen = Number(currentStrategyRecord.inputPrice);
    const adviceStop = Number(currentStrategyRecord.inputStopLoss);
    const isEditing = Boolean(editingStrategyId);
    if (adviceOpen > 0 && adviceStop > 0) {
      const advice = await refreshOrderAdvice(adviceOpen, adviceStop, { force: true });
      if (advice?.lossStreak >= ORDER_ADVICE_RULES.lossStreakPause) {
        logSave('info', '连续亏损达到提示阈值', { lossStreak: advice.lossStreak });
      }
    }
    const record = enrichStrategyRecordForSubmit({
      ...currentStrategyRecord,
      strategyName: name,
    });
    logSave('info', 'record 已就绪', record);
    try {
      if (isEditing) {
        await updateStrategy(editingStrategyId, record);
      } else {
        await createStrategy(record);
      }
      saved = true;
      logSave('info', isEditing ? '更新成功' : '保存成功');
    } catch (err) {
      logSave('error', 'Supabase 保存失败', {
        message: err?.message || String(err),
      });
      if (errEl) errEl.textContent = formatStrategySaveError(err);
      flashCopyStrategyBtn(btn, '保存失败');
      return;
    }
    if (saved) {
      clearEditingStrategy();
      setPage('admin');
    }
    flashCopyStrategyBtn(btn, saved ? (isEditing ? '已修改' : '已保存') : '保存失败');
  } finally {
    isSavingStrategy = false;
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
  }
}

const btnCopyStrategy = document.getElementById('btn-copy-strategy');
if (btnCopyStrategy) btnCopyStrategy.addEventListener('click', copyStrategyOutput);

let isSavingAssist = false;

async function saveAssistOutput() {
  const btn = document.getElementById('btn-save-assist');
  const errEl = document.getElementById('assist-error');
  const name = getSubmitStrategyName();
  if (errEl) errEl.textContent = '';
  if (!currentAssistCopyText || !currentAssistRecord) {
    flashCopyStrategyBtn(btn, '无内容');
    return;
  }
  if (isSavingAssist) return;
  isSavingAssist = true;
  if (btn) {
    if (!btn.dataset.defaultLabel) btn.dataset.defaultLabel = btn.textContent;
    if (btn._flashTimer) {
      clearTimeout(btn._flashTimer);
      btn._flashTimer = null;
    }
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = '保存中';
  }

  let saved = false;
  const isEditing = Boolean(editingStrategyId);
  try {
    const record = enrichStrategyRecordForSubmit({
      ...currentAssistRecord,
      strategyName: name,
    });
    if (isEditing) {
      await updateStrategy(editingStrategyId, record);
    } else {
      await createStrategy(record);
    }
    saved = true;
    clearEditingStrategy();
    setPage('admin');
    flashCopyStrategyBtn(btn, isEditing ? '已修改' : '已保存');
  } catch (err) {
    logSave('error', '顺势而为保存失败', {
      message: err?.message || String(err),
    });
    if (errEl) errEl.textContent = formatStrategySaveError(err);
    flashCopyStrategyBtn(btn, '保存失败');
  } finally {
    isSavingAssist = false;
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      if (!saved && !btn._flashTimer) {
        btn.textContent = btn.dataset.defaultLabel || '保存';
      }
    }
  }
}

const btnSaveAssist = document.getElementById('btn-save-assist');
if (btnSaveAssist) btnSaveAssist.addEventListener('click', () => {
  saveAssistOutput().catch(() => {});
});

const assistFromInput = document.getElementById('assist-from-input');
const assistToInput = document.getElementById('assist-to-input');
if (assistFromInput) assistFromInput.addEventListener('input', autoGenerateAssistIfReady);
if (assistToInput) assistToInput.addEventListener('input', autoGenerateAssistIfReady);

const clearAll = () => {
  if (isFrontPage() && editingStrategyId) {
    setPage('admin');
    return;
  }
  if (!isDeveloperMode) return;
  if (currentPage === 'admin') {
    if (!isAdminSelectionMode) {
      enterAdminSelectionMode();
      return;
    }
    if (selectedStrategyIds.size === 0) {
      exitAdminSelectionMode();
      return;
    }
    deleteSelectedStrategies().catch(() => {});
    return;
  }
  if (currentPage === 'observations') {
    if (!isObsSelectionMode) {
      enterObsSelectionMode();
      return;
    }
    if (selectedObservationIds.size === 0) {
      exitObsSelectionMode();
      return;
    }
    deleteSelectedObservations().catch(() => {});
  }
};
const btnClear = document.getElementById('btn-clear');
if (btnClear) btnClear.addEventListener('click', clearAll);

const btnTabFront = document.getElementById('btn-tab-front');
if (btnTabFront) btnTabFront.addEventListener('click', () => setPage('front'));
const btnTabAdmin = document.getElementById('btn-tab-admin');
if (btnTabAdmin) btnTabAdmin.addEventListener('click', () => setPage('admin'));
const btnTabStats = document.getElementById('btn-tab-stats');
if (btnTabStats) btnTabStats.addEventListener('click', () => setPage('stats'));
document.querySelectorAll('[data-unit-cost]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('data-unit-cost');
    setUnitCost(next)
      .then((changed) => {
        if (changed) showToast(`单位本金已设为 ${normalizeUnitCost(next)}`);
      })
      .catch(() => {});
  });
});
function bindMultiplierStep(id, delta) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('click', () => {
    stepMultiplier(delta)
      .then((changed) => {
        if (changed) showToast(`倍数已设为 ${getMultiplier()}`);
      })
      .catch(() => {});
  });
}
bindMultiplierStep('multiplier-dec', -1);
bindMultiplierStep('multiplier-inc', 1);
syncMultiplierUI();
const doubleStopToggle = document.getElementById('double-stop-toggle');
if (doubleStopToggle) {
  doubleStopToggle.addEventListener('click', () => {
    const next = setDoubleStopLoss(!isDoubleStopLoss);
    showToast(next ? '双倍止损已开启' : '双倍止损已关闭');
  });
}
loadDoubleStopLoss();
const developerModeToggle = document.getElementById('developer-mode-toggle');
if (developerModeToggle) {
  developerModeToggle.addEventListener('click', () => {
    const next = !isDeveloperMode;
    setDeveloperMode(next)
      .then(() => {
        showToast(next ? '开发者模式已开启' : '开发者模式已关闭');
      })
      .catch(() => {});
  });
}
const btnTabWinrate = document.getElementById('btn-tab-winrate');
if (btnTabWinrate) btnTabWinrate.addEventListener('click', () => setPage('winrate'));
const btnExportStrategies = document.getElementById('btn-export-strategies');
if (btnExportStrategies) {
  btnExportStrategies.addEventListener('click', () => {
    exportAllStrategies().catch(() => {});
  });
}
const btnTabMethodology = document.getElementById('btn-tab-methodology');
if (btnTabMethodology) btnTabMethodology.addEventListener('click', () => setPage('methodology'));
const btnTabAiAnalysis = document.getElementById('btn-tab-ai-analysis');
if (btnTabAiAnalysis) btnTabAiAnalysis.addEventListener('click', () => setPage('ai-analysis'));
const btnTabCases = document.getElementById('btn-tab-cases');
if (btnTabCases) btnTabCases.addEventListener('click', () => setPage('cases'));
const btnTabObservations = document.getElementById('btn-tab-observations');
if (btnTabObservations) btnTabObservations.addEventListener('click', () => setPage('observations'));
const btnFrontModeTrend = document.getElementById('btn-front-mode-trend');
if (btnFrontModeTrend) btnFrontModeTrend.addEventListener('click', () => setFrontMode(FRONT_MODE_TREND));

function isAdminMoreMenuOpen() {
  const menu = document.getElementById('admin-more-menu');
  return Boolean(menu && !menu.hidden);
}

function openAdminMoreMenu() {
  const menu = document.getElementById('admin-more-menu');
  const toggle = document.getElementById('admin-more-toggle');
  if (!menu || !toggle) return;
  menu.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
}

function closeAdminMoreMenu() {
  const menu = document.getElementById('admin-more-menu');
  const toggle = document.getElementById('admin-more-toggle');
  if (!menu || !toggle) return;
  menu.hidden = true;
  toggle.setAttribute('aria-expanded', 'false');
}

function toggleAdminMoreMenu() {
  if (isAdminMoreMenuOpen()) closeAdminMoreMenu();
  else openAdminMoreMenu();
}

const adminMoreToggle = document.getElementById('admin-more-toggle');
if (adminMoreToggle) {
  adminMoreToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleAdminMoreMenu();
  });
}

document.addEventListener('click', (e) => {
  if (!isAdminMoreMenuOpen()) return;
  const more = document.querySelector('.admin-more');
  const target = e.target;
  if (more && target instanceof Node && more.contains(target)) return;
  closeAdminMoreMenu();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (isAdminMoreMenuOpen()) closeAdminMoreMenu();
});

const obsAddBtn = document.getElementById('obs-add-btn');
if (obsAddBtn) obsAddBtn.addEventListener('click', () => openObservationFormPicker());

const obsListEl = document.getElementById('obs-list');
if (obsListEl) {
  obsListEl.addEventListener('change', (e) => {
    const checkbox = e.target instanceof HTMLElement ? e.target.closest('#obs-list .admin-item__select') : null;
    if (!checkbox) return;
    const id = String(checkbox.getAttribute('data-id') ?? '').trim();
    if (!id) return;
    if (checkbox.checked) selectedObservationIds.add(id);
    else selectedObservationIds.delete(id);
    updateObsSelectionControls();
  });
  obsListEl.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;
    const moveBtn = target.closest('[data-opp-move]');
    if (moveBtn) {
      e.preventDefault();
      moveOpportunityItem(moveBtn.getAttribute('data-opp-key'), moveBtn.getAttribute('data-opp-move'))
        .catch(() => {});
      return;
    }
    if (isObsSelectionMode) return;
    if (target.closest('.admin-item__selector')) return;
    const row = target.closest('[data-opp-key]');
    if (!row) return;
    const item = findOpportunityItemByKey(row.getAttribute('data-opp-key'));
    if (!item) return;
    openObservationFormPicker(item);
  });
}

const obsSelectionEl = document.getElementById('obs-selection');
if (obsSelectionEl) {
  obsSelectionEl.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;
    if (target.closest('#obs-select-all')) {
      setVisibleObsSelection(true);
      return;
    }
    if (target.closest('#obs-clear-selection')) {
      exitObsSelectionMode();
      return;
    }
    if (target.closest('#obs-delete-selected')) {
      deleteSelectedObservations().catch(() => {});
    }
  });
}

const obsFormPicker = document.getElementById('obs-form-picker');
if (obsFormPicker) {
  obsFormPicker.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;
    if (target.getAttribute('data-obs-form-dismiss') === 'true') {
      closeObservationFormPicker();
    }
  });
}

const obsFormCancel = document.getElementById('obs-form-cancel');
if (obsFormCancel) obsFormCancel.addEventListener('click', closeObservationFormPicker);

const obsFormSubmit = document.getElementById('obs-form-submit');
if (obsFormSubmit) obsFormSubmit.addEventListener('click', () => {
  submitObservationForm().catch(() => {});
});

const adminFilterTabsEl = document.getElementById('admin-filter-tabs');
if (adminFilterTabsEl) {
  adminFilterTabsEl.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target.closest('[data-admin-time-filter]') : null;
    if (!target) return;
    const nextFilter = normalizeAdminTimeFilter(target.getAttribute('data-admin-time-filter'));
    if (adminTimeFilter === nextFilter) return;
    adminTimeFilter = nextFilter;
    renderAdminList().catch(() => {});
  });
}

const obsFilterTabsEl = document.getElementById('obs-filter-tabs');
if (obsFilterTabsEl) {
  obsFilterTabsEl.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target.closest('[data-obs-time-filter]') : null;
    if (!target) return;
    const nextFilter = normalizeObsTimeFilter(target.getAttribute('data-obs-time-filter'));
    if (obsTimeFilter === nextFilter) return;
    obsTimeFilter = nextFilter;
    renderObservationsPage().catch(() => {});
  });
}

const adminSelectionEl = document.getElementById('admin-selection');
if (adminSelectionEl) {
  adminSelectionEl.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;
    if (target.closest('#admin-select-all')) {
      setVisibleAdminSelection(true);
      return;
    }
    if (target.closest('#admin-clear-selection')) {
      exitAdminSelectionMode();
      return;
    }
    if (target.closest('#admin-delete-selected')) {
      deleteSelectedStrategies().catch(() => {});
    }
  });
}

const adminListEl = document.getElementById('admin-list');
if (adminListEl) {
  adminListEl.addEventListener('change', (e) => {
    const checkbox = e.target instanceof HTMLElement ? e.target.closest('.admin-item__select') : null;
    if (!checkbox) return;
    const id = String(checkbox.getAttribute('data-id') ?? '').trim();
    if (!id) return;
    if (checkbox.checked) selectedStrategyIds.add(id);
    else selectedStrategyIds.delete(id);
    updateAdminSelectionControls();
  });

  adminListEl.addEventListener('click', async (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;

    const adviceBtn = target.closest('.admin-item__advice');
    if (adviceBtn) {
      e.preventDefault();
      e.stopPropagation();
      const expanded = adviceBtn.getAttribute('aria-expanded') === 'true';
      const detail = adviceBtn.querySelector('.admin-item__advice-detail');
      const summary = adviceBtn.querySelector('.admin-item__advice-summary');
      adviceBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      if (detail) detail.hidden = expanded;
      if (summary) summary.hidden = !expanded;
      return;
    }

    const copyBtn = target.closest('.admin-copy-value, .admin-time-status__value[data-copy-text]');
    if (copyBtn) {
      e.preventDefault();
      e.stopPropagation();
      let text = String(copyBtn.getAttribute('data-copy-text') ?? '').trim();
      if (copyBtn.matches('.admin-time-status__value[data-copy-text]')) {
        const startAt = parseDateValue(copyBtn.getAttribute('data-start-at'));
        const liveText = buildAlarmCopyText('', startAt);
        if (liveText) text = liveText;
      }
      if (!text) return;
      const ok = await copyTextToClipboard(text);
      if (ok) markAdminCopyCurrent(copyBtn);
      showToast(ok ? '已复制' : '复制失败');
      return;
    }

    const editBtn = target.closest('[data-admin-edit]');
    if (editBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(editBtn.getAttribute('data-id') ?? '').trim();
      if (!id || isAdminSelectionMode || isDeletingStrategies) return;
      const row = latestAdminRows.find((item) => String(item?.id ?? '').trim() === id);
      const displayId = String(editBtn.closest('.admin-item')?.getAttribute('data-id') ?? id).trim();
      if (row) startEditStrategy(row, { focusId: displayId });
      return;
    }

    const modeCycleBtn = target.closest('[data-admin-mode-cycle]');
    if (modeCycleBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(modeCycleBtn.getAttribute('data-id') ?? '').trim();
      if (!id || modeCycleBtn.disabled) return;
      const row = latestAdminRows.find((item) => String(item?.id ?? '').trim() === id);
      if (!row) return;
      const nextMode = getNextCycledViewMode(row);
      if (!nextMode) {
        showToast('当前单据无法切换模式');
        return;
      }
      setAdminStrategyViewMode(id, row, nextMode);
      return;
    }

    const counterFoldBtn = target.closest('[data-counter-fold]');
    if (counterFoldBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(counterFoldBtn.getAttribute('data-id') ?? '').trim();
      if (!id) return;
      if (expandedCounterTrendIds.has(id)) expandedCounterTrendIds.delete(id);
      else expandedCounterTrendIds.add(id);
      renderAdminListItems();
      return;
    }

    const outcomeBtn = target.closest('[data-admin-outcome]');
    if (outcomeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(outcomeBtn.getAttribute('data-id') ?? '').trim();
      if (!id || isAdminSelectionMode || isDeletingStrategies) return;
      openOutcomeStatusPicker(
        id,
        outcomeBtn.getAttribute('data-outcome-status'),
      );
    }
  });
}

const outcomeStatusPicker = document.getElementById('status-picker');
if (outcomeStatusPicker) {
  outcomeStatusPicker.addEventListener('click', (e) => {
    const target = e.target instanceof HTMLElement ? e.target : null;
    if (!target) return;
    if (target.getAttribute('data-status-picker-dismiss') === 'true') {
      closeOutcomeStatusPicker();
      return;
    }
    const option = target.closest('[data-outcome-status]');
    if (option) {
      selectOutcomeStatusInPicker(option.getAttribute('data-outcome-status'));
    }
  });
}

const outcomeStatusPickerCancel = document.getElementById('status-picker-cancel');
if (outcomeStatusPickerCancel) outcomeStatusPickerCancel.addEventListener('click', closeOutcomeStatusPicker);

const outcomeStatusPickerSubmit = document.getElementById('status-picker-submit');
if (outcomeStatusPickerSubmit) outcomeStatusPickerSubmit.addEventListener('click', () => {
  submitOutcomeStatusFromPicker().catch(() => {});
});

const expireAlertOkBtn = document.getElementById('expire-alert-ok');
if (expireAlertOkBtn) {
  expireAlertOkBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeExpireAlert();
  });
}

// 安卓需先有用户手势才能后台保活 / 申请通知权限
['pointerdown', 'touchstart', 'click'].forEach((eventName) => {
  document.addEventListener(eventName, () => {
    unlockExpireAlertAudio();
  }, { passive: true, once: false });
});

document.addEventListener('keydown', (e) => {
  const expireAlert = document.getElementById('expire-alert');
  if (expireAlert && !expireAlert.hidden) {
    // 倒计时结束弹框仅允许点击「知道了」关闭，拦截 Esc
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
    }
    return;
  }
  const picker = document.getElementById('status-picker');
  if (e.key === 'Escape' && picker && !picker.hidden) closeOutcomeStatusPicker();
  const obsPicker = document.getElementById('obs-form-picker');
  if (e.key === 'Escape' && obsPicker && !obsPicker.hidden) closeObservationFormPicker();
});

const loginForm = document.getElementById('login-form');
if (loginForm) loginForm.addEventListener('submit', (e) => {
  handleLoginSubmit(e).catch(() => {});
});

window.addEventListener('storage', (e) => {
  if (e.key !== AUTH_STORAGE_KEY) return;
  if (!e.newValue) {
    authSession = null;
    if (authRefreshTimer) {
      clearTimeout(authRefreshTimer);
      authRefreshTimer = null;
    }
    return;
  }
  syncAuthSessionFromStorage();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !authSession?.refresh_token) return;
  if (!isAccessTokenValid()) {
    refreshAuthSessionSafe().catch((err) => {
      if (isAuthRefreshTokenInvalid(err)) forceLogout();
    });
  }
});

initApp().catch(() => showLoginPage());
