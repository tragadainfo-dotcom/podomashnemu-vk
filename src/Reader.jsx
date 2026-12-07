import React, { useEffect, useRef, useState } from 'react';
import { Icon28BookmarkAddOutline, Icon28BookmarkCheckOutline } from '@vkontakte/icons';
import { loadArticle } from './cloud.js';
import { ArticleBlocks } from './blocks.jsx';
import { CONFIG } from './config.js';

const SKEL = ['92%', '100%', '84%', '96%', '58%'];

export default function Reader({ post, rubric, bm, onBack, onCalc, freePosts = [], onOpen }) {
  const [art, setArt] = useState(null);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false); // «Я оформил подписку, проверить»
  const saved = bm.has(post.id);
  const bar = useRef(null);
  // тонкая золотая полоса: сколько статьи уже прочитано
  const onScroll = (e) => {
    const el = e.currentTarget;
    if (bar.current) bar.current.style.transform = `scaleX(${el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)})`;
  };

  useEffect(() => {
    let alive = true;
    setArt(null); setFailed(false);
    // текст статьи через облачную функцию (она проверяет подписку при каждом запросе)
    loadArticle(post.id)
      .then((d) => { if (alive) setArt(d); })  // { article, locked, reason }
      .catch((e) => { if (alive) setFailed(e.reason === 'not_found' || e.reason === 'network' || e.reason === 'error' ? true : e.message); });
    return () => { alive = false; };
  }, [post.id]);

  const recheck = async () => {
    setChecking(true);
    try {
      const d = await loadArticle(post.id, true);
      setArt(d);
    } catch { /* оставляем начало статьи */ }
    setChecking(false);
  };

  // пока читаем, страница под экраном не прокручивается
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  return (
    <div className="rd" role="dialog" aria-label={post.title} onScroll={onScroll}>
      <div className="rd-bar">
        <span className="rd-progress" ref={bar} aria-hidden="true" />
        <button type="button" className="rd-back" onClick={onBack} aria-label="Назад">
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="rd-bar-title">{rubric?.short ?? rubric?.title ?? 'Материал'}</span>
        <button type="button" className="rd-save" onClick={() => bm.toggle(post.id)} aria-label={saved ? 'Убрать из избранного' : 'В избранное'}>
          {saved ? <Icon28BookmarkCheckOutline fill="var(--gold)" /> : <Icon28BookmarkAddOutline fill="rgba(255,255,255,.6)" />}
        </button>
      </div>

      <article className="rd-body">
        <h2 className="rd-title">{post.title}</h2>
        <div className="rd-meta">
          <span>{post.type}</span>
          {rubric && <span>{rubric.title}</span>}
        </div>

        {!art && !failed && (
          <div className="rd-skel" role="status" aria-label="Загружаю">
            {SKEL.map((w, i) => <span key={i} style={{ width: w }} />)}
          </div>
        )}
        {failed && (
          <p className="rd-state">{typeof failed === 'string' ? failed : 'Не удалось открыть текст. Статья доступна в группе.'}</p>
        )}
        {art && <ArticleBlocks blocks={art.article.blocks} url={post.url} onCalc={onCalc} />}

        {art?.locked && (
          <div className="rd-lock">
            <p className="rd-lock-title">Продолжение — для подписчиков VK Donut</p>
            <p className="rd-lock-text">
              {art.reason === 'retry'
                ? 'Не удалось проверить подписку. Если вы уже дон, нажмите «Проверить» чуть позже.'
                : 'Рецепт, технология и пересчёт на вашу массу откроются после оформления подписки.'}
            </p>
            <a className="gate-btn primary" href={CONFIG.donutUrl} target="_blank" rel="noreferrer">
              Стать доном{CONFIG.donutPrice ? ` · ${CONFIG.donutPrice}` : ''}
            </a>
            <button type="button" className="gate-btn" disabled={checking} onClick={recheck}>
              {checking ? 'Проверяю…' : 'Я оформил подписку, проверить'}
            </button>
            {freePosts.length > 0 && (
              <div className="rd-free">
                <p className="rd-lock-text">Без подписки можно прочитать целиком:</p>
                {freePosts.map((p) => (
                  <button key={p.id} type="button" className="rd-free-item" onClick={() => onOpen(p.id)}>{p.title}</button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="rd-foot">
          <a className="rd-open" href={post.url} target="_blank" rel="noopener noreferrer">Открыть в группе</a>
        </div>
      </article>
    </div>
  );
}
