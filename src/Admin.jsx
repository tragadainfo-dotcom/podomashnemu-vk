import React, { useRef, useState } from 'react';
import { callApi, resizeToJpeg } from './cloud.js';
import ArticleEditor from './ArticleEditor.jsx';
import TagsInput from './TagsInput.jsx';

const TYPES = ['Рецепт', 'Разбор', 'Статья'];
const EMPTY = { title: '', rubric: '', type: 'Рецепт', url: '', date: '', tags: [], image: '' };

const nowLocal = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export default function Admin({ data, onSave }) {
  const [draft, setDraft] = useState(data);       // рабочая копия
  const [edit, setEdit] = useState(null);         // материал в форме (null — список)
  const [isNew, setIsNew] = useState(false);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);           // {ok, text}
  const [dirty, setDirty] = useState(false);
  const fileRef = useRef(null);
  const [article, setArticle] = useState(undefined); // редактор статьи: undefined — закрыт, null — новая, пост — правка

  const rubricTitle = (id) => draft.rubrics.find((r) => r.id === id)?.title || '—';
  const list = draft.posts.filter((p) => !q.trim() || p.title.toLowerCase().includes(q.trim().toLowerCase()));

  const startNew = () => {
    setEdit({ ...EMPTY, rubric: draft.rubrics[0]?.id || '', date: nowLocal() });
    setIsNew(true); setMsg(null);
  };
  const startEdit = (p) => { setEdit({ ...p, tags: p.tags || [] }); setIsNew(false); setMsg(null); setArmedDel(false); };
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));

  const applyEdit = () => {
    if (!edit.title.trim() || !edit.url.trim()) { setMsg({ ok: false, text: 'Нужны название и ссылка' }); return; }
    const clean = { ...edit, title: edit.title.trim(), url: edit.url.trim() };
    if (!clean.image) delete clean.image;
    if (!clean.date) delete clean.date;
    if (!clean.tags.length) delete clean.tags;
    setDraft((d) => {
      if (isNew) {
        const id = Math.max(0, ...d.posts.map((p) => Number(p.id) || 0)) + 1;
        return { ...d, posts: [{ ...clean, id }, ...d.posts] };
      }
      return { ...d, posts: d.posts.map((p) => (p.id === clean.id ? clean : p)) };
    });
    setDirty(true); setEdit(null); setMsg(null);
  };

  // подтверждение повторным нажатием: window.confirm внутри ВК на iOS не показывается
  const [armedDel, setArmedDel] = useState(false);
  const remove = () => {
    if (!armedDel) { setArmedDel(true); setMsg({ ok: false, text: 'Нажмите «Да, удалить», чтобы убрать материал из приложения. Сама статья в группе останется.' }); return; }
    setArmedDel(false);
    setDraft((d) => ({ ...d, posts: d.posts.filter((p) => p.id !== edit.id) }));
    setDirty(true); setEdit(null);
  };

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('photo'); setMsg(null);
    try {
      const image = await resizeToJpeg(file);
      const r = await callApi('uploadImage', { image });
      set('image', r.url);
    } catch (err) { setMsg({ ok: false, text: 'Фото: ' + err.message }); }
    setBusy('');
  };

  const save = async () => {
    setBusy('save'); setMsg(null);
    try {
      const r = await callApi('saveData', { data: draft });
      onSave(draft);
      setDirty(false);
      setMsg({ ok: true, text: `Сохранено в облако: ${r.posts} материалов. У всех обновится при следующем открытии.` });
    } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy('');
  };

  const check = async () => {
    setBusy('ping'); setMsg(null);
    try {
      const r = await callApi('ping');
      const donut = r.donors != null ? ` Донов сообщества видно: ${r.donors}.`
        : r.donutError ? ` Проверка донов не прошла: ${r.donutError}.` : '';
      const mode = r.mode === 'donors' ? ' Режим доступа: только доны.' : ' Режим доступа: открыт для всех (open).';
      const store = r.privateStore ? ` Закрытое хранилище: ${r.privateCheck}.` : ' Список и статьи пока в открытом бакете.';
      setMsg({ ok: r.donors != null || !r.donutError, text: `Связь с облаком есть, вы админ (ID ${r.admin}).${donut}${mode}${store}` });
    } catch (err) { setMsg({ ok: false, text: err.message }); }
    setBusy('');
  };

  // статья опубликована: в облаке уже весь список (вместе с прочими правками из админки)
  const published = (next, post) => {
    setDraft(next); onSave(next); setDirty(false);
    setArticle(undefined); setEdit(null);
    setMsg({ ok: true, text: `Опубликовано: «${post.title}». У читателей обновится при следующем открытии.` });
  };

  // Разовый перенос data.json и статей из открытого бакета в закрытый (подтверждение вторым нажатием)
  const [armedMove, setArmedMove] = useState(false);
  const movePrivate = async () => {
    if (!armedMove) { setArmedMove(true); setMsg({ ok: true, text: 'Скопировать тексты статей в закрытое хранилище? Нажмите «Да, перенести».' }); return; }
    setArmedMove(false); setBusy('move'); setMsg({ ok: true, text: 'Готовлю список статей…' });
    try {
      const { ids } = await callApi('movePrivate');
      let copied = 0; const failed = [];
      for (let i = 0; i < ids.length; i += 3) {
        setMsg({ ok: true, text: `Переношу ${Math.min(i + 3, ids.length)} из ${ids.length}…` });
        try {
          const r = await callApi('movePrivate', { ids: ids.slice(i, i + 3) });
          copied += r.copied; failed.push(...r.failed);
        } catch (err) { failed.push(`№${ids.slice(i, i + 3).join(', ')}: ${err.message}`); }
      }
      setMsg({ ok: !failed.length, text: `Скопировано статей: ${copied} из ${ids.length}.` + (failed.length ? ` Не получилось: ${failed.join('; ')}. Нажмите перенос ещё раз — уже скопированные просто перезапишутся.` : ' Всё на месте.') });
    } catch (err) { setMsg({ ok: false, text: 'Перенос: ' + err.message }); }
    setBusy('');
  };

  const Msg = () => msg && <p className={'adm-msg ' + (msg.ok ? 'ok' : 'err')}>{msg.text}</p>;

  if (article !== undefined) {
    const types = [...new Set([...TYPES, ...draft.posts.map((p) => p.type)])];
    return <ArticleEditor key={article?.id ?? 'new'} post={article} data={draft} types={types} onPublished={published} onClose={() => setArticle(undefined)} />;
  }

  if (edit) {
    return (
      <div className="adm">
        <h2 className="adm-h">{isNew ? 'Новый материал' : 'Правка материала'}</h2>
        <label className="adm-l">Название
          <textarea className="adm-in" rows={2} value={edit.title} onChange={(e) => set('title', e.target.value)} />
        </label>
        <label className="adm-l">Ссылка на статью в группе
          <input className="adm-in" type="url" inputMode="url" value={edit.url} onChange={(e) => set('url', e.target.value)} placeholder="https://vk.com/@podomashnemus-…" />
        </label>
        <div className="adm-row">
          <label className="adm-l">Рубрика
            <select className="adm-in" value={edit.rubric} onChange={(e) => set('rubric', e.target.value)}>
              {draft.rubrics.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          <label className="adm-l">Тип
            <select className="adm-in" value={edit.type} onChange={(e) => set('type', e.target.value)}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        <label className="adm-l">Дата (для «Свежее»)
          <input className="adm-in" type="datetime-local" value={edit.date || ''} onChange={(e) => set('date', e.target.value)} />
        </label>
        <label className="adm-l">Теги через запятую
          <TagsInput key={edit.id ?? 'new'} tags={edit.tags} onChange={(t) => set('tags', t)} />
        </label>
        <div className="adm-l">Фото
          <div className="adm-photo">
            <span className="adm-thumb" style={edit.image ? { backgroundImage: `url(${edit.image})` } : undefined}>{!edit.image && '📷'}</span>
            <button type="button" className="adm-btn" disabled={busy === 'photo'} onClick={() => fileRef.current?.click()}>
              {busy === 'photo' ? 'Загружаю…' : edit.image ? 'Заменить' : 'Загрузить фото'}
            </button>
            {edit.image && <button type="button" className="adm-btn ghost" onClick={() => set('image', '')}>Убрать</button>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickPhoto} />
          </div>
        </div>
        <Msg />
        <div className="adm-actions">
          <button type="button" className="adm-btn primary" onClick={applyEdit}>Готово</button>
          {!isNew && <button type="button" className="adm-btn" onClick={() => setArticle(edit)}>{edit.article ? 'Текст статьи' : 'Добавить текст статьи'}</button>}
          <button type="button" className="adm-btn ghost" onClick={() => { setEdit(null); setMsg(null); }}>Отмена</button>
          {!isNew && <button type="button" className="adm-btn danger" onClick={remove}>{armedDel ? 'Да, удалить' : 'Удалить'}</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="adm">
      <h2 className="adm-h">Админка</h2>
      <p className="adm-hint">Правки видны только вам, пока не нажмёте «Сохранить в облако».</p>
      <div className="adm-actions">
        <button type="button" className="adm-btn primary" onClick={() => { setArticle(null); setMsg(null); }}>+ Новая статья</button>
        <button type="button" className="adm-btn" onClick={startNew}>+ Материал-ссылка</button>
        <button type="button" className="adm-btn" disabled={!dirty || busy === 'save'} onClick={save}>
          {busy === 'save' ? 'Сохраняю…' : dirty ? 'Сохранить в облако' : 'Нет изменений'}
        </button>
        <button type="button" className="adm-btn ghost" disabled={busy === 'ping'} onClick={check}>Проверить связь</button>
        <button type="button" className="adm-btn ghost" disabled={!!busy || dirty} onClick={movePrivate}>
          {busy === 'move' ? 'Переношу…' : armedMove ? 'Да, перенести' : 'Перенести в закрытое хранилище'}
        </button>
      </div>
      <Msg />
      <input className="adm-in" type="search" placeholder={`Поиск по ${draft.posts.length} материалам`} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="adm-list">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" className="adm-item" onClick={() => startEdit(p)}>
              <span className="adm-item-t">{p.title}</span>
              <span className="adm-item-m">{p.type} · {rubricTitle(p.rubric)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
