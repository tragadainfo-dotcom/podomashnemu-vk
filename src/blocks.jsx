import React, { useMemo, useState } from 'react';
import { watch, stag } from './motion.jsx';

// Показ статьи по блокам. Общий для читалки (Reader.jsx) и предпросмотра в редакторе админки,
// чтобы статья в предпросмотре выглядела ровно так же, как у читателя.

// ссылки в тексте открываем в новой вкладке
const safeHtml = (h) => h.replace(/<a href=/g, '<a target="_blank" rel="noopener noreferrer" href=');

function Pic({ src, cap, url }) {
  const [bad, setBad] = useState(false);
  const [ok, setOk] = useState(false);
  if (bad) {
    return (
      <a className="rd-miss" href={url} target="_blank" rel="noopener noreferrer">
        📷 {cap ? cap + ' — ' : ''}фото и таблицы смотрите в статье в группе
      </a>
    );
  }
  return (
    <figure className="rd-fig rv" ref={watch}>
      <img
        className={'rd-img' + (ok ? ' is-ok' : '')}
        src={src}
        alt={cap || ''}
        loading="lazy"
        referrerPolicy="no-referrer"
        ref={(el) => { if (el?.complete && el.naturalWidth) setOk(true); }}
        onLoad={() => setOk(true)}
        onError={() => setBad(true)}
      />
      {cap && <figcaption>{cap}</figcaption>}
    </figure>
  );
}

// ролик из статьи: обложка с кнопкой, по нажатию открывается видео в ВК
function Video({ url, poster, cap }) {
  const [bad, setBad] = useState(!poster);
  return (
    <figure className="rd-fig">
      <a className="rd-video" href={url} target="_blank" rel="noopener noreferrer" aria-label="Смотреть видео в ВК">
        {!bad && <img src={poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />}
        <span className="rd-play" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
        </span>
        <span className="rd-video-label">Смотреть видео</span>
      </a>
      {cap && <figcaption>{cap}</figcaption>}
    </figure>
  );
}

export function Block({ b, url }) {
  switch (b.t) {
    case 'h':
      return <h3 className="rd-h rv" ref={watch}>{b.x}</h3>;
    case 'p':
      return <p className="rd-p rv" ref={watch} dangerouslySetInnerHTML={{ __html: safeHtml(b.x) }} />;
    case 'q':
      return <blockquote className="rd-q rv" ref={watch} dangerouslySetInnerHTML={{ __html: safeHtml(b.x) }} />;
    case 'ul':
    case 'ol': {
      const Tag = b.t;
      return (
        <Tag className="rd-list">
          {b.items.map((it, i) => <li key={i} className="rv" style={stag(i)} ref={watch} dangerouslySetInnerHTML={{ __html: safeHtml(it) }} />)}
        </Tag>
      );
    }
    case 'kv':
      return (
        <dl className="rd-kv rv" ref={watch}>
          {b.rows.map(([k, v], i) => (
            <div key={i}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      );
    case 'table': {
      const hasHead = b.head.some((c) => c.trim());
      return (
        <div className="rd-tablewrap">
          <table className="rd-table">
            {hasHead && (
              <thead><tr>{b.head.map((c, i) => <th key={i} dangerouslySetInnerHTML={{ __html: safeHtml(c) }} />)}</tr></thead>
            )}
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>{r.map((c, j) => <td key={j} dangerouslySetInnerHTML={{ __html: safeHtml(c) }} />)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'img':
      return <Pic src={b.src} cap={b.cap} url={url} />;
    case 'video':
      return <Video url={b.url} poster={b.poster} cap={b.cap} />;
    default:
      return null;
  }
}

export const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

// Состав рецепта: от заголовка «Рецепт (на … кг)», «Состав» или «Ингредиенты» до следующего заголовка.
// Заголовок ищем сначала среди заголовков, потом среди абзацев («Рецепт очень вкусной…»).
// Если заголовка нет — берём первый список, где у пунктов указаны граммы.
const RECIPE_HEAD = /рецепт\s*\(на|^[^\p{L}]*(рецепт|состав|ингредиенты)(?![\p{L}])/iu;
const AMOUNT = /\d\s*(г|гр|кг|мл|шт)(?![\p{L}/])/iu; // «3–5 г/кг» — это дозировка, а не рецепт

function collect(blocks, start) {
  const lines = [];
  let end = start;
  for (let i = start + 1; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.t === 'h') break;
    if (b.t === 'ul') { b.items.forEach((it) => lines.push('▪️ ' + plain(it))); end = i; }
  }
  // в составе должна быть хотя бы одна строка с граммами, иначе это не рецепт
  return lines.some((l) => AMOUNT.test(l)) ? { end, text: plain(blocks[start].x) + '\n' + lines.join('\n') } : null;
}

export function findRecipe(blocks) {
  for (const kind of ['h', 'p']) {
    const start = blocks.findIndex((b) => b.t === kind && RECIPE_HEAD.test(plain(b.x)));
    const r = start >= 0 && collect(blocks, start);
    if (r) return r;
  }
  // список с граммами: хотя бы два пункта с количеством («20 гр/кг» тоже считается), один из них — без «/кг»
  const AMOUNT_ANY = /\d\s*(г|гр|кг|мл|шт)(?![\p{L}])/iu;
  const i = blocks.findIndex((b) => b.t === 'ul'
    && b.items.filter((it) => AMOUNT_ANY.test(plain(it))).length >= 2
    && b.items.some((it) => AMOUNT.test(plain(it))));
  if (i < 0) return null;
  return { end: i, text: 'Рецепт\n' + blocks[i].items.map((it) => '▪️ ' + plain(it)).join('\n') };
}

// Все блоки статьи + кнопка «Пересчитать на мою массу» сразу после состава рецепта
export function ArticleBlocks({ blocks, url, onCalc }) {
  const recipe = useMemo(() => findRecipe(blocks), [blocks]);
  return blocks.map((b, i) => (
    <React.Fragment key={i}>
      <Block b={b} url={url} />
      {recipe && i === recipe.end && (
        <button type="button" className="rd-calc" ref={watch} onClick={() => onCalc(recipe.text)}>
          Пересчитать на мою массу
        </button>
      )}
    </React.Fragment>
  ));
}
