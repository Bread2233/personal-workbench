const { Solar, HolidayUtil } = require('lunar-javascript');
const db = require('../db');

const CACHE_TTL_MS = 30 * 60 * 1000;

const WMO = {
  0: '晴', 1: '晴', 2: '多云', 3: '阴', 45: '雾', 48: '雾凇',
  51: '毛毛雨', 53: '毛毛雨', 55: '毛毛雨', 56: '冻毛毛雨', 57: '冻毛毛雨',
  61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '冻雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒',
  80: '阵雨', 81: '阵雨', 82: '强阵雨', 85: '阵雪', 86: '强阵雪',
  95: '雷阵雨', 96: '雷阵雨伴冰雹', 99: '雷阵雨伴冰雹',
};

function wmoText(code) {
  return WMO[code] != null ? WMO[code] : '未知';
}

async function httpJson(url, timeout = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function today() {
  return db.get().prepare("SELECT date('now','localtime') AS v").get().v;
}

function getSetting(key, def) {
  const row = db.get().prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : def;
}

function setSetting(key, value) {
  db.get()
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .run(key, String(value));
}

// ---------- 多城市 ----------

function getActiveCity() {
  const saved = getSetting('weather.city', '');
  if (saved) return saved;
  // 从城市列表取第一个
  const cities = listCities();
  return cities[0] || '';
}

function listCities() {
  const raw = getSetting('weather.cities', '');
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((c) => typeof c === 'string' && c.trim()) : [];
  } catch {
    return [];
  }
}

function saveCities(cities) {
  setSetting('weather.cities', JSON.stringify([...new Set(cities.map((c) => c.trim()).filter(Boolean))]));
}

function setActiveCity(city) {
  city = String(city || '').trim();
  if (!city) return { ok: false, error: '城市不能为空' };
  const cities = listCities();
  if (!cities.includes(city)) saveCities([...cities, city]);
  setSetting('weather.city', city);
  return { ok: true };
}

function addCity(city) {
  city = String(city || '').trim();
  if (!city) return { ok: false, error: '城市不能为空' };
  const cities = listCities();
  if (cities.includes(city)) return { ok: true, exists: true };
  saveCities([...cities, city]);
  return { ok: true };
}

function removeCity(city) {
  const cities = listCities().filter((c) => c !== city);
  saveCities(cities);
  if (getSetting('weather.city', '') === city) {
    setSetting('weather.city', cities[0] || '');
  }
  return { ok: true };
}

function getForecastDays() {
  const v = Number(getSetting('weather.days', '7'));
  return v === 15 ? 15 : 7;
}

function setForecastDays(n) {
  setSetting('weather.days', n === 15 ? 15 : 7);
  return { ok: true };
}

// ---------- 缓存（按城市） ----------

function cacheKey(city) {
  return city || getActiveCity();
}

function readCache(city) {
  const key = cacheKey(city);
  if (!key) return null;
  const row = db.get().prepare('SELECT * FROM weather_cache WHERE city = ?').get(key);
  if (!row || !row.json) return null;
  const age = Date.now() - new Date(row.updated_at.replace(' ', 'T')).getTime();
  if (age > CACHE_TTL_MS) return null;
  return JSON.parse(row.json);
}

function writeCache(weather) {
  db.get()
    .prepare('INSERT OR REPLACE INTO weather_cache (city, json, updated_at) VALUES (?, ?, datetime(\'now\',\'localtime\'))')
    .run(weather.city, JSON.stringify(weather));
}

// 有城市：地理编码+预报；无城市：IP 定位+预报
async function fetchWeather(city, days) {
  let lat, lon, name;
  if (city) {
    const geo = await httpJson(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh`
    );
    if (!geo || !geo.results || !geo.results[0]) return { error: `未找到城市「${city}」` };
    lat = geo.results[0].latitude;
    lon = geo.results[0].longitude;
    name = geo.results[0].name;
  } else {
    const ip = await httpJson('https://ipwho.is/');
    if (!ip || ip.success !== true) return { error: '无法自动定位，请手动设置城市' };
    lat = ip.latitude;
    lon = ip.longitude;
    name = ip.city;
  }
  const f = await httpJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=${days}`
  );
  if (!f) return { error: '天气服务请求失败' };
  const daily = (f.daily.time || []).map((date, i) => ({
    date,
    text: wmoText(f.daily.weather_code[i]),
    code: f.daily.weather_code[i],
    high: Math.round(f.daily.temperature_2m_max[i]),
    low: Math.round(f.daily.temperature_2m_min[i]),
  }));
  return {
    city: name,
    days,
    temp: Math.round(f.current.temperature_2m),
    feels: Math.round(f.current.apparent_temperature),
    wind: Math.round(f.current.wind_speed_10m),
    code: f.current.weather_code,
    text: wmoText(f.current.weather_code),
    high: Math.round(f.daily.temperature_2m_max[0]),
    low: Math.round(f.daily.temperature_2m_min[0]),
    daily,
  };
}

function lunarFor(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const s = Solar.fromYmd(y, m, d);
  const l = s.getLunar();
  const h = HolidayUtil.getHoliday(y, m, d);
  return {
    text: `${l.getMonthInChinese()}月${l.getDayInChinese()}`,
    ganzhi: `${l.getYearInGanZhi()}年 ${l.getMonthInGanZhi()}月 ${l.getDayInGanZhi()}日`,
    festivals: [...l.getFestivals(), ...l.getOtherFestivals()],
    jieqi: l.getJieQi() || '',
    yi: l.getDayYi(),
    ji: l.getDayJi(),
    holiday: h ? h.getName() : '',
    isWork: h ? h.isWork() : null,
  };
}

// refresh=false 且 allowFetch=false：仅读缓存（今日总览用，不发请求）
async function getWeather({ refresh = false, allowFetch = true, city, days } = {}) {
  const t = today();
  const cached = readCache(city);
  const targetCity = city || getActiveCity();
  const targetDays = days || getForecastDays();
  if (!refresh && cached && cached.days >= targetDays) return { weather: cached, error: '', lunar: lunarFor(t) };
  if (!allowFetch) return { weather: cached, error: '', lunar: lunarFor(t) };

  const w = await fetchWeather(targetCity, targetDays);
  if (w && !w.error) {
    writeCache(w);
    return { weather: w, error: '', lunar: lunarFor(t) };
  }
  return { weather: cached, error: w ? w.error : '天气获取失败', lunar: lunarFor(t) };
}

module.exports = {
  getWeather,
  setCity: setActiveCity,
  getCity: getActiveCity,
  lunarFor,
  today,
  listCities,
  addCity,
  removeCity,
  getForecastDays,
  setForecastDays,
};
