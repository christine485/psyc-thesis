import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describePrint, printLabel, printURL, roomLink, rooms, roundLink, rounds } from './catalog.js';
import { bays } from './room-layout.js';
import './style.css';

const Hall = lazy(() => import('./Hall.jsx'));
const studyTitle = 'When Textures Share a Feeling: An Exploratory Study of Visual Similarity and Emotion Words in Abstract Images';
const labels = ['A', 'B', 'C'];

function useRoute() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const update = () => setHash(location.hash.slice(1));
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  const replaceRoute = useCallback((target) => {
    history.replaceState(history.state, '', target);
    setHash(target.slice(1));
  }, []);
  return [(hash || 'challenge').split('/'), replaceRoute];
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', change);
      return () => media.removeEventListener('change', change);
    }
    media.addListener(change);
    return () => media.removeListener(change);
  }, []);
  return reduced;
}

function Image({ file, eager = false, id }) {
  return <img id={id} src={printURL(file)} alt={describePrint(file)} width="1024" height="1024"
    loading={eager ? 'eager' : 'lazy'} decoding="async"/>;
}

function Bilingual({ en, zh }) {
  return <span className="bilingual">{en}{' '}<span className="translation" lang="zh-Hant">{zh}</span></span>;
}

function Header({ route, galleryOpen }) {
  return <header className="masthead">
    <nav aria-label="Exhibition navigation / 展覽導覽">
      <a href="#challenge" aria-current={route === 'challenge' ? 'location' : undefined}><Bilingual en="Challenge" zh="挑戰"/></a>
      {galleryOpen
        ? <a href="#rooms" aria-current={route === 'rooms' || route === 'room' ? 'location' : undefined}><Bilingual en="Gallery" zh="展廳"/></a>
        : <span className="locked-gallery" role="link" aria-disabled="true" title="Complete the challenge first / 請先完成挑戰"><Bilingual en="Gallery" zh="展廳"/></span>}
    </nav>
  </header>;
}

function Challenge({ index, selections, select }) {
  const round = rounds[index];
  const choice = round.prints.includes(selections[round.family]) ? selections[round.family] : null;
  const result = useRef(null);
  const chosenHere = useRef(false);
  const introduce = useRef(!choice).current;

  useEffect(() => {
    if (choice && chosenHere.current) result.current?.focus({ preventScroll: true });
  }, [choice]);

  const answer = round.answers.map((file) => `Print ${labels[round.prints.indexOf(file)]}`).join(' and ');
  const answerZh = round.answers.map((file) => `圖像 ${labels[round.prints.indexOf(file)]}`).join('及');
  const tied = round.answers.length > 1;

  return <section className={`challenge shell${introduce ? ' has-intro' : ''}`} aria-labelledby="page-title">
    <div className="challenge-intro">
      <p className="eyebrow round-label"><Bilingual en={`Round ${index + 1} of ${rounds.length}`} zh={`第 ${index + 1} 回合，共 ${rounds.length} 回合`}/></p>
      <h1 id="page-title" tabIndex={-1}><Bilingual
        en={<>Which print feels like <em>{round.room.name.toLowerCase()}?</em></>}
        zh={<>哪幅圖像最能讓你聯想到<em>{round.room.chinese}</em>？</>}/></h1>
      <p className="challenge-instruction"><Bilingual en="Choose the texture that best matches the feeling." zh="選擇最貼近這種感受的圖像。"/></p>
    </div>
    <div className="challenge-grid">
      {round.prints.map((file, i) => {
        const correct = choice && round.answers.includes(file);
        const yours = choice === file;
        return <button key={file} type="button"
          className={`challenge-print${correct ? ' is-answer' : ''}${yours ? ' is-selected' : ''}`}
          style={{ '--print-order': i }}
          disabled={Boolean(choice)}
          aria-label={`Choose print ${labels[i]} / 選擇圖像 ${labels[i]}`}
          aria-describedby={`art-${i}`}
          onClick={() => { chosenHere.current = true; select(round.family, file); }}>
          <span className="challenge-mount"><Image file={file} eager id={`art-${i}`}/></span>
          <span className="challenge-caption">
            <Bilingual en={`Print ${labels[i]}`} zh={`圖像 ${labels[i]}`}/>
            {correct && <span className="answer-mark"><Bilingual en="Study answer" zh="研究答案"/></span>}
            {yours && <span className="selection-mark"><Bilingual en="Your choice" zh="你的選擇"/></span>}
          </span>
        </button>;
      })}
    </div>
    {choice && <div className="challenge-reveal">
      <div>
        <h2 ref={result} tabIndex={-1}><Bilingual en={`${answer} ${tied ? 'tied in the study.' : 'is the study answer.'}`}
          zh={tied ? `${answerZh}並列為研究答案。` : `研究答案是${answerZh}。`}/></h2>
        <p><Bilingual en={`${answer} ${tied ? 'were' : 'was'} most often associated with ${round.room.name.toLowerCase()} in this round.`}
          zh={`${answerZh}是本回合最常讓參與者聯想到${round.room.chinese}的圖像。`}/></p>
      </div>
      <div className="reveal-actions">
        {index + 1 < rounds.length && <a className="button button-outline" href={roundLink(index + 1)}><Bilingual en="Next round" zh="下個回合"/></a>}
        {index + 1 === rounds.length && <button className="button button-outline" onClick={() => select()}><Bilingual en="Play again" zh="再玩一次"/></button>}
        {index + 1 === rounds.length && <a className="button button-light" href="#rooms"><Bilingual en="Enter the gallery" zh="進入展廳"/> <span aria-hidden="true" className="arrow-right"/></a>}
      </div>
    </div>}
  </section>;
}

function FamilyName({ room }) {
  return <Bilingual en={room.name} zh={room.chinese}/>;
}

function MentionNote({ room }) {
  return room.mentionOnly && <small className="mention-note"><Bilingual en="At least one mention" zh="至少一人提及"/></small>;
}

function EmptyRoom() {
  return <Bilingual en="No prints in this family" zh="此展區暫無展品"/>;
}

function useWebGL() {
  const [enabled, setEnabled] = useState(null);
  useEffect(() => {
    try {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2', { powerPreference: 'low-power' });
      setEnabled(Boolean(context));
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      setEnabled(false);
    }
  }, []);
  const turnOff = useCallback(() => setEnabled(false), []);
  return [enabled, turnOff];
}

class HallBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function RoomDialog({ room, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (!room) return;
    const element = dialog.current;
    if (typeof element.showModal === 'function') element.showModal();
    else element.setAttribute('open', '');
    return () => {
      if (element.open && typeof element.close === 'function') element.close();
    };
  }, [room]);

  if (!room) return null;

  return <dialog className="room-dialog" ref={dialog} aria-labelledby="dialog-title"
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="dialog-content">
      <figure className={`dialog-art${room.mentionOnly ? ' annotated' : ''}`}>{room.cover && <>
        <Image file={room.cover} eager/>
        {room.mentionOnly && <figcaption><MentionNote room={room}/></figcaption>}
      </>}</figure>
      <div className="dialog-copy">
        <p className="eyebrow"><FamilyName room={room}/></p>
        <h2 id="dialog-title">{room.cover
          ? <Bilingual en={`View the ${room.name.toLowerCase()} prints?`} zh={`想看看「${room.chinese}」的圖像嗎？`}/>
          : <EmptyRoom/>}</h2>
        <div className="dialog-actions">
          <button className="button button-outline" onClick={onClose} autoFocus><Bilingual en="Keep looking" zh="繼續參觀"/></button>
          <a className="button button-light" href={roomLink(room)}><Bilingual en={`Enter ${room.name}`} zh={`進入「${room.chinese}」展區`}/></a>
        </div>
      </div>
    </div>
  </dialog>;
}

function Gallery() {
  const [index, setIndex] = useState(-1);
  const [plan, setPlan] = useState(false);
  const [prompt, setPrompt] = useState(null);
  const [enabled, turnOff] = useWebGL();
  const [ready, setReady] = useState(false);
  const reduced = useReducedMotion();
  const markers = useRef([]);
  const canvas = useRef(null);
  const invalidate = useRef(null);
  const planButton = useRef(null);
  const showRoom = useRef(null);
  const drag = useRef({ pointer: null, x: 0, y: 0, startX: 0, startY: 0, yaw: 0, pitch: 0, moved: false });
  const current = bays[index]?.room;
  const is3D = ready && enabled;

  const lookAt = (next) => {
    drag.current.yaw = 0;
    drag.current.pitch = 0;
    setIndex(next);
    invalidate.current?.();
  };

  const move = (step) => {
    const next = index < 0 ? (step < 0 ? bays.length - 1 : 0) : (index + step + bays.length) % bays.length;
    lookAt(next);
  };

  const choose = (room) => {
    lookAt(bays.findIndex((bay) => bay.room.id === room.id));
    setPrompt(room);
  };

  const closePrompt = () => {
    setPrompt(null);
    requestAnimationFrame(() => showRoom.current?.focus({ preventScroll: true }));
  };

  const onCreated = useCallback((element, requestFrame) => {
    canvas.current = element;
    invalidate.current = requestFrame;
    setReady(true);
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const lost = (event) => {
      event.preventDefault();
      turnOff();
    };
    element.addEventListener('webglcontextlost', lost);
    return () => element.removeEventListener('webglcontextlost', lost);
  }, [ready, turnOff]);

  const pointerDown = (event) => {
    if (event.target !== canvas.current || event.button !== 0) return;
    Object.assign(drag.current, {
      pointer: event.pointerId, x: event.clientX, y: event.clientY,
      startX: event.clientX, startY: event.clientY, moved: false,
    });
  };

  const pointerMove = (event) => {
    const state = drag.current;
    if (state.pointer !== event.pointerId) return;
    if (!state.moved && Math.hypot(event.clientX - state.startX, event.clientY - state.startY) <= 6) return;
    state.moved = true;
    state.yaw = Math.max(-1.35, Math.min(1.35, state.yaw - (event.clientX - state.x) * .0045));
    state.pitch = Math.max(-.6, Math.min(.6, state.pitch + (event.clientY - state.y) * .0045));
    state.x = event.clientX;
    state.y = event.clientY;
    invalidate.current?.();
  };

  const pointerEnd = (event) => {
    if (drag.current.pointer === event.pointerId) drag.current.pointer = null;
  };

  return <section className={`hall-stage${is3D ? ' is-live' : ''}`} aria-labelledby="page-title"
    onKeyDown={(event) => {
      if (prompt || plan || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }}>
    <div className="hall-placeholder" aria-hidden="true"/>
    {enabled && <div className="hall-canvas" aria-hidden="true"
      onPointerDownCapture={pointerDown} onPointerMoveCapture={pointerMove}
      onPointerUpCapture={pointerEnd} onPointerLeave={pointerEnd} onPointerCancel={pointerEnd}>
      <HallBoundary onUnavailable={turnOff}>
        <Suspense fallback={null}>
          <Hall {...{ choose, drag, focusIndex: index, reduced, markers, onCreated }}/>
        </Suspense>
      </HallBoundary>
    </div>}
    {is3D && <div className="hotspots" aria-hidden="true">
      {bays.map(({ room }, i) => <button key={room.id} tabIndex={-1} className="hotspot"
        ref={(element) => { markers.current[i] = element; }} hidden onClick={() => choose(room)}>
        <span className="hotspot-icon" aria-hidden="true">+</span><FamilyName room={room}/>
      </button>)}
    </div>}
    <div className="hall-sign">
      <h1 id="page-title" tabIndex={-1}><Bilingual en="The galleries" zh="情緒展廳"/></h1>
      <p>{is3D
        ? <Bilingual en="Drag to look around. Select a print to enter." zh="拖曳轉動視角，選擇圖像進入展區。"/>
        : <Bilingual en="Choose an emotion family on the floor plan." zh="在平面圖上選擇情緒家族。"/>}</p>
    </div>
    <div className="hall-controls">
      <button className="control-square" aria-label="Previous family / 上一個情緒家族" onClick={() => move(-1)}><span className="arrow-left" aria-hidden="true"/></button>
      <button className="control-family" ref={showRoom} aria-label={current ? `View ${current.name} prints / 查看「${current.chinese}」圖像` : undefined}
        onClick={() => current ? choose(current) : move(1)}>
        {current ? <FamilyName room={current}/> : <Bilingual en="Look around" zh="四處看看"/>}
      </button>
      <button className="control-square" aria-label="Next family / 下一個情緒家族" onClick={() => move(1)}><span className="arrow-right" aria-hidden="true"/></button>
      <button className="control-plan" ref={planButton} aria-expanded={plan} aria-controls="floor-plan" onClick={() => setPlan(!plan)}><Bilingual en="Floor plan" zh="平面圖"/></button>
      {index >= 0 && is3D && <button className="control-reset" onClick={() => lookAt(-1)}><Bilingual en="Entrance" zh="入口"/></button>}
    </div>
    {plan && <aside className="floor-plan" id="floor-plan" aria-labelledby="floor-plan-title" onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      setPlan(false);
      planButton.current.focus();
    }}>
      <div className="plan-heading">
        <h2 id="floor-plan-title"><Bilingual en="Floor plan" zh="平面圖"/></h2>
        <button className="plan-close" onClick={() => { setPlan(false); planButton.current.focus(); }} aria-label="Close floor plan / 關閉平面圖">×</button>
      </div>
      <div className="plan-map">
        {bays.map(({ room }, i) => <button key={room.id} data-bay={i} className={current === room ? 'current' : ''}
          onClick={() => { setPlan(false); choose(room); }}>
          <FamilyName room={room}/>
        </button>)}
        <span className="plan-entrance"><Bilingual en="Entrance" zh="入口"/></span>
      </div>
    </aside>}
    {enabled === false && !plan && <div className="fallback-rooms" aria-label="Emotion families / 情緒家族">
      {rooms.map((room) => <button key={room.id} onClick={() => choose(room)}><FamilyName room={room}/></button>)}
    </div>}
    <RoomDialog room={prompt} onClose={closePrompt}/>
  </section>;
}

const pageSize = 16;

function Collection({ room, file }) {
  const [limit, setLimit] = useState(pageSize);
  const nextRef = useRef(null);
  const [focusIndex, setFocusIndex] = useState(-1);
  const others = file ? rooms.filter((other) => other !== room && other.prints.includes(file)) : [];
  const prints = room.prints.filter((print) => print !== file);

  useEffect(() => {
    if (focusIndex !== -1) nextRef.current?.focus();
  }, [focusIndex]);

  return <section className="collection shell" aria-labelledby="page-title">
    <a href="#rooms" className="back"><span className="arrow-left" aria-hidden="true"/> <Bilingual en="Back to the gallery" zh="返回展廳"/></a>
    <div className="collection-heading">
      <h1 id="page-title" tabIndex={-1}><FamilyName room={room}/></h1>
      <p><Bilingual en={room.wallText} zh={room.wallTextZh}/></p>
    </div>
    {room.prints.length === 0 && <p><EmptyRoom/></p>}
    {file && <div className="selected-print">
      <figure>
        <div className="collection-mount"><Image file={file} eager/></div>
        {room.mentionOnly && <figcaption><MentionNote room={room}/></figcaption>}
      </figure>
      <div className="print-plaque">
        <a href={roomLink(room)} className="back"><span className="arrow-left" aria-hidden="true"/>
          <Bilingual en={`All ${room.name.toLowerCase()} prints`} zh={`查看所有「${room.chinese}」圖像`}/></a>
        <h2>{printLabel(file)}</h2>
        {others.length > 0 && <>
          <p><Bilingual en="Also on view in" zh="亦在以下展區展出"/></p>
          <ul>{others.map((other) => <li key={other.id}><a href={roomLink(other, file)}><FamilyName room={other}/></a></li>)}</ul>
        </>}
      </div>
    </div>}
    <div className="print-grid">
      {prints.slice(0, limit).map((print, i) => <figure key={print}>
        <a ref={i === focusIndex ? nextRef : null} href={roomLink(room, print)} aria-label={`View print ${printLabel(print)} / 查看圖像 ${printLabel(print)}`}>
          <span className="collection-mount"><Image file={print} eager={i < 2 && !file}/></span>
          <figcaption>{printLabel(print)}<MentionNote room={room}/></figcaption>
        </a>
      </figure>)}
    </div>
    {prints.length > limit && <button className="button collection-more" onClick={() => {
      setFocusIndex(limit);
      setLimit(limit + pageSize);
    }}><Bilingual en="Show more prints" zh="顯示更多圖像"/></button>}
  </section>;
}

function App() {
  const [requested, replaceRoute] = useRoute();
  const [selections, setSelections] = useState({});
  const main = useRef(null);
  const first = useRef(true);
  const pending = rounds.findIndex(({ family, prints }) => !prints.includes(selections[family]));
  const galleryOpen = pending === -1;
  const [requestedRoute, requestedPart] = requested;
  const requestedIndex = /^\d+$/.test(requestedPart) ? Number(requestedPart) - 1 : 0;
  const requestedChallenge = ['challenge', 'entrance'].includes(requestedRoute) && rounds[requestedIndex];
  const redirect = !galleryOpen && (!requestedChallenge || requestedIndex > pending) ? roundLink(pending) : null;
  const [route, part, file, extra] = redirect ? ['challenge', String(pending + 1)] : requested;
  const index = redirect ? pending : requestedIndex;
  const room = rooms.find(({ slug }) => slug === part);
  const challenge = ['challenge', 'entrance'].includes(route) && rounds[index];

  useEffect(() => {
    if (redirect) replaceRoute(redirect);
  }, [redirect, replaceRoute]);

  useEffect(() => {
    document.title = route === 'room' && room ? `${room.name} · ${room.chinese}` : 'Texture exhibition · 紋理展覽';
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [route, part, file, room]);

  const select = (family, print) => {
    const next = family ? { ...selections, [family]: print } : {};
    setSelections(next);
    if (!family) location.hash = '#challenge';
  };

  let content;
  if (challenge) content = <Challenge key={index} {...{ index, selections, select }}/>;
  else if (route === 'rooms') content = <Gallery/>;
  else if (route === 'room' && room && !extra && (!file || room.prints.includes(file))) {
    content = <Collection key={room.slug + file} {...{ room, file }}/>;
  } else content = <section className="not-found shell">
    <h1 tabIndex={-1}><Bilingual en="This gallery has moved" zh="此展區已搬遷"/></h1>
    <a href="#rooms"><Bilingual en="Enter the gallery" zh="進入展廳"/></a>
  </section>;

  return <div className={`exhibit-app ${route === 'rooms' ? 'at-hall' : ''} ${route === 'room' ? 'at-collection' : ''} ${challenge ? 'at-challenge' : ''}`}>
    <a className="skip" href="#main" onClick={(event) => { event.preventDefault(); main.current.focus(); }}>
      <Bilingual en="Skip to the exhibition" zh="跳至展覽內容"/></a>
    <Header route={challenge ? 'challenge' : route} galleryOpen={galleryOpen}/>
    <main id="main" tabIndex={-1} ref={main}>{content}</main>
    <footer className="study-footer" lang="en">{studyTitle}</footer>
  </div>;
}

createRoot(document.getElementById('exhibit')).render(<App/>);
