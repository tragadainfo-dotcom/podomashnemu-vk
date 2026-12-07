// Связь с облаком: список материалов — открытый файл (DATA_URL), тексты статей и запись из админки —
// через облачную функцию (DATA_API_URL). Функция сама проверяет подпись ВК, подписку VK Donut и права админа.
import { DATA_API_URL, DATA_URL } from './config.js';

export const API_URL = DATA_API_URL;
// Только показывает вкладку «Админ». Реальную проверку делает функция по подписи ВК.
export const ADMIN_IDS = ['2384548'];

export const isAdmin = () => {
  try {
    const id = new URLSearchParams(window.location.search).get('vk_user_id');
    return !!id && ADMIN_IDS.includes(id);
  } catch { return false; }
};

const valid = (d) => d && Array.isArray(d.posts) && Array.isArray(d.rubrics) && d.rubrics.length > 0;

// Запрос к функции с параметрами запуска; отказ функции превращается в ошибку с reason
async function ask(action, payload = {}, timeoutMs = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // без preflight
      body: JSON.stringify({ action, launchParams: window.location.search, ...payload }),
      signal: ctl.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error || json.ok === false) {
      const e = new Error(json.error || `Ошибка ${res.status}`);
      e.reason = json.reason || (res.status >= 500 ? 'retry' : 'error');
      throw e;
    }
    return json;
  } catch (e) {
    if (!e.reason) { e.reason = 'network'; e.message = 'Нет связи с сервером. Проверьте интернет и повторите.'; }
    throw e;
  } finally { clearTimeout(t); }
}

// Список материалов — открытый файл (как и раньше), приложение видят все
export async function loadCloudData() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 10000);
  try {
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: 'no-store', signal: ctl.signal });
    if (!res.ok) throw new Error(`Ошибка ${res.status}`);
    const d = await res.json();
    if (!valid(d)) throw new Error('Список материалов пуст');
    return d;
  } finally { clearTimeout(t); }
}

// Проверка подписки: { ok, reason }. При запуске идёт в фоне (заодно прогревает функцию);
// recheck — «Я оформил подписку, проверить». Нужна для калькулятора: он открыт только донам.
// Тексты статей функция проверяет отдельно при каждом запросе.
export async function checkAccess(recheck = false) {
  try {
    const r = await ask('access', recheck ? { recheck: true } : {}, 20000);
    return { ok: !!r.ok, reason: r.reason };
  } catch (e) { return { ok: false, reason: e.reason || 'retry' }; }
}

// Текст статьи: { article, locked, reason }. locked — пришло только начало (нет подписки).
// recheck — «Я оформил подписку, проверить»: функция перезапросит список донов.
export async function loadArticle(id, recheck = false) {
  const r = await ask('getArticle', recheck ? { id, recheck: true } : { id });
  return { article: r.article, locked: !!r.locked, reason: r.reason };
}

export async function callApi(action, payload = {}) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // без preflight
    body: JSON.stringify({ action, launchParams: window.location.search, ...payload }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error || `Ошибка ${res.status}`);
  return json;
}

// Фото с телефона → JPEG не шире 800 px (в облако уходит около 100 КБ).
// byWidth: ограничивать только ширину (фото внутри статьи — 720 px по ширине).
export function resizeToJpeg(file, maxSide = 800, quality = 0.82, byWidth = false) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / (byWidth ? img.width : Math.max(img.width, img.height)));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Не удалось открыть фото')); };
    img.src = url;
  });
}
