import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import logoWhite from './assets/logo-white.svg';

export const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// индекс для лесенки: карточки появляются по очереди, но не дольше ~0.4 с
export const stag = (i) => ({ '--i': Math.min(i, 12) });

const NUM = /\d+(?:[   ]\d{3})*(?:,\d+)?/g;
const toNum = (s) => parseFloat(s.replace(/[   ]/g, '').replace(',', '.'));
const decs = (s) => (s.split(',')[1] || '').length;
const fmt = (v, d) => v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });

// Граммы «докручиваются» до нового значения, а не меняются скачком
export function CountText({ text, ms = 380 }) {
  const [shown, setShown] = useState(text);
  const cur = useRef(text);
  const raf = useRef(0);

  useEffect(() => {
    const from = cur.current;
    const a = from.match(NUM) || [];
    const b = text.match(NUM) || [];
    if (from === text || reduceMotion() || !a.length || a.length !== b.length) {
      cancelAnimationFrame(raf.current);
      cur.current = text; setShown(text);
      return undefined;
    }
    const parts = text.split(NUM);
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      let out = parts[0];
      b.forEach((s, i) => {
        const v = toNum(a[i]) + (toNum(s) - toNum(a[i])) * e;
        out += (k === 1 ? s : fmt(v, decs(s))) + parts[i + 1];
      });
      cur.current = out; setShown(out);
      if (k < 1) raf.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [text, ms]);

  return <>{shown}</>;
}

// Заставка: логотип и дым, один раз за сессию, 1.6 с
export function Splash() {
  const [on, setOn] = useState(() => {
    if (reduceMotion()) return false;
    try { if (sessionStorage.getItem('splash')) return false; sessionStorage.setItem('splash', '1'); } catch (e) { /* ок */ }
    return true;
  });
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(() => setOn(false), 1600);
    return () => clearTimeout(t);
  }, [on]);
  if (!on) return null;
  return (
    <div className="splash" aria-hidden="true" onClick={() => setOn(false)}>
      <span className="splash-smoke s1" />
      <span className="splash-smoke s2" />
      <span className="splash-smoke s3" />
      <img className="splash-logo" src={logoWhite} alt="" />
    </div>
  );
}

// ===== Появление при прокрутке и пауза бесконечных анимаций вне экрана =====
// ref={watch}: при первом показе добавляет .in (запускает .rv), вне экрана ставит .off (пауза циклов)
const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((es) => {
  es.forEach((e) => {
    const el = e.target;
    el.classList.toggle('off', !e.isIntersecting);
    if (!e.isIntersecting || el.classList.contains('in')) return;
    if (performance.now() - el._t0 > 500) el.style.setProperty('--i', 0); // позже первого экрана — без очереди
    el.classList.add('in');
  });
}, { rootMargin: '0px 0px -6% 0px' });

export const watch = (el) => {
  if (!el) return;
  if (!io) { el.classList.add('in'); return; }
  el._t0 = performance.now();
  io.observe(el);
};

// ===== Числа считаются от 0 при первом появлении =====
const seen = new Set();
export function Count({ n, id, ms = 800 }) {
  const once = id != null;
  const [v, setV] = useState(() => (reduceMotion() || (once && seen.has(id)) ? n : 0));
  const ref = useRef(null);
  useEffect(() => {
    if (reduceMotion() || typeof IntersectionObserver === 'undefined' || (once && seen.has(id))) { setV(n); return undefined; }
    let raf = 0;
    const run = () => {
      if (once) seen.add(id);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); run(); } });
    o.observe(ref.current);
    return () => { o.disconnect(); cancelAnimationFrame(raf); };
  }, [n, id, once, ms]);
  return <span ref={ref} className="count">{v}</span>;
}

// ===== Общее: пауза при скрытой вкладке, параллакс шапки, золотая волна, появление вкладки =====
export function useMotion(story) {
  useEffect(() => {
    if (reduceMotion()) return undefined;
    const root = document.documentElement;
    const vis = () => root.classList.toggle('tab-hidden', document.hidden);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = document.querySelector('.hero-media');
        if (el) el.style.transform = `translate3d(0,${Math.min(window.scrollY, 600) * 0.3}px,0)`;
      });
    };
    const onDown = (e) => {
      const el = e.target.closest?.('.donut a, .hero-search, .rd-calc, .calc-btn, .gate-btn');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const d = Math.max(r.width, r.height) * 2;
      const s = document.createElement('span');
      s.className = 'ripple';
      s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      el.appendChild(s);
      s.addEventListener('animationend', () => s.remove());
    };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointerdown', onDown);
      cancelAnimationFrame(raf);
    };
  }, []);

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduceMotion()) return;
    const v = document.querySelector('.vkuiView__host');
    if (v) { v.classList.remove('tab-in'); void v.offsetWidth; v.classList.add('tab-in'); }
  }, [story]);
}

// золотая полоска над активной вкладкой переезжает к новой (кладётся внутрь Tabbar)
export function TabLine({ active }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const place = () => {
      const it = el?.parentElement.querySelector('.vkuiTabbarItem__selected');
      if (!it) return;
      const pr = el.parentElement.getBoundingClientRect();
      const r = it.getBoundingClientRect();
      el.style.transform = `translateX(${r.left - pr.left + r.width / 2 - 14}px)`;
      el.style.opacity = 1;
    };
    const fresh = !el.dataset.set;
    el.dataset.set = 1;
    if (fresh) { el.style.transition = 'none'; requestAnimationFrame(() => { el.style.transition = ''; }); }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [active]);
  return <span ref={ref} className="tab-line" aria-hidden="true" />;
}

// золотая «пилюля» под выбранным чипом; ref вешается на .chips
export function usePill(dep) {
  const box = useRef(null);
  useLayoutEffect(() => {
    const c = box.current;
    const on = c?.querySelector('.chip[aria-pressed="true"]');
    const p = c?.querySelector('.chip-pill');
    if (!on || !p) return;
    const fresh = !p.dataset.set;
    p.dataset.set = 1;
    if (fresh) { p.style.transition = 'none'; requestAnimationFrame(() => { p.style.transition = ''; }); }
    p.style.width = on.offsetWidth + 'px';
    p.style.height = on.offsetHeight + 'px';
    p.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
    p.style.opacity = 1;
  }, [dep]);
  return box;
}

// примеры запросов меняются в пустом поле поиска
const EXAMPLES = ['Сервелат', 'Свинина', 'Копчение', 'Су-вид'];
export function PhRotate({ hidden }) {
  const [k, setK] = useState(0);
  const off = hidden || reduceMotion();
  useEffect(() => {
    if (off) return undefined;
    const t = setInterval(() => setK((x) => (x + 1) % EXAMPLES.length), 2600);
    return () => clearInterval(t);
  }, [off]);
  if (off) return null;
  return <span key={k} className="ph-rot" aria-hidden="true">{EXAMPLES[k]}</span>;
}
