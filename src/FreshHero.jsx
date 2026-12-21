import React, { useEffect, useRef, useState } from 'react';
import { hasArticle } from './articles.js';

const ROTATION_MS = 7000;

export default function FreshHero({ cover, coverTitle, posts, rubricById, onOpen, enabled }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [visible, setVisible] = useState(true);
  const [foreground, setForeground] = useState(() => !document.hidden);
  const [hovered, setHovered] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const carousel = useRef(null);
  const touch = useRef(null);
  const suppressClick = useRef(false);
  const slides = [{ id: 'cover', img: cover, title: coverTitle }, ...posts.map(post => ({
    id: post.id, post, img: post.image || rubricById[post.rubric]?.image || cover, title: post.title,
  }))];
  const count = slides.length;
  const active = index % count;
  const current = slides[active];
  const advance = (step) => setIndex(i => (i + count + step) % count);
  const automatic = enabled && visible && foreground && !paused && !hovered && !keyboardFocus && !interacting && count > 1;

  useEffect(() => {
    const node = carousel.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => setForeground(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (!automatic) return undefined;
    const timer = setTimeout(() => setIndex(i => (i + 1) % count), ROTATION_MS);
    return () => clearTimeout(timer);
  }, [automatic, active, count]);

  useEffect(() => {
    if (count < 2) return;
    const image = new Image();
    image.src = slides[(active + 1) % count].img;
  }, [active, count, current.img]);

  function pointerDown(e) {
    if (!e.isPrimary || e.button !== 0) return;
    suppressClick.current = false;
    touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    setInteracting(true);
  }

  function pointerEnd(e, ended) {
    const t = touch.current;
    if (!t || t.id !== e.pointerId) return;
    touch.current = null;
    setInteracting(false);
    if (!ended || count < 2) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      suppressClick.current = true;
      advance(dx < 0 ? 1 : -1);
    }
  }

  return (
    <section
      ref={carousel}
      className="fresh-hero"
      aria-label="Свежее на главной"
      aria-roledescription="слайдер"
      onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={() => { setHovered(false); touch.current = null; setInteracting(false); }}
      onFocus={e => { if (e.target.matches(':focus-visible')) setKeyboardFocus(true); }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setKeyboardFocus(false); }}
      onKeyDown={e => {
        if (count < 2 || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        advance(e.key === 'ArrowRight' ? 1 : -1);
      }}
    >
      <div
        className="fresh-hero-media"
        onPointerDown={pointerDown}
        onPointerUp={e => pointerEnd(e, true)}
        onPointerCancel={e => pointerEnd(e, false)}
        onDragStart={e => e.preventDefault()}
      >
        {current.post ? (
          <a
            className="fresh-hero-slide fresh-hero-post"
            href={/^https?:\/\//i.test(current.post.url || '') ? current.post.url : '#'}
            target="_blank"
            rel="noopener noreferrer"
            data-post-id={current.post.id}
            onClick={e => {
              if (suppressClick.current && e.detail !== 0) { suppressClick.current = false; e.preventDefault(); return; }
              if (hasArticle(current.post)) { e.preventDefault(); onOpen(current.post.id); }
            }}
          >
            <img key={current.id} src={current.img} alt="" draggable={false} onError={e => {
              if (e.currentTarget.src !== new URL(cover, document.baseURI).href) e.currentTarget.src = cover;
            }} />
            <div className="fresh-hero-caption">
              <span className="fresh-hero-kicker">Свежее · {current.post.type}</span>
              <h2>{current.title}</h2>
              <span className="fresh-hero-more">Открыть <span aria-hidden="true">›</span></span>
            </div>
          </a>
        ) : (
          <div className="fresh-hero-slide fresh-hero-brand">
            <img src={current.img} alt={current.title} draggable={false} />
          </div>
        )}
      </div>
      {count > 1 && (
        <div className="fresh-hero-controls" role="group" aria-label="Управление слайдером">
          <button className="fresh-hero-skip" type="button" aria-label="Предыдущий слайд" onClick={() => advance(-1)}>‹</button>
          <div className="fresh-hero-dots" aria-label="Выбрать слайд">
            {slides.map((slide, i) => (
              <button key={slide.id} type="button" className="fresh-hero-dot" aria-label={slide.title}
                aria-current={i === active ? 'true' : undefined} onClick={() => setIndex(i)} />
            ))}
          </div>
          <button className="fresh-hero-skip" type="button" aria-label="Следующий слайд" onClick={() => advance(1)}>›</button>
          <button
            className="fresh-hero-play" type="button"
            aria-label={paused ? 'Включить автолистание' : 'Пауза автолистания'}
            onClick={() => setPaused(value => !value)}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
              {paused ? <path d="M5 3.2v9.6L13 8z" /> : <path d="M4 3h3v10H4zm5 0h3v10H9z" />}
            </svg>
          </button>
        </div>
      )}
    </section>
  );
}
