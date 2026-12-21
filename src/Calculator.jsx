import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CountText } from './motion.jsx';
import { createPortal } from 'react-dom';
import bridge from '@vkontakte/vk-bridge';
import { parseRecipe, scaleItems } from './recipe.js';
import { PRESET_GROUPS, PRESETS, EXTRA_DEFAULTS } from './presets.js';

const STORE_KEY = 'calc_v3';
let appliedN = 0; // номер уже применённого рецепта из статьи (чтобы не вставлять его повторно)
const EXAMPLE = `📝 Рецепт (на 1 кг сырья)
▪️ Соль нитритная - 18 г
▪️ Сахар - 2 г
▪️ Перец чёрный молотый - 1,5 г
▪️ Чеснок сушёный - 1 г`;

const fmtG = (kg) => Math.round(kg * 1000).toLocaleString('ru-RU');
const fmtX = (v) => v.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
const toKg = (m) => parseFloat(String(m).replace(',', '.').replace(/\s/g, '')) / 1000;

export default function Calculator({ incoming }) {
  const [mode, setMode] = useState('custom'); // custom (по умолчанию) | preset
  const [presetId, setPresetId] = useState('doktorskaya');
  const [text, setText] = useState('');
  const [mass, setMass] = useState('');
  const [extras, setExtras] = useState(false);
  const [doses, setDoses] = useState(EXTRA_DEFAULTS.map((x) => String(x.a).replace('.', ',')));
  const [done, setDone] = useState({});
  const [recent, setRecent] = useState([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const loaded = useRef(false);

  // рецепт, присланный кнопкой «Пересчитать» из статьи: подставляем в «Свой рецепт»
  const appliedHere = useRef(false);
  useEffect(() => {
    if (!incoming || incoming.n === appliedN) return;
    appliedN = incoming.n;
    appliedHere.current = true;
    setMode('custom'); setText(incoming.text); setMass(''); setDone({});
  }, [incoming]);

  // восстановить последнее состояние (хранится в аккаунте ВК)
  useEffect(() => {
    bridge.send('VKWebAppStorageGet', { keys: [STORE_KEY] })
      .then((r) => {
        const raw = r.keys?.[0]?.value;
        if (!raw || appliedHere.current) return; // рецепт из статьи важнее старого состояния
        const s = JSON.parse(raw);
        if (s.mode) setMode(s.mode);
        if (s.presetId && PRESETS[s.presetId]) setPresetId(s.presetId);
        setText(s.text || ''); setMass(s.mass || '');
        setExtras(!!s.extras); setDone(s.done || {});
        if (Array.isArray(s.doses) && s.doses.length === EXTRA_DEFAULTS.length) setDoses(s.doses);
        setRecent((s.recent || []).filter((id) => PRESETS[id]));
      })
      .catch(() => {})
      .finally(() => { loaded.current = true; });
  }, []);

  // сохраняем по ходу работы, чтобы ничего не пропало при закрытии
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      const value = JSON.stringify({ mode, presetId, text, mass, extras, doses, done, recent }).slice(0, 4000);
      bridge.send('VKWebAppStorageSet', { key: STORE_KEY, value }).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [mode, presetId, text, mass, extras, doses, done, recent]);

  // шторка: системная «Назад» закрывает её, а не уходит с экрана
  useEffect(() => {
    if (!sheetOpen) return;
    window.history.pushState({ ...(window.history.state || {}), sheet: true }, '');
    const onPop = () => setSheetOpen(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [sheetOpen]);
  const closeSheet = () => window.history.back();

  const choosePreset = (id) => {
    if (mode !== 'preset' || id !== presetId) setDone({});
    setMode('preset');
    setPresetId(id);
    setRecent((r) => [id, ...r.filter((x) => x !== id)].slice(0, 4));
  };
  const pickFromSheet = (id) => { choosePreset(id); setQuery(''); closeSheet(); };
  const switchMode = (m) => { if (m !== mode) { setDone({}); setMode(m); } };

  const preset = PRESETS[presetId];
  const massKg = toKg(mass);

  // рецептура и пересчёт — сразу при вводе
  const calc = useMemo(() => {
    let items; let baseKg = 1; let baseFound = true;
    if (mode === 'preset') {
      const extraItems = EXTRA_DEFAULTS
        .map((x, i) => ({ ...x, a: parseFloat(String(doses[i]).replace(',', '.')) }))
        .filter((x) => x.a > 0);
      items = extras ? [...preset.items, ...extraItems] : preset.items;
    } else {
      const p = parseRecipe(text);
      items = p.items; baseKg = p.baseKg; baseFound = p.baseFound;
    }
    const factor = massKg > 0 ? massKg / baseKg : null;
    // готовая смесь без массы — показываем раскладку на 1 кг
    if (!factor && mode === 'preset') return { items: scaleItems(items, 1), baseKg, baseFound, factor: null, perKg: true };
    return { items: factor ? scaleItems(items, factor) : [], baseKg, baseFound, factor, perKg: false };
  }, [mode, preset, extras, doses, text, massKg]);

  const total = calc.items.length;
  const checked = calc.items.filter((it) => done[it.name]).length;
  const allDone = total > 0 && checked === total;
  const toggle = (name) => setDone((d) => ({ ...d, [name]: !d[name] }));

  const q = query.trim().toLowerCase();
  const groups = PRESET_GROUPS
    .map((gr) => ({ ...gr, items: gr.items.filter((p) => !q || p.name.toLowerCase().includes(q) || gr.title.toLowerCase().includes(q)) }))
    .filter((gr) => gr.items.length);

  return (
    <div className="calc">

      <div className="tool-switch" role="tablist" aria-label="Режим калькулятора">
        <button type="button" role="tab" tabIndex={mode === 'custom' ? 0 : -1} aria-selected={mode === 'custom'} onClick={() => switchMode('custom')}>Свой рецепт</button>
        <button type="button" role="tab" tabIndex={mode === 'preset' ? 0 : -1} aria-selected={mode === 'preset'} onClick={() => switchMode('preset')}>Готовые смеси</button>
      </div>
      <p className="calc-lead">Пряности и пищевые добавки на вашу массу сырья.</p>

      <button
        className="calc-help-toggle"
        aria-expanded={helpOpen}
        aria-controls="calc-help"
        onClick={() => setHelpOpen((v) => !v)}
      >
        <span className="calc-help-icon" aria-hidden="true">?</span>
        {helpOpen ? 'Скрыть' : 'Как пользоваться'}
      </button>
      {helpOpen && (
        <ol id="calc-help" className="calc-help">
          <li>«Свой рецепт»: вставьте рецепт с пряностями и добавками. Если граммы даны не на 1 кг, напишите массу в первой строке, например «на 2 кг». «Готовые смеси»: выберите рецептуру по ГОСТ, она показана на 1 кг.</li>
          <li>Введите, сколько у вас фарша, в граммах. Граммы пересчитаются сами.</li>
          <li>Отмечайте галочкой то, что уже добавили.</li>
          <li>Дробь в названии, например «Сахар/декстроза», значит одно из двух на выбор.</li>
        </ol>
      )}


      {mode === 'preset' && (<>
      <span className="calc-label" id="calc-recipe-label">Рецептура</span>
      <button className="calc-pick" aria-labelledby="calc-recipe-label" aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
        <span className="calc-pick-img" style={{ backgroundImage: `url(${preset.image})` }} aria-hidden="true" />
        <span className="calc-pick-text">
          <span className="calc-pick-name">{preset.name}</span>
          <span className="calc-pick-sub">{preset.gost} · на 1 кг</span>
        </span>
        <svg className="calc-pick-chev" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>

      {recent.length > 0 && (
        <div className="calc-recent" role="group" aria-label="Недавние">
          <span className="calc-recent-label">Недавние:</span>
          {recent.map((id) => (
            <button
              key={id}
              className="calc-chip"
              aria-pressed={mode === 'preset' && id === presetId}
              onClick={() => choosePreset(id)}
            >
              {PRESETS[id].name}
            </button>
          ))}
        </div>
      )}
      </>)}

      {mode === 'custom' && (
        <>
          <label className="calc-label" htmlFor="calc-text">Рецепт</label>
          <textarea
            id="calc-text"
            className="calc-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={EXAMPLE}
            rows={7}
          />
        </>
      )}

      <label className="calc-label" htmlFor="calc-mass">Масса сырья</label>
      <div className="calc-mass">
        <input
          id="calc-mass"
          inputMode="decimal"
          value={mass}
          onChange={(e) => setMass(e.target.value.replace(/[^\d.,\s]/g, ''))}
          placeholder="3400"
        />
        <span>г</span>
      </div>
      {calc.perKg && <p className="calc-factor">Раскладка на 1 000 г. Введите массу — пересчитаю на ваше сырьё.</p>}
      {calc.factor && (
        <p className="calc-factor">
          Рецептура на {fmtG(calc.baseKg)} г{!calc.baseFound && ' (в тексте не указано, считаю от 1000 г)'}, пересчёт ×{fmtX(calc.factor)}
        </p>
      )}

      {mode === 'preset' && (
        <label className="calc-extra">
          <input type="checkbox" checked={extras} onChange={(e) => setExtras(e.target.checked)} />
          <span className="calc-extra-box" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </span>
          Добавить фосфат/аскорбат
        </label>
      )}
      {mode === 'preset' && extras && (
        <div className="calc-doses">
          {EXTRA_DEFAULTS.map((x, i) => (
            <label key={x.name} className="calc-dose">
              <span className="calc-dose-name">{x.name}</span>
              <span className="calc-dose-field">
                <input
                  inputMode="decimal"
                  value={doses[i]}
                  aria-label={`${x.name}, граммов на 1 кг`}
                  onChange={(e) => { const v = e.target.value.replace(/[^\d.,]/g, ''); setDoses((d) => d.map((y, j) => (j === i ? v : y))); }}
                />
                <span>г/кг</span>
              </span>
            </label>
          ))}
          <button
            className="calc-dose-reset"
            onClick={() => setDoses(EXTRA_DEFAULTS.map((x) => String(x.a).replace('.', ',')))}
          >
            Сбросить
          </button>
        </div>
      )}

      {!calc.factor && mode === 'custom' && <p className="calc-hint">Вставьте рецепт и введите массу сырья — здесь появится список с граммами.</p>}
      {calc.factor && mode === 'custom' && total === 0 && (
        <p className="calc-error" role="alert">
          {text.trim() ? 'Не нашёл в тексте ингредиентов с граммами. Строки должны быть вида «Нитритная соль — 18 г».' : 'Вставьте текст рецепта.'}
        </p>
      )}

      {total > 0 && (
        <>
          <div className="calc-progress-row">
            <span className="calc-progress-title">{calc.perKg ? 'На 1 кг' : 'Отмерить'}</span>
            <span className="calc-progress-text">{allDone ? 'Всё добавлено' : `Добавлено ${checked} из ${total}`}</span>
          </div>
          <div className="calc-progress" aria-hidden="true">
            <div className="calc-progress-bar" style={{ transform: `scaleX(${checked / total})` }} />
            {allDone && (
              <div className="calc-burst">
                {Array.from({ length: 10 }, (_, k) => (
                  <i key={k} style={{ '--dx': `${Math.round(Math.cos((k / 10) * 2 * Math.PI) * 46)}px`, '--dy': `${Math.round(Math.sin((k / 10) * 2 * Math.PI) * 30 - 16)}px` }} />
                ))}
              </div>
            )}
          </div>

          <ul className="calc-list">
            {calc.items.map((it) => (
              <li key={it.name}>
                <button
                  className={'calc-item' + (done[it.name] ? ' is-done' : '')}
                  role="checkbox"
                  aria-checked={!!done[it.name]}
                  onClick={() => toggle(it.name)}
                >
                  <span className="calc-check" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
                  <span className="calc-name">{it.name}</span>
                  {it.amount && <span className="calc-amount"><CountText text={it.amount} /></span>}
                </button>
              </li>
            ))}
          </ul>

          <div className="calc-actions">
            <button className="calc-btn-ghost" onClick={() => setDone({})}>Снять отметки</button>
          </div>
        </>
      )}

      {sheetOpen && createPortal(
        <div className="calc-sheet-wrap">
          <button className="calc-sheet-backdrop" aria-label="Закрыть список" onClick={closeSheet} />
          <div className="calc-sheet" role="dialog" aria-modal="true" aria-label="Рецептура">
            <div className="calc-sheet-grab" aria-hidden="true" />
            <div className="calc-sheet-head">
              <span className="calc-sheet-title">Рецептура</span>
              <button className="calc-sheet-close" aria-label="Закрыть" onClick={closeSheet}>
                <svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
              </button>
            </div>
            <input
              className="calc-sheet-search"
              type="search"
              placeholder="Найти изделие"
              aria-label="Найти изделие"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <div className="calc-sheet-list">
              {groups.map((gr) => (
                <div key={gr.title}>
                  <div className="calc-sheet-group">{gr.title} <span>· {gr.gost}</span></div>
                  {gr.items.map((p) => {
                    const sel = mode === 'preset' && p.id === presetId;
                    return (
                      <button key={p.id} className={'calc-sheet-item' + (sel ? ' is-sel' : '')} onClick={() => pickFromSheet(p.id)}>
                        <span className="calc-pick-img" style={{ backgroundImage: `url(${p.image})` }} aria-hidden="true" />
                        <span className="calc-sheet-name">{p.name}</span>
                        {sel && <svg viewBox="0 0 24 24" width="20" height="20" aria-label="выбрано"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="var(--gold)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                      </button>
                    );
                  })}
                </div>
              ))}
              {groups.length === 0 && <p className="calc-hint">Ничего не нашлось</p>}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
