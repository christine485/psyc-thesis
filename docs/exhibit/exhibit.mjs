import { buildCatalog, describePrint, printLabel } from './catalog.mjs';

const main = document.querySelector('main');
const entrance = main.innerHTML;
const siteTitle = document.title;
const shortTitle = 'When Textures Share a Feeling';
const pageSize = 12;
const selectionKey = 'when-textures-share-a-feeling:v1';
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

let selections = {};
try {
  selections = JSON.parse(sessionStorage.getItem(selectionKey)) || {};
} catch {
  // The challenge still works when browser storage is unavailable.
}

const copy = {
  HAP: 'This room gathers textures that brought happiness to mind.',
  ANG: 'Look across the room for textures that participants associated with anger.',
  SAD: 'Take a moment with the prints that brought sadness to mind.',
  FEA: 'The prints in this room prompted words the study grouped under fear.',
  DIS: 'Explore the textures that drew responses in the disgust family.',
  ANX: 'These prints brought anxiety to mind for some participants. Look for the same prints in other rooms.',
  SUR: 'These are the textures participants described with words in the surprise family.',
  CON: 'Here are the prints participants associated with a sense of contentment.',
  AMU: 'The prints here brought to mind words the study grouped under enjoyment.',
  SER: 'These prints prompted words in the serenity family. Some visitors to the study read them differently.',
};

const idText = (print) => printLabel(print.file);
const familyText = (family) => `${family.name} <span class="chinese" lang="zh-Hant">${family.chinese}</span>`;
const roomLink = (family, print) => `#room/${family.slug}${print ? '/' + print.file : ''}`;
const roundLink = (index) => index === 0 ? '#challenge' : `#challenge/${index + 1}`;
const countText = (print, id) => `${print.mentions[id]} of ${print.eligible}`;
const rate = (print, id) => percent.format(print.mentions[id] / print.eligible);
const picture = (print, eager = false, prefix = '') => `<img src="../stimuli/${print.file}" width="1024" height="1024"
  alt="${prefix}${describePrint(print)}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;

async function loadCatalog() {
  const response = await fetch('./image-profiles.json');
  if (!response.ok) throw new Error('Study responses could not be loaded.');
  return buildCatalog(await response.json());
}

let catalog;
let catalogLoad;

function galleryCard(room, print, eager = false) {
  return `<article class="gallery-card">
    <a class="print-link" href="${roomLink(room, print)}" aria-label="View print ${idText(print)}"
      aria-describedby="${print.file}-label">
      <span class="print-mount">${picture(print, eager)}</span>
      <span class="wall-label"><span class="print-id">${idText(print)}</span>
        <span id="${print.file}-label">${countText(print, room.id)} mentioned ${room.name.toLowerCase()}</span></span>
    </a>
  </article>`;
}

function roomIndex(heading = 'h2') {
  return `<section class="rooms-index shell section-space" aria-labelledby="rooms-title">
    <div class="section-heading">
      <${heading} id="rooms-title" tabindex="-1">The galleries</${heading}>
      <p>Explore ten emotion families. Some prints appear in several rooms.</p>
    </div>
    <ul class="room-directory">
      ${catalog.rooms.map((room) => `<li>
        <a href="${roomLink(room)}">
          <span class="directory-name">${familyText(room)}</span>
          <span class="directory-size">${room.prints.length} prints</span>
        </a>
      </li>`).join('')}
    </ul>
    ${catalog.unassigned.length ? `<div class="unassigned">
      <p>Prints with no mentions in the ten emotion families</p>
      <ul>${catalog.unassigned.map((print) => `<li><a href="#print/${print.file}">${idText(print)}</a></li>`).join('')}</ul>
    </div>` : ''}
  </section>`;
}

function gallery(room, selected) {
  const prints = room.prints.filter((print) => print !== selected);
  return `<section class="shell section-space gallery-page" aria-labelledby="room-title">
    <a class="back-link" href="#rooms">All galleries</a>
    <div class="section-heading">
      <h1 id="room-title" tabindex="-1">${familyText(room)}</h1>
      <p>${copy[room.id]}</p>
    </div>
    ${selected ? printDetail(room, selected) + '<h2 class="other-heading">Also in this room</h2>' : ''}
    <p class="gallery-note">${room.prints.length} prints · Ordered by the share of eligible responses mentioning ${room.name.toLowerCase()}.</p>
    <div class="gallery-grid">
      ${prints.slice(0, pageSize).map((print, index) => galleryCard(room, print, index < 2 && !selected)).join('')}
    </div>
    ${prints.length > pageSize ? '<button class="button more-prints" type="button">Show more prints</button>' : ''}
  </section>`;
}

function printDetail(room, print) {
  const otherRooms = catalog.rooms.filter((entry) => entry.id !== room?.id && print.mentions[entry.id] > 0);
  return `<article class="print-detail" aria-labelledby="print-title">
    <figure class="detail-figure">
      <div class="print-mount">${picture(print, true)}</div>
      <figcaption class="detail-caption">Grayscale digital study image</figcaption>
    </figure>
    <div class="object-label">
      <a class="back-link" href="${room ? roomLink(room) : '#rooms'}">Back to ${room ? room.name : 'all galleries'}</a>
      <h2 id="print-title" class="print-id" tabindex="-1">${idText(print)}</h2>
      <p>${print.eligible} eligible study participants gave a Chinese response to this print. A response could mention more than one family.</p>
      <dl class="profile">
        ${familiesByRate(print).map((family) => `<div>
          <dt>${familyText(family)}</dt>
          <dd>${countText(print, family.id)}</dd>
        </div>`).join('')}
      </dl>
      ${otherRooms.length ? `<h3>Also on view in</h3>
        <ul class="other-rooms">${otherRooms.map((other) => `<li>
          <a href="${roomLink(other, print)}">${familyText(other)}</a>
        </li>`).join('')}</ul>` : ''}
    </div>
  </article>`;
}

function familiesByRate(print) {
  return [...catalog.rooms].sort((a, b) => print.mentions[b.id] - print.mentions[a.id]);
}

function challengeRound(index) {
  const { family, options, leaders } = catalog.challenge[index];
  const selected = options.find((print) => print.file === selections[family.id]);
  const label = ['A', 'B', 'C'];
  const result = leaders.map((print) => `Print ${label[options.indexOf(print)]}`).join(' and ');
  return `<section class="shell section-space challenge-page" aria-labelledby="challenge-title">
    <div class="section-heading challenge-heading">
      <p class="round-number">Round ${index + 1} of ${catalog.challenge.length}</p>
      <h1 id="challenge-title" tabindex="-1">Which print feels most like ${family.name.toLowerCase()}?</h1>
      <p>${selected ? 'Here is how people in the study responded.' : 'Choose the texture that comes closest to your first impression.'}</p>
    </div>
    ${selected ? `<div class="reveal">
      <h2 id="result-title" tabindex="-1">${result} ${leaders.length === 1 ? 'had the highest mention rate' : 'tied for the highest mention rate'}.</h2>
      <p>These counts describe the study responses to these three prints. Your own reading can differ.</p>
    </div>` : ''}
    <div class="challenge-grid">
      ${options.map((print, i) => {
        const caption = `Print ${label[i]}`;
        if (!selected) {
          return `<button type="button" class="choice" data-choice="${print.file}">
            <span class="print-mount">${picture(print, true)}</span>
            <span class="wall-label"><span class="print-id">Choose ${caption}</span></span>
          </button>`;
        }
        return `<figure class="round-print${selected === print ? ' visitor-choice' : ''}">
          <div class="print-mount">${picture(print, true, caption + ': ')}</div>
          <figcaption class="wall-label">
            <span class="print-id">${caption}${selected === print ? '<span class="picked">Your choice</span>' : ''}</span>
            <span>${countText(print, family.id)} mentioned ${family.name.toLowerCase()} (${rate(print, family.id)})</span>
            ${leaders.includes(print) ? '<span class="highest">Highest in this round</span>' : ''}
          </figcaption>
        </figure>`;
      }).join('')}
    </div>
    ${selected ? `<div class="reveal-links">
        ${resultLinks(selected, family, leaders[0])}
        ${index + 1 < catalog.challenge.length
          ? `<a class="button button-dark" href="${roundLink(index + 1)}">Next round</a>`
          : '<a class="button button-dark" href="#rooms">Visit the galleries</a><button class="button" type="button" data-restart>Restart challenge</button>'}
    </div>` : ''}
    ${index > 0 ? `<a class="back-link previous-round" href="${roundLink(index - 1)}">Previous round</a>` : ''}
  </section>`;
}

function resultLinks(selected, family, leader) {
  const related = familiesByRate(selected).filter(({ id }) => selected.mentions[id] > 0);
  if (!related.length) {
    return `<a class="text-link" href="${roomLink(family, leader)}">View the study’s top print in ${family.name}</a>`;
  }
  const relevant = related.find(({ id }) => id === family.id) || related[0];
  return `<a class="text-link" href="${roomLink(relevant, selected)}">See your print in ${relevant.name}</a>`;
}

function aboutStudy() {
  return `<article class="shell section-space study-page" aria-labelledby="study-title">
    <div class="section-heading">
      <h1 id="study-title" tabindex="-1">The study</h1>
      <p>When Textures Share a Feeling: An Exploratory Study of Visual Similarity and Emotion Words in Abstract Images</p>
    </div>
    <div class="study-copy">
      <h2>How the responses were collected</h2>
      <p>The study asked whether images that people associate with the same emotion family have more similar texture settings than expected by chance.</p>
      <p>In the main study, 78 participants each viewed 27 textures from a set of 270 grayscale images. They first supplied their own words for the feelings the textures evoked. The images varied in flow waviness, local directional variation and grain scale.</p>
      <h2>What the wall labels show</h2>
      <p>The exhibition uses the reviewed coding of spontaneous Chinese responses from the complete sample. A label such as “3 of 8” means that three of eight participants with eligible Chinese responses to that image mentioned that family. Each response counts once per family, so one person can contribute to several families for an image.</p>
      <p>A print appears in a room whenever someone mentioned that family for it. The gallery order and challenge reveals use the share of eligible responses for each image. The same print can appear in multiple rooms, and each image was seen by a small subset of the full sample.</p>
      <a class="text-link" href="#rooms">Return to the galleries</a>
    </div>
  </article>`;
}

function focusAt(selector, scrollSelector) {
  const target = main.querySelector(selector);
  if (!target) return;
  target.focus({ preventScroll: true });
  if (scrollSelector) main.querySelector(scrollSelector)?.scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
}

function saveSelections() {
  try {
    sessionStorage.setItem(selectionKey, JSON.stringify(selections));
  } catch {
    // Selections remain in memory for this visit.
  }
}

function notFound() {
  return `<section class="shell section-space">
    <h1 tabindex="-1">This gallery view could not be found</h1>
    <p><a href="#rooms">Return to all galleries</a></p>
  </section>`;
}

function render({ focus, reveal = false } = {}) {
  const [route, part, file, ...rest] = location.hash.slice(1).replace(/^\//, '').split('/');
  let section = '';
  let content;
  let title;
  main.onclick = null;

  if (route === 'entrance' || route === '') {
    content = entrance + roomIndex();
  } else if (route === 'rooms') {
    section = 'rooms';
    content = roomIndex('h1');
    title = 'Galleries';
  } else if (route === 'room' && !rest.length) {
    section = 'rooms';
    const room = catalog.rooms.find((entry) => entry.slug === part);
    const selected = file && room?.prints.find((print) => print.file === file);
    if (room && (!file || selected)) {
      content = gallery(room, selected);
      title = room.name;
      let visible = pageSize;
      const prints = room.prints.filter((print) => print !== selected);
      main.onclick = ({ target }) => {
        const button = target.closest('.more-prints');
        if (!button) return;

        const grid = main.querySelector('.gallery-grid');
        const append = prints.slice(visible, visible + pageSize);
        const firstNew = grid.children.length;
        grid.insertAdjacentHTML('beforeend', append.map((print) => galleryCard(room, print)).join(''));
        visible += append.length;
        if (visible >= prints.length) button.remove();
        grid.children[firstNew]?.querySelector('a').focus();
      };
    }
  } else if (route === 'print' && !file && !rest.length) {
    const print = catalog.unassigned.find((entry) => entry.file === part);
    if (print) {
      section = 'rooms';
      title = idText(print);
      content = `<section class="shell section-space" aria-labelledby="unassigned-title">
        <div class="section-heading"><h1 id="unassigned-title" tabindex="-1">A print without a family</h1>
          <p>None of the eligible responses to this print mentioned one of the ten emotion families.</p></div>
        ${printDetail(null, print)}
      </section>`;
    }
  } else if (route === 'challenge' && !file && !rest.length) {
    section = 'challenge';
    const index = part ? Number(part) - 1 : 0;
    if (Number.isInteger(index) && catalog.challenge[index]) {
      content = challengeRound(index);
      title = 'Challenge';
      main.onclick = ({ target }) => {
        const choice = target.closest('[data-choice]');
        if (choice) {
          selections[catalog.challenge[index].family.id] = choice.dataset.choice;
          saveSelections();
          render({ focus: true, reveal: true });
        } else if (target.closest('[data-restart]')) {
          selections = {};
          saveSelections();
          location.hash = roundLink(0);
        }
      };
    }
  } else if (route === 'study') {
    section = 'study';
    content = aboutStudy();
    title = 'The study';
  }

  main.innerHTML = content || notFound();
  // The entrance retains its eager-loading artwork in the original HTML.
  document.title = title ? `${title} | ${shortTitle}` : siteTitle;
  document.querySelectorAll('[data-section]').forEach((link) => {
    if (link.dataset.section === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  if (focus) {
    if (reveal) focusAt('#result-title');
    else if (file && main.querySelector('#print-title')) focusAt('#print-title', '.print-detail');
    else focusAt('h1, h2');
  }
}

async function openRoute(focus = false) {
  try {
    catalogLoad ||= loadCatalog();
    catalog = await catalogLoad;
    render({ focus });
  } catch (error) {
    console.error(error);
    catalogLoad = null;
    main.innerHTML = `${location.hash && location.hash !== '#entrance' ? '' : entrance}
      <section class="shell section-space" aria-labelledby="load-error">
        <h2 id="load-error" tabindex="-1">The galleries could not load</h2>
        <p>Reload the study responses to continue.</p>
        <button class="button" type="button" id="retry">Try again</button>
      </section>`;
    document.querySelector('#retry').onclick = () => openRoute(true);
    if (focus) focusAt('#load-error');
  }
}

document.querySelector('.skip-link').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
window.addEventListener('hashchange', () => openRoute(true));
openRoute();
