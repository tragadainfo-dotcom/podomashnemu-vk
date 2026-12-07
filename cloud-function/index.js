// Функция «Мастерская. По-домашнему» для Yandex Cloud Functions (Node.js 18+).
//  • Приложение открыто всем; список материалов (data.json) лежит в открытом бакете.
//  • Текст статьи (getArticle): донам, админу, тестерам и открытым статьям (free) — целиком,
//    остальным — только начало (вступление и фото) с признаком locked.
//  • access — фоновая проверка при запуске: прогревает функцию и список донов.
//  • Принимает изменения от админа и записывает их в Object Storage (saveData, publish, …).
// Пользователь определяется только по подписанным параметрам запуска ВК — подделать их нельзя.
//
// Переменные окружения (задаются в консоли Yandex Cloud):
//   VK_SECRET      — защищённый ключ приложения ВК (вводит владелец, в коде его нет)
//   VK_APP_ID      — 54803441
//   ADMIN_IDS      — ID ВКонтакте админов через запятую
//   BUCKET         — masterskaya-podomashnemus (открытый: data.json, картинки из админки)
//   PRIVATE_BUCKET — закрытый бакет для текстов статей articles/ (пока не задан — используется BUCKET)
//   VK_GROUP_ID    — ID сообщества «По-домашнему» (число без минуса)
//   VK_GROUP_TOKEN — ключ доступа сообщества (вводит владелец, в коде его нет)
//   ACCESS_MODE    — open (пускать всех, по умолчанию) или donors (только доны)
//   TESTER_IDS     — ID тестеров через запятую: их пускает и без подписки
//
// Функция запускается от сервисного аккаунта с ролью storage.editor:
// IAM-токен берётся из context.token, ключи хранилища не нужны.

const crypto = require('crypto');
const querystring = require('querystring');

const STORAGE = 'https://storage.yandexcloud.net';
const MAX_IMAGE = 1.5 * 1024 * 1024; // 1,5 МБ на картинку
const MAX_DATA = 512 * 1024;        // 512 КБ на data.json
const MAX_ARTICLE = 512 * 1024;     // 512 КБ на одну статью
const BLOCK_TYPES = ['p', 'h', 'ul', 'ol', 'q', 'kv', 'table', 'img', 'video'];

const SIGN_TTL = 24 * 3600;          // подпись запуска действительна сутки (vk_ts — время запуска)
const DONORS_FRESH = 5 * 60 * 1000;  // список донов перезапрашиваем раз в 5 минут
const DONORS_STALE = 60 * 60 * 1000; // если ВК не отвечает — кеш годится до часа

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const reply = (statusCode, body) => ({
  statusCode,
  headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify(body),
});

const ids = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
const dataBucket = () => process.env.PRIVATE_BUCKET || process.env.BUCKET;

// Проверка подписи параметров запуска мини-приложения (алгоритм из документации ВК)
function checkVkSign(search, secret) {
  const query = Object.fromEntries(new URLSearchParams(String(search || '').replace(/^\?/, '')));
  if (!query.sign) return null;
  const ordered = {};
  Object.keys(query).sort().forEach((k) => { if (k.startsWith('vk_')) ordered[k] = query[k]; });
  const hash = crypto.createHmac('sha256', secret)
    .update(querystring.stringify(ordered))
    .digest('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return hash === query.sign ? query : null;
}

async function putObject(key, body, contentType, token, bucket = dataBucket()) {
  const res = await fetch(`${STORAGE}/${bucket}/${key}`, {
    method: 'PUT',
    headers: {
      'X-YaCloud-SubjectToken': token,
      'Content-Type': contentType,
      'Cache-Control': key.endsWith('.json') ? 'no-cache' : 'public, max-age=31536000',
    },
    body,
  });
  if (!res.ok) throw new Error(`storage ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

// Чтение JSON из хранилища от имени функции; null — файла нет
async function getJson(key, token, bucket = dataBucket()) {
  const res = await fetch(`${STORAGE}/${bucket}/${key}`, { headers: { 'X-YaCloud-SubjectToken': token } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`storage ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// Чтение для читателей: из закрытого бакета, а пока перенос не сделан — из открытого (BUCKET).
// Когда открытые копии удалены, второе чтение просто ничего не находит.
// Если закрытый бакет не читается (нет прав и т.п.) — тоже берём из открытого и пишем ошибку в лог.
async function readData(key, token) {
  const hasPrivate = process.env.PRIVATE_BUCKET && process.env.PRIVATE_BUCKET !== process.env.BUCKET;
  try {
    const v = await getJson(key, token);
    if (v || !hasPrivate) return v;
  } catch (e) {
    if (!hasPrivate) throw e;
    console.error(`Закрытый бакет: не прочитать ${key}: ${e.message}`);
  }
  return getJson(key, token, process.env.BUCKET);
}

// Проверка закрытого бакета для админки: можно ли записать и прочитать служебный файл
async function checkPrivate(token) {
  const b = process.env.PRIVATE_BUCKET;
  if (!b || b === process.env.BUCKET) return 'не задан (PRIVATE_BUCKET)';
  try {
    await putObject('healthcheck.json', JSON.stringify({ at: Date.now() }), 'application/json; charset=utf-8', token, b);
    await getJson('healthcheck.json', token, b);
    const one = await getJson('articles/1.json', token, b);
    return one ? 'запись и чтение работают, статьи перенесены' : 'запись и чтение работают, статьи ещё не перенесены';
  } catch (e) { return 'ошибка: ' + e.message; }
}

// Проверка списка материалов; возвращает текст ошибки или null
function badData(data) {
  if (!data || !Array.isArray(data.posts) || !Array.isArray(data.rubrics)) return 'Нет posts/rubrics';
  if (JSON.stringify(data).length > MAX_DATA) return 'Слишком большой файл данных';
  return null;
}

// Проверка статьи {id, title, blocks}; возвращает текст ошибки или null
function badArticle(a) {
  if (!a || !Number.isInteger(a.id) || a.id <= 0) return 'У статьи нет номера';
  if (typeof a.title !== 'string') return 'У статьи нет заголовка';
  if (!Array.isArray(a.blocks) || !a.blocks.length) return 'В статье нет блоков';
  const bad = a.blocks.find((b) => !b || !BLOCK_TYPES.includes(b.t));
  if (bad) return `Неизвестный тип блока: ${bad && bad.t}`;
  if (JSON.stringify(a).length > MAX_ARTICLE) return 'Статья больше 512 КБ';
  return null;
}

async function saveData(data, token) {
  const json = JSON.stringify(data);
  // копия предыдущей версии на всякий случай
  await putObject(`backup/data-${Date.now()}.json`, json, 'application/json; charset=utf-8', token, process.env.BUCKET);
  await putObject('data.json', json, 'application/json; charset=utf-8', token, process.env.BUCKET);
}

// Пост из открытого списка (нужен признак free); кеш на минуту
const listCache = { data: null, at: 0 };
async function postInfo(id, token) {
  if (!listCache.data || Date.now() - listCache.at > 60 * 1000) {
    listCache.data = await getJson('data.json', token, process.env.BUCKET);
    listCache.at = Date.now();
  }
  return (listCache.data?.posts || []).find((p) => p.id === id) || null;
}

// Начало статьи для тех, у кого нет подписки: вступление (до первого заголовка, не больше двух абзацев)
// и одно фото или видео. Рецепт, паспорт и технология сюда не попадают.
function teaser(a) {
  const firstH = a.blocks.findIndex((b) => b.t === 'h');
  const intro = firstH < 0 ? a.blocks : a.blocks.slice(0, firstH);
  const text = intro.filter((b) => b.t === 'p' || b.t === 'q').slice(0, 2);
  const media = intro.find((b) => b.t === 'img' || b.t === 'video') || a.blocks.find((b) => b.t === 'img' || b.t === 'video');
  const keep = new Set([...text, media].filter(Boolean));
  const blocks = [...intro.filter((b) => keep.has(b)), ...(media && !intro.includes(media) ? [media] : [])];
  return { id: a.id, title: a.title, blocks };
}

const saveArticle = (a, token) =>
  putObject(`articles/${a.id}.json`, JSON.stringify({ id: a.id, title: a.title, blocks: a.blocks }), 'application/json; charset=utf-8', token);

// ---------- доны ----------

// Все доны сообщества через groups.getMembers(filter=donut) по ключу сообщества (по 1000 за запрос).
async function vkDonors() {
  const groupId = String(process.env.VK_GROUP_ID || '').replace(/^-/, '');
  const key = process.env.VK_GROUP_TOKEN;
  if (!groupId || !key) throw new Error('не заданы VK_GROUP_ID и VK_GROUP_TOKEN');
  const items = [];
  let count = 0;
  for (let offset = 0; offset === 0 || offset < count; offset += 1000) {
    const body = new URLSearchParams({ group_id: groupId, filter: 'donut', count: '1000', offset: String(offset), access_token: key, v: '5.199' });
    const res = await fetch('https://api.vk.com/method/groups.getMembers', { method: 'POST', body });
    const json = await res.json();
    if (json.error) throw new Error(`ВК ответил ошибкой ${json.error.error_code}: ${json.error.error_msg}`);
    count = json.response.count;
    items.push(...json.response.items);
    if (!json.response.items.length) break;
  }
  return { count, items };
}

// кеш в памяти функции: живёт, пока экземпляр функции «тёплый»
const cache = { set: null, at: 0 };

async function donorSet(fresh = false) {
  const age = Date.now() - cache.at;
  // fresh — «Я оформил подписку, проверить»: перезапросить, если список старше 20 секунд
  if (cache.set && age < (fresh ? 20 * 1000 : DONORS_FRESH)) return cache.set;
  try {
    const { items } = await vkDonors();
    cache.set = new Set(items.map(String));
    cache.at = Date.now();
    return cache.set;
  } catch (e) {
    if (cache.set && age < DONORS_STALE) return cache.set; // ВК молчит — пользуемся недавним списком
    throw e;
  }
}

// Пускать ли пользователя: { ok, reason }. reason: admin | tester | open | donor | not_donor | retry
async function decide(vk, fresh = false) {
  const uid = String(vk.vk_user_id);
  if (ids(process.env.ADMIN_IDS).includes(uid)) return { ok: true, reason: 'admin' };
  if (ids(process.env.TESTER_IDS).includes(uid)) return { ok: true, reason: 'tester' };
  if ((process.env.ACCESS_MODE || 'open') !== 'donors') return { ok: true, reason: 'open' };
  try {
    return (await donorSet(fresh)).has(uid) ? { ok: true, reason: 'donor' } : { ok: false, reason: 'not_donor' };
  } catch {
    return { ok: false, reason: 'retry' };
  }
}

const DENY_TEXT = {
  bad_sign: 'Не удалось проверить запуск. Откройте приложение заново из ВК.',
  expired: 'Сессия устарела. Закройте и откройте приложение заново.',
  not_donor: 'Приложение доступно подписчикам VK Donut.',
  retry: 'Не удалось проверить подписку. Повторите через минуту.',
};

// ---------- обработчик ----------

module.exports.handler = async function (event, context) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'POST only' });

  let req;
  try {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString('utf8') : event.body;
    req = JSON.parse(raw || '{}');
  } catch {
    return reply(400, { error: 'bad json' });
  }

  // 1. Кто это? Только действительная подпись ВК этого приложения, не старше суток
  const deny = (reason, code = 403) => reply(code, { ok: false, reason, error: DENY_TEXT[reason] || reason });
  const vk = checkVkSign(req.launchParams, process.env.VK_SECRET || '');
  if (!vk) return deny('bad_sign');
  if (String(vk.vk_app_id) !== String(process.env.VK_APP_ID)) return deny('bad_sign');
  const ts = Number(vk.vk_ts);
  const now = Math.floor(Date.now() / 1000);
  if (!ts || now - ts > SIGN_TTL || ts - now > 300) return deny('expired');

  const token = context && context.token && context.token.access_token;
  if (!token) return reply(500, { error: 'У функции не указан сервисный аккаунт' });

  try {
    // 2. Фоновая проверка при запуске приложения: прогревает функцию и список донов
    //    recheck — «Я оформил подписку, проверить»: перезапросить список донов
    if (req.action === 'access') {
      const d = await decide(vk, !!req.recheck);
      return reply(200, d);
    }

    // 3. Текст статьи: целиком — донам, админу, тестерам, в режиме open и для открытых статей (free);
    //    остальным — только начало (locked). Проверка при каждом запросе.
    if (req.action === 'getArticle') {
      const id = Number(req.id);
      if (!Number.isInteger(id) || id <= 0) return reply(400, { ok: false, reason: 'bad_id', error: 'Нет номера статьи' });
      const article = await readData(`articles/${id}.json`, token);
      if (!article) return reply(404, { ok: false, reason: 'not_found', error: 'Статья не найдена' });
      const post = await postInfo(id, token).catch(() => null);
      if (post && post.free) return reply(200, { ok: true, article, reason: 'free' });
      const d = await decide(vk, !!req.recheck);
      if (d.ok) return reply(200, { ok: true, article, reason: d.reason });
      return reply(200, { ok: true, locked: true, reason: d.reason, article: teaser(article) });
    }

    // ----- дальше только админ -----
    if (!ids(process.env.ADMIN_IDS).includes(String(vk.vk_user_id))) return reply(403, { error: 'Нет прав админа' });

    // 4. Сохранить весь список материалов
    if (req.action === 'saveData') {
      const err = badData(req.data);
      if (err) return reply(err.startsWith('Слишком') ? 413 : 400, { error: err });
      await saveData(req.data, token);
      return reply(200, { ok: true, posts: req.data.posts.length });
    }

    // 5. Загрузить картинку (JPEG в base64, уже уменьшенную в приложении) — в открытый бакет
    if (req.action === 'uploadImage') {
      const m = /^data:image\/jpeg;base64,(.+)$/.exec(String(req.image || ''));
      if (!m) return reply(400, { error: 'Нужна картинка JPEG' });
      const buf = Buffer.from(m[1], 'base64');
      if (buf.length > MAX_IMAGE) return reply(413, { error: 'Картинка больше 1,5 МБ' });
      const key = `img/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.jpg`;
      await putObject(key, buf, 'image/jpeg', token, process.env.BUCKET);
      return reply(200, { ok: true, url: `${STORAGE}/${process.env.BUCKET}/${key}` });
    }

    // 6. Проверка связи из админки + проба ключа сообщества (только число донов, без ID)
    if (req.action === 'ping') {
      let donors = null; let donutError = null;
      try { donors = (await vkDonors()).count; } catch (e) { donutError = String(e.message || e); }
      return reply(200, {
        ok: true, admin: vk.vk_user_id, donors, donutError,
        mode: process.env.ACCESS_MODE || 'open',
        privateStore: !!process.env.PRIVATE_BUCKET && process.env.PRIVATE_BUCKET !== process.env.BUCKET,
        privateCheck: await checkPrivate(token),
      });
    }

    // 7. Сохранить текст одной статьи (articles/<id>.json)
    if (req.action === 'saveArticle') {
      const err = badArticle(req.article);
      if (err) return reply(400, { error: err });
      await saveArticle(req.article, token);
      return reply(200, { ok: true, id: req.article.id });
    }

    // 8. Опубликовать статью: сначала текст, потом список материалов.
    //    Если текст не записался — список не трогаем. Если не записался список —
    //    сообщаем об этом, черновик остаётся в редакторе, можно повторить.
    if (req.action === 'publish') {
      const a = req.article;
      const err = badArticle(a) || badData(req.data);
      if (err) return reply(400, { error: err });
      const post = req.data.posts.find((p) => p.id === a.id);
      if (!post || !post.article) return reply(400, { error: 'В списке нет поста с этой статьёй' });
      try {
        await saveArticle(a, token);
      } catch (e) {
        return reply(500, { error: 'Текст статьи не сохранился: ' + String(e.message || e) });
      }
      try {
        await saveData(req.data, token);
      } catch (e) {
        return reply(500, { error: 'Текст сохранён, а список материалов — нет. Нажмите «Опубликовать» ещё раз. ' + String(e.message || e) });
      }
      return reply(200, { ok: true, id: a.id, posts: req.data.posts.length });
    }

    // 9. Перенос текстов статей из открытого бакета в закрытый — порциями, чтобы уложиться во время функции.
    //    Без ids — вернуть список номеров статей; с ids (до 5) — скопировать эти. Исходники не трогаем.
    if (req.action === 'movePrivate') {
      const from = process.env.BUCKET; const to = process.env.PRIVATE_BUCKET;
      if (!to || to === from) return reply(400, { error: 'Сначала задайте переменную PRIVATE_BUCKET (закрытый бакет)' });
      if (!Array.isArray(req.ids)) {
        const data = await getJson('data.json', token, from);
        if (!data) return reply(404, { error: 'В открытом бакете нет data.json' });
        return reply(200, { ok: true, ids: data.posts.filter((x) => x.article).map((x) => x.id) });
      }
      const failed = []; let copied = 0;
      for (const id of req.ids.slice(0, 5).map(Number).filter((n) => Number.isInteger(n) && n > 0)) {
        try {
          const a = await getJson(`articles/${id}.json`, token, from);
          if (!a) throw new Error('нет файла');
          await putObject(`articles/${id}.json`, JSON.stringify(a), 'application/json; charset=utf-8', token, to);
          copied += 1;
        } catch (e) { failed.push(`№${id}: ${e.message}`); }
      }
      return reply(200, { ok: !failed.length, copied, failed });
    }

    return reply(400, { error: 'Неизвестное действие' });
  } catch (e) {
    console.error(`${req.action}: ${e.message || e}`);
    return reply(500, { error: String(e.message || e) });
  }
};
