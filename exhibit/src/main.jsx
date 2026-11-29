import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describePrint, printLabel, printURL, roomLink, rooms, roundLink, rounds } from './catalog.js';
import { bays } from './room-layout.js';
import './style.css';

const Hall = lazy(() => import('./Hall.jsx'));
const title = 'When Textures Share a Feeling';
const subtitle = 'An Exploratory Study of Visual Similarity and Emotion Words in Abstract Images';
const sessionKey = 'texture-exhibition-choices-v2';
const labels = ['A', 'B', 'C'];

function getSelections() {
  try {
    return JSON.parse(sessionStorage.getItem(sessionKey)) || {};
  } catch {
    return {};
  }
}

function saveSelections(selections) {
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(selections));
  } catch {
    // The exhibition also works when session storage is unavailable.
  }
}

function useRoute() {
  const [hash, setHash] = useState(location.hash.slice(1));
  useEffect(() => {
    const update = () => setHash(location.hash.slice(1));
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);
  return (hash || 'challenge').split('/');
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

function Header({ route }) {
  return <header className="masthead">
    <a href="#challenge" className="wordmark">{title}</a>
    <nav aria-label="Exhibition">
      <a href="#challenge" aria-current={route === 'challenge' ? 'location' : undefined}>Challenge</a>
      <a href="#rooms" aria-current={route === 'rooms' || route === 'room' ? 'location' : undefined}>Gallery</a>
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

  return <section className={`challenge shell${introduce ? ' has-intro' : ''}`} aria-labelledby="page-title">
    <div className="challenge-intro">
      <p className="eyebrow round-label">Round {index + 1} of {rounds.length}</p>
      <h1 id="page-title" tabIndex={-1}>Which print feels like <em>{round.room.name.toLowerCase()}?</em></h1>
      <p className="challenge-instruction">Choose the texture that best matches the feeling.</p>
    </div>
    <div className="challenge-grid">
      {round.prints.map((file, i) => {
        const correct = choice && round.answers.includes(file);
        const yours = choice === file;
        return <button key={file} type="button"
          className={`challenge-print${correct ? ' is-answer' : ''}${yours ? ' is-selected' : ''}`}
          style={{ '--print-order': i }}
          disabled={Boolean(choice)}
          aria-label={`Choose print ${labels[i]}`}
          aria-describedby={`art-${i}`}
          onClick={() => { chosenHere.current = true; select(round.family, file); }}>
          <span className="challenge-mount"><Image file={file} eager id={`art-${i}`}/></span>
          <span className="challenge-caption">
            <span>Print {labels[i]}</span>
            {correct && <span className="answer-mark">Study answer</span>}
            {yours && <span className="selection-mark">Your choice</span>}
          </span>
        </button>;
      })}
    </div>
    {choice && <div className="challenge-reveal">
      <div>
        <h2 ref={result} tabIndex={-1}>{answer} {round.answers.length === 1 ? 'is the study answer.' : 'tied in the study.'}</h2>
        <p>{answer} {round.answers.length === 1 ? 'was' : 'were'} most often associated with {round.room.name.toLowerCase()} in this round.</p>
      </div>
      <div className="reveal-actions">
        {index + 1 < rounds.length && <a className="button button-outline" href={roundLink(index + 1)}>Next round</a>}
        {index + 1 === rounds.length && <button className="button button-outline" onClick={() => select()}>Play again</button>}
        <a className="button button-light" href="#rooms">Enter the gallery <span aria-hidden="true" className="arrow-right"/></a>
      </div>
    </div>}
    <footer className="challenge-footer">{subtitle}</footer>
  </section>;
}

function FamilyName({ room }) {
  return <>{room.name} <span className="chinese" lang="zh-Hant">{room.chinese}</span></>;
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
      <div className="dialog-art"><Image file={room.cover} eager/></div>
      <div className="dialog-copy">
        <p className="eyebrow"><FamilyName room={room}/></p>
        <h2 id="dialog-title">View the {room.name.toLowerCase()} prints?</h2>
        <div className="dialog-actions">
          <button className="button button-outline" onClick={onClose} autoFocus>Keep looking</button>
          <a className="button button-light" href={roomLink(room)}>Enter {room.name}</a>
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
        <span aria-hidden="true">+</span>{room.name}
      </button>)}
    </div>}
    <div className="hall-sign">
      <h1 id="page-title" tabIndex={-1}>The galleries</h1>
      <p>{is3D ? 'Drag to look around. Select a print to enter.' : 'Explore the emotion families from the floor plan.'}</p>
    </div>
    <div className="hall-controls">
      <button className="control-square" aria-label="Previous family" onClick={() => move(-1)}><span className="arrow-left" aria-hidden="true"/></button>
      <button className="control-family" ref={showRoom} aria-label={current ? `View ${current.name} prints` : undefined}
        onClick={() => current ? choose(current) : move(1)}>
        {current ? <FamilyName room={current}/> : 'Look around'}
      </button>
      <button className="control-square" aria-label="Next family" onClick={() => move(1)}><span className="arrow-right" aria-hidden="true"/></button>
      <button className="control-plan" ref={planButton} aria-expanded={plan} aria-controls="floor-plan" onClick={() => setPlan(!plan)}>Floor plan</button>
      {index >= 0 && is3D && <button className="control-reset" onClick={() => lookAt(-1)}>Entrance</button>}
    </div>
    {plan && <aside className="floor-plan" id="floor-plan" aria-labelledby="floor-plan-title" onKeyDown={(event) => {
      if (event.key !== 'Escape') return;
      setPlan(false);
      planButton.current.focus();
    }}>
      <div className="plan-heading">
        <h2 id="floor-plan-title">Floor plan</h2>
        <button className="plan-close" onClick={() => { setPlan(false); planButton.current.focus(); }} aria-label="Close floor plan">×</button>
      </div>
      <div className="plan-map">
        {bays.map(({ room }, i) => <button key={room.id} data-bay={i} className={current === room ? 'current' : ''}
          onClick={() => { setPlan(false); choose(room); }}>
          <FamilyName room={room}/>
        </button>)}
        <span className="plan-entrance">Entrance</span>
      </div>
    </aside>}
    {enabled === false && !plan && <div className="fallback-rooms" aria-label="Emotion families">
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
    <a href="#rooms" className="back"><span className="arrow-left" aria-hidden="true"/> Back to the gallery</a>
    <div className="collection-heading">
      <h1 id="page-title" tabIndex={-1}><FamilyName room={room}/></h1>
      <p>{room.wallText}</p>
    </div>
    {file && <div className="selected-print">
      <div className="collection-mount"><Image file={file} eager/></div>
      <div className="print-plaque">
        <a href={roomLink(room)} className="back"><span className="arrow-left" aria-hidden="true"/> All {room.name.toLowerCase()} prints</a>
        <h2>{printLabel(file)}</h2>
        {others.length > 0 && <>
          <p>Also on view in</p>
          <ul>{others.map((other) => <li key={other.id}><a href={roomLink(other, file)}><FamilyName room={other}/></a></li>)}</ul>
        </>}
      </div>
    </div>}
    <div className="print-grid">
      {prints.slice(0, limit).map((print, i) => <figure key={print}>
        <a ref={i === focusIndex ? nextRef : null} href={roomLink(room, print)} aria-label={`View print ${printLabel(print)}`}>
          <span className="collection-mount"><Image file={print} eager={i < 2 && !file}/></span>
          <figcaption>{printLabel(print)}</figcaption>
        </a>
      </figure>)}
    </div>
    {prints.length > limit && <button className="button collection-more" onClick={() => {
      setFocusIndex(limit);
      setLimit(limit + pageSize);
    }}>Show more prints</button>}
  </section>;
}

function App() {
  const [route, part, file, extra] = useRoute();
  const [selections, setSelections] = useState(getSelections);
  const main = useRef(null);
  const first = useRef(true);
  const index = part && /^\d+$/.test(part) ? Number(part) - 1 : 0;
  const room = rooms.find(({ slug }) => slug === part);
  const challenge = ['challenge', 'entrance'].includes(route) && rounds[index];

  useEffect(() => {
    document.title = route === 'room' && room ? `${room.name} | ${title}` : `${title}: ${subtitle}`;
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    main.current?.querySelector('h1')?.focus({ preventScroll: true });
  }, [route, part, file, room]);

  const select = (family, print) => {
    const next = family ? { ...selections, [family]: print } : {};
    setSelections(next);
    saveSelections(next);
    if (!family) location.hash = '#challenge';
  };

  let content;
  if (challenge) content = <Challenge key={index} {...{ index, selections, select }}/>;
  else if (route === 'rooms') content = <Gallery/>;
  else if (route === 'room' && room && !extra && (!file || room.prints.includes(file))) {
    content = <Collection key={room.slug + file} {...{ room, file }}/>;
  } else content = <section className="not-found shell">
    <h1 tabIndex={-1}>This gallery has moved</h1><a href="#rooms">Enter the gallery</a>
  </section>;

  return <div className={`exhibit-app ${route === 'rooms' ? 'at-hall' : ''} ${route === 'room' ? 'at-collection' : ''} ${challenge ? 'at-challenge' : ''}`}>
    <a className="skip" href="#main" onClick={(event) => { event.preventDefault(); main.current.focus(); }}>Skip to the exhibition</a>
    <Header route={route}/>
    <main id="main" tabIndex={-1} ref={main}>{content}</main>
  </div>;
}

createRoot(document.getElementById('exhibit')).render(<App/>);
