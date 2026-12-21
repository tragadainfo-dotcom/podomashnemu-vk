import React, { useEffect, useMemo, useState } from 'react';
import bridge from '@vkontakte/vk-bridge';
import {
  Epic, Tabbar, TabbarItem, View, Panel, PanelHeader, PanelHeaderBack,
  Group, Search, Placeholder, IconButton,
} from '@vkontakte/vkui';
import {
  Icon28HomeOutline, Icon28SearchOutline, Icon28BookmarkOutline,
  Icon28BookmarkAddOutline, Icon28BookmarkCheckOutline, Icon24SearchOutline,
  Icon28WrenchOutline, Icon28SettingsOutline, Icon28FireOutline, Icon28NotebookCheckOutline,
  Icon28ListNumberOutline, Icon28BookSpreadOutline,
} from '@vkontakte/icons';
import bundled from './data.json';
import { isAdmin, loadCloudData } from './cloud.js';
import Admin from './Admin.jsx';
import { CONFIG } from './config.js';
import { useBookmarks } from './bookmarks.js';
import Calculator from './Calculator.jsx';
import FreshHero from './FreshHero.jsx';
import Reader from './Reader.jsx';
import { hasArticle } from './articles.js';
import cover from './assets/cover.jpg';
import { Splash, stag, watch, Count, useMotion, PhRotate, reduceMotion } from './motion.jsx';

const FRESH_COUNT = 5;
const EXTRA_TOOLS = [
  {
    id: 'casing-workbench',
    title: 'Оболочки и батоны',
    description: 'Простой расчёт и ПРО в одном инструменте',
    icon: Icon28ListNumberOutline,
    sandbox: 'allow-scripts',
  },
  {
    id: 'sous-vide',
    title: 'Калькулятор су-вид',
    description: 'Расчёт термообработки',
    icon: Icon28FireOutline,
    sandbox: 'allow-scripts',
  },
  {
    id: 'curing-journal',
    title: 'Журнал вяления',
    description: 'Усушка, климат и сроки',
    icon: Icon28NotebookCheckOutline,
    sandbox: 'allow-scripts allow-same-origin allow-forms',
  },
  {
    id: 'posol-nitrit',
    title: 'Посол и нитрит',
    description: 'Закладка, остаточный нитрит и факторы риска',
    icon: Icon28BookSpreadOutline,
    sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox',
  },
  {
    id: 'curing-pair',
    title: 'Посол: два калькулятора',
    description: 'Исходные расчёты посола и нитрита в одном экране',
    icon: Icon28BookSpreadOutline,
    sandbox: 'allow-scripts',
  },
  {
    id: 'posol-time',
    title: 'Время посола',
    description: 'Цельный кусок и кусочки',
    icon: Icon28NotebookCheckOutline,
    sandbox: 'allow-scripts allow-popups allow-popups-to-escape-sandbox',
  },
];
// всё, что считается из списка материалов (из облака или встроенного)
const derive = (data) => {
  const posts = data.posts;
  return {
    data,
    posts,
    rubricById: Object.fromEntries(data.rubrics.map((r) => [r.id, r])),
    fresh: posts.filter((p) => p.date).sort((a, b) => b.date.localeCompare(a.date)).slice(0, FRESH_COUNT),
    TYPES: ['Все', ...new Set(posts.map((p) => p.type))],
  };
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }) : null;

const plural = (n) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'материал';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'материала';
  return 'материалов';
};

function PostRow({ post, bm, rubricById, onOpen, showRubric = true, showDate = false, i = 0 }) {
  const saved = bm.has(post.id);
  const rubric = rubricById[post.rubric];
  // своё фото статьи, если есть; иначе картинка рубрики
  const thumb = post.image ?? rubric?.image;
  const inApp = hasArticle(post.id);
  return (
    <div className="post rv" style={stag(i)} ref={watch}>
      <a
        className="post-main"
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={inApp ? (e) => { e.preventDefault(); onOpen(post.id); } : undefined}
      >
        <span
          className="post-thumb"
          style={thumb ? { backgroundImage: `url(${thumb})` } : undefined}
          aria-hidden="true"
        >
          {!thumb && (rubric?.emoji ?? '📄')}
        </span>
        <span className="post-text">
          <span className="post-title">{post.title}</span>
          <span className="post-meta">
            <span className="post-type">{post.type}</span>
            {inApp && <span className="post-inapp">читать здесь</span>}
            {showDate && post.date && <span>{fmtDate(post.date)}</span>}
            {showRubric && rubric && <span>{rubric.title}</span>}
          </span>
          {post.tags?.length > 0 && (
            <span className="post-tags">
              {post.tags.map((t) => '#' + t).join(' ')}
            </span>
          )}
        </span>
      </a>
      <IconButton
        label={saved ? 'Убрать из избранного' : 'В избранное'}
        onClick={() => bm.toggle(post.id)}
      >
        <span key={String(saved)} className={'bm-icon' + (saved ? ' is-saved' : '')}>
          {saved ? <Icon28BookmarkCheckOutline fill="var(--gold)" /> : <Icon28BookmarkAddOutline fill="rgba(255,255,255,.5)" />}
        </span>
      </IconButton>
    </div>
  );
}

function Chips({ value, onChange, types }) {
  if (types.length <= 2) return null; // один тип — выбирать не из чего
  return (
    <div className="tool-switch tool-switch-compact content-tool-switch" role="group" aria-label="Тип материала">
      {types.map((t) => (
        <button key={t} type="button" aria-pressed={value === t} onClick={() => onChange(t)}>
          {t}
        </button>
      ))}
    </div>
  );
}

function ToolRow({ title, description, children, onClick }) {
  return (
    <div className="post">
      <button className="post-main sketch-tool" type="button" onClick={onClick}>
        <span className="post-thumb sketch-tool-icon" aria-hidden="true">{children}</span>
        <span className="post-text">
          <span className="post-title">{title}</span>
          <span className="post-meta">{description}</span>
        </span>
      </button>
    </div>
  );
}

function ToolList({ onOpen }) {
  return (
    <div className="tools-list" role="group" aria-label="Список инструментов">
      <ToolRow title="Калькулятор рецептов" description="Пересчитать на свою массу" onClick={() => onOpen('calc')}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M8 8h8M8.5 12h1m5 0h1m-7 4h1m5 0h1" />
        </svg>
      </ToolRow>
      {EXTRA_TOOLS.map(({ id, title, description, icon: ToolIcon }) => (
        <ToolRow key={id} title={title} description={description} onClick={() => onOpen(id)}>
          <ToolIcon />
        </ToolRow>
      ))}
    </div>
  );
}

function ToolHeader({ title, onBack }) {
  return (
    <PanelHeader className="tool-screen-header" delimiter="none">
      <div className="tool-screen-bar">
        <button type="button" className="tool-nav-back" onClick={onBack}>Назад</button>
        <h1 className="tool-bar-title">{title}</h1>
      </div>
    </PanelHeader>
  );
}

function ToolFrame({ id, title, sandbox }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <iframe
      className="sketch-tool-frame"
      data-loaded={loaded ? 'true' : 'false'}
      src={`${import.meta.env.BASE_URL}tools/${id}.html?v=${id === 'posol-nitrit' ? 'curing-time1' : id === 'posol-time' ? 'author-rule1' : id === 'curing-pair' ? 'pair-mobile2' : 'darkframe1'}`}
      onLoad={() => setLoaded(true)}
      title={title}
      sandbox={sandbox}
    />
  );
}

export default function App() {
  const [entryStory] = useState(() =>
    new URLSearchParams(window.location.search).get('section') === 'tools' ? 'tools' : 'home'
  );
  const [story, setStory] = useState(entryStory);
  const [homeSection, setHomeSection] = useState('Свежее');
  const [rubricId, setRubricId] = useState(null);
  const [articleId, setArticleId] = useState(null);
  const [calcInput, setCalcInput] = useState(null); // рецепт из статьи для калькулятора
  const [rubricType, setRubricType] = useState('Все');
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState('Все');
  const bm = useBookmarks();
  useMotion(story);
  const [cloud, setCloud] = useState(null);
  const admin = useMemo(isAdmin, []);
  const { data, posts, rubricById, fresh, TYPES } = useMemo(() => derive(cloud || bundled), [cloud]);

  // свежий список материалов из облака; если облако пустое или недоступно — встроенный
  useEffect(() => {
    let alive = true;
    loadCloudData().then((d) => { if (alive && d) setCloud(d); });
    return () => { alive = false; };
  }, []);
  const homePanels = rubricId ? ['home', 'rubric'] : ['home'];

  // Каждый переход записывается в историю браузера, поэтому системная
  // кнопка «Назад» (Android) возвращает на предыдущий экран, а не закрывает приложение.
  useEffect(() => {
    const start = { story: entryStory, rubricId: null, articleId: null };
    window.history.replaceState(start, '');
    const onPop = (e) => {
      const s = e.state?.story ? e.state : start;
      setStory(s.story);
      setRubricId(s.rubricId);
      setArticleId(s.articleId ?? null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [entryStory]);

  // свайп «назад» на iOS тоже идёт по истории, кроме главного экрана
  useEffect(() => {
    const atRoot = story === entryStory && !rubricId && !articleId;
    bridge.send('VKWebAppSetSwipeSettings', { history: !atRoot }).catch(() => {});
  }, [story, rubricId, articleId, entryStory]);

  const go = (next) => {
    const s = { story, rubricId, articleId, ...next };
    if (s.story === story && s.rubricId === rubricId && s.articleId === articleId) return;
    window.history.pushState(s, '');
    setStory(s.story);
    setRubricId(s.rubricId);
    setArticleId(s.articleId);
  };
  const openArticle = (id) => go({ articleId: id });
  const openCalc = (text) => { setCalcInput({ text, n: Date.now() }); go({ story: 'calc', articleId: null }); };
  const openRubric = (id) => {
    setRubricType('Все');
    go({ story: 'home', rubricId: id });
  };
  const goBack = () => window.history.back();
  const openTool = id => go({ story: id, rubricId: null, articleId: null });

  const counts = useMemo(() => {
    const c = {};
    posts.forEach((p) => { c[p.rubric] = (c[p.rubric] || 0) + 1; });
    return c;
  }, [posts]);

  const rubric = rubricById[rubricId];
  const rubricAll = posts.filter((p) => p.rubric === rubricId);
  const rubricPosts = rubricAll.filter((p) => rubricType === 'Все' || p.type === rubricType);
  const rubricTypes = ['Все', ...new Set(rubricAll.map((p) => p.type))];

  const q = query.trim().toLowerCase();
  const found = posts.filter((p) => {
    if (searchType !== 'Все' && p.type !== searchType) return false;
    if (!q) return true;
    const hay = [p.title, p.type, rubricById[p.rubric]?.title, ...(p.tags || [])].join(' ').toLowerCase();
    return hay.includes(q);
  });

  const saved = bm.ids.map((id) => posts.find((p) => p.id === id)).filter(Boolean);
  // широкие плитки: отмеченные "wide": true, а при нечётном остатке — последняя
  const narrowCount = data.rubrics.filter((r) => !r.wide).length;
  const lastWide = narrowCount % 2 === 1;

  const tabbar = (
    <Tabbar className="sketch-bottom-nav">
      <TabbarItem selected={story === 'home'} onClick={() => {
        setHomeSection('Свежее');
        go({ story: 'home', rubricId: null });
      }} label="Домой">
        <Icon28HomeOutline />
      </TabbarItem>
      <TabbarItem selected={story === 'search'} onClick={() => go({ story: 'search' })} label="Поиск">
        <Icon28SearchOutline />
      </TabbarItem>
      <TabbarItem
        selected={story === 'tools' || story === 'calc' || EXTRA_TOOLS.some(tool => tool.id === story)}
        onClick={() => openTool('tools')}
        label="Инструменты"
      >
        <Icon28WrenchOutline />
      </TabbarItem>
      {admin && (
        <TabbarItem selected={story === 'admin'} onClick={() => go({ story: 'admin' })} label="Админ">
          <Icon28SettingsOutline />
        </TabbarItem>
      )}
      <TabbarItem
        selected={story === 'saved'}
        onClick={() => go({ story: 'saved' })}
        label="Избранное"
      >
        <Icon28BookmarkOutline />
      </TabbarItem>
    </Tabbar>
  );

  const readPost = articleId ? posts.find((p) => p.id === articleId) : null;

  return (
    <>
    <Splash />
    <Epic activeStory={story} tabbar={tabbar}>
      {/* ===== Рубрики ===== */}
      <View id="home" activePanel={homePanels[homePanels.length - 1]} history={homePanels} onSwipeBack={goBack}>
        <Panel id="home">
          <PanelHeader className="hero-header" delimiter="none" />
          <header className="hero">
            <FreshHero cover={cover} coverTitle={`${CONFIG.title}, ${CONFIG.subtitle}`} posts={fresh}
              rubricById={rubricById} onOpen={openArticle} enabled={story === 'home' && !rubricId && !articleId} />
            <button className="hero-search" onClick={() => go({ story: 'search' })}>
              <Icon24SearchOutline aria-hidden="true" />
              Найти рецепт
            </button>
          </header>

          <div className="sketch-home">
            <div className="tool-switch home-tool-switch" role="group" aria-label="Раздел главной">
              {['Свежее', 'Рубрики', 'Инструменты'].map((section) => (
                <button key={section} type="button" aria-pressed={homeSection === section} onClick={() => setHomeSection(section)}>
                  {section}
                </button>
              ))}
            </div>
            <div className="donut" ref={watch}>
              <span className="donut-text">
                {CONFIG.donutText}
                {CONFIG.donutPrice && <span className="donut-price" data-t={CONFIG.donutPrice}>{CONFIG.donutPrice}</span>}
              </span>
              <a href={CONFIG.donutUrl} target="_blank" rel="noreferrer">Стать доном</a>
            </div>
            {homeSection === 'Свежее' && fresh.length > 0 && (
              <div>
                {fresh.map((p, i) => <PostRow key={p.id} i={i} post={p} bm={bm} rubricById={rubricById} onOpen={openArticle} showDate />)}
              </div>
            )}
            {homeSection === 'Рубрики' && (
              <div className="tiles">
                {data.rubrics.map((r, i) => (
                  <button
                    key={r.id}
                    className={'tile rv' + (r.wide || (lastWide && i === data.rubrics.length - 1) ? ' wide' : '')}
                    style={stag(i)}
                    ref={watch}
                    onClick={() => openRubric(r.id)}
                  >
                    {r.image && <span className="tile-photo" style={{ backgroundImage: `url(${r.image})` }} aria-hidden="true" />}
                    <span className="tile-title">{r.short ?? r.title}</span>
                    <span className="tile-count"><Count n={counts[r.id] || 0} id={r.id} /> {plural(counts[r.id] || 0)}</span>
                  </button>
                ))}
              </div>
            )}
            {homeSection === 'Инструменты' && <ToolList onOpen={openTool} />}
            <p className="list-end">Всего <Count n={posts.length} id="total" /> {plural(posts.length)}</p>
          </div>
        </Panel>

        <Panel id="rubric">
          <PanelHeader before={<PanelHeaderBack onClick={goBack} />} delimiter="none" />
          {rubric && (
            <div className="rubric-hero">
              {rubric.image && <span className="tile-photo" style={{ backgroundImage: `url(${rubric.image})` }} aria-hidden="true" />}
              <h2>{rubric.title}</h2>
              <p><Count n={rubricAll.length} /> {plural(rubricAll.length)}</p>
            </div>
          )}
          <Chips value={rubricType} onChange={setRubricType} types={rubricTypes} />
          {rubricPosts.length ? (
            <div key={rubricType}>
              {rubricPosts.map((p, i) => <PostRow key={p.id} i={i} post={p} bm={bm} rubricById={rubricById} onOpen={openArticle} showRubric={false} />)}
            </div>
          ) : (
            <Placeholder title="Такого здесь пока нет">Выберите «Все», чтобы увидеть остальное</Placeholder>
          )}
        </Panel>
      </View>

      {/* ===== Поиск ===== */}
      <View id="search" activePanel="search">
        <Panel id="search">
          <PanelHeader delimiter="none"><span className="page-title">Поиск</span></PanelHeader>
          <div className={'search-wrap' + (!query && !reduceMotion() ? ' ph-on' : '')}>
            <Search value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Сервелат, свинина, копчение…" />
            <PhRotate hidden={!!query} />
          </div>
          <Chips value={searchType} onChange={setSearchType} types={TYPES} />
          {found.length ? (
            <div key={q + '|' + searchType} className="fast">
              {found.map((p, i) => <PostRow key={p.id} i={i} post={p} bm={bm} rubricById={rubricById} onOpen={openArticle} />)}
            </div>
          ) : (
            <Placeholder icon={<Icon28SearchOutline width={56} height={56} />} title="Ничего не нашлось">
              Попробуйте название изделия или вид мяса
            </Placeholder>
          )}
        </Panel>
      </View>

      <View id="tools" activePanel="tools">
        <Panel id="tools">
          <PanelHeader delimiter="none"><span className="page-title">Инструменты</span></PanelHeader>
          <div className="tools-catalog">
            <ToolList onOpen={openTool} />
          </div>
        </Panel>
      </View>

      {/* ===== Калькулятор ===== */}
      <View id="calc" activePanel="calc">
        <Panel id="calc">
          <ToolHeader title="Калькулятор рецептов" onBack={goBack} />
          <Calculator incoming={calcInput} />
        </Panel>
      </View>

      {EXTRA_TOOLS.map(({ id, title, sandbox }) => (
        <View id={id} key={id} activePanel={id}>
          <Panel id={id}>
            <ToolHeader title={title} onBack={goBack} />
            <ToolFrame id={id} title={title} sandbox={sandbox} />
          </Panel>
        </View>
      ))}

      {/* ===== Админка (только владелец) ===== */}
      {admin && (
        <View id="admin" activePanel="admin">
          <Panel id="admin">
            <PanelHeader delimiter="none"><span className="page-title">Админ</span></PanelHeader>
            <Admin key={cloud ? 'cloud' : 'bundled'} data={data} onSave={setCloud} />
          </Panel>
        </View>
      )}

      {/* ===== Избранное ===== */}
      <View id="saved" activePanel="saved">
        <Panel id="saved">
          <PanelHeader delimiter="none"><span className="page-title">Избранное</span></PanelHeader>
          {saved.length ? (
            saved.map((p, i) => <PostRow key={p.id} i={i} post={p} bm={bm} rubricById={rubricById} onOpen={openArticle} />)
          ) : (
            <Placeholder icon={<Icon28BookmarkOutline width={56} height={56} />} title="Пока ничего не сохранено">
              Нажмите на закладку у рецепта, и он появится здесь
            </Placeholder>
          )}
        </Panel>
      </View>
    </Epic>
    {readPost && <Reader post={readPost} rubric={rubricById[readPost.rubric]} bm={bm} onBack={goBack} onCalc={openCalc} />}
    </>
  );
}
