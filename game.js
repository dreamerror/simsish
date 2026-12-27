'use strict';

const $ = selector => document.querySelector(selector);
const game = $('.game');
const scene = $('#scene');
const modal = $('#modal');
const sheet = $('#sheet');
const storageKey = 'felt-shift-1';
const shortMotion = matchMedia('(prefers-reduced-motion: reduce)');
const silhouette = 'Подозрительно знакомый силуэт';
const note = 'С Новым годом! Надеюсь, в новом году заявок будет поменьше, а свободного времени и поводов улыбнуться — побольше. А вообще, если без игр: ты мне правда нравишься. Буду рад в следующем году почаще выбираться куда-нибудь просто так — не по делам и не за стимером.';

const places = {
  cafe: ['Работа', 'Завод скрэмблов', 'Сбежим на перекур или опять заявки?'],
  home: ['Дом', 'Моя комната', 'Плед сам меня обнял. Я ни при чём.'],
  street: ['Улица', 'У кафе', 'Хоть снег идёт без заявки.']
};
const labels = {
  energy: ['Энергия', 'lightning'], stress: ['Стресс', 'anger'],
  work: ['Работа', 'case'], mood: ['Настроение', 'shine']
};
const buttons = {
  smoke: ['Выйти на перекур', '− Стресс　+ Настроение', 'blue', 'cigarette'],
  order: ['Делать заявки', '+ Работа　+ Стресс', 'gold', 'phone'],
  chat: ['Поболтать с Силуэтом', '+ Настроение　− Стресс', 'lilac', 'coffee'],
  breathe: ['Просто подышать', '+ Энергия　− Стресс', 'green', 'wind'],
  sleep: ['Поспать под пледом', '+ Энергия　− Стресс', 'blue', 'blanket'],
  find: ['Забрать ломтик', '+1 в рюкзак', 'gold', 'bar'],
  eat: ['Съесть Молочный ломтик', '+ Настроение　+ Энергия', 'gold', 'bar'],
  audit: ['Закрыть ревизию', '+ Работа　+ Стресс', 'lilac', 'list']
};
const breakLines = [
  'Заявки тебя искали. Я не выдал.',
  'С тобой даже в мороз не тянет внутрь.',
  'А в следующий раз давай без повода?'
];
const thoughts = {
  smoke: ['В голове стало чуть потише.', 'Там за окном уже ёлки зажгли.'],
  order: ['Ещё одна заявка побеждена!', 'У заявок, кажется, есть дети.', 'Кажется, я начинаю их понимать.'],
  extra: ['Заявки, стройся! Я в ударе.'],
  chat: ['Кажется, кто-то тут покраснел.', 'И за что мне такой перерыв?'],
  breathe: ['Снег пахнет каникулами.', 'Вдох. Выдох. Можно жить.'],
  sleep: ['Этот час был прекрасен.', 'А можно ещё пять минуточек?'],
  eat: ['А вот и повод улыбнуться.'],
  find: ['Кто-то оставил мне сладкое…'],
  audit: ['Всё сошлось. Даже не верится!']
};
const wait = ms => new Promise(resolve => setTimeout(resolve, shortMotion.matches ? Math.min(ms, 65) : ms));
const formatTime = n => [Math.floor(n / 60), n % 60].map(x => String(x).padStart(2, '0')).join(':');
const lengthText = n => n === 60 ? '1 ч' : n + ' мин';
const icon = name => `<i class="icon ${name}" aria-hidden="true"></i>`;
const item = name => `<i class="item ${name}" aria-hidden="true"></i>`;

function loadDay() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Object.hasOwn(places, saved.place) && saved.time >= Day.startTime && saved.time <= Day.end &&
        Day.stats.every(k => Number.isFinite(saved[k]) && saved[k] >= 0 && saved[k] <= 100)) {
      return { ...Day.start(), ...saved };
    }
  } catch { /* Можно играть и с отключённым хранилищем. */ }
  return Day.start();
}
let s = loadDay();
let busy = false;
let toastTimer;
let renderedArt;

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(s)); } catch { /* Приватный режим. */ }
}

function fitText(el, width) {
  el.style.transform = '';
  el.style.transformOrigin = 'left center';
  const scale = width / el.scrollWidth;
  if (scale > 0 && scale < 1) el.style.transform = `scaleX(${scale})`;
}

function fit() {
  fitText($('.time > span'), $('.time').clientWidth * .94);
  for (const text of document.querySelectorAll('.action-text')) {
    for (const part of text.children) fitText(part, text.clientWidth * .912);
  }
  for (const part of [$('#speaker'), $('#phrase')]) {
    part.style.width = '';
    part.style.transform = '';
    if (part.classList.contains('short') || part.id === 'speaker') {
      const w = part.clientWidth;
      const natural = part.scrollWidth;
      if (w && natural > w) {
        part.style.width = natural + 'px';
        part.style.transformOrigin = 'left center';
        part.style.transform = `scaleX(${w / natural})`;
      }
    }
  }
}

function buildStats() {
  $('#stats').innerHTML = Day.stats.map((k, i) => `
    <div class="stat" id="${k}">
      ${icon(labels[k][1])}
      <span class="stat-label">${labels[k][0]} <span></span></span>
      <div class="track" role="progressbar" aria-label="${labels[k][0]}" aria-valuemin="0" aria-valuemax="100">
        <div class="fill" style="--fill:${(i + 1) * 25}%"></div>
      </div>
    </div>`).join('');
}

function updateStats(previous) {
  $('#clock').textContent = formatTime(s.time);
  game.classList.toggle('dark', s.stress >= 55 || s.mood < 45);
  game.classList.toggle('danger', s.stress >= 80 || s.mood < 20);
  for (const k of Day.stats) {
    const el = $('#' + k);
    el.querySelector('.stat-label span').textContent = s[k] + '%';
    el.querySelector('.track').setAttribute('aria-valuenow', s[k]);
    el.querySelector('.fill').style.width = s[k] + '%';
    if (!previous || previous[k] === s[k]) continue;
    const diff = s[k] - previous[k];
    const delta = document.createElement('span');
    delta.className = 'delta' + ((k === 'stress' ? diff > 0 : diff < 0) ? ' bad' : '');
    delta.textContent = (diff > 0 ? '+' : '−') + Math.abs(diff) + '%';
    el.append(delta);
    setTimeout(() => delta.remove(), 1500);
  }
}

// В полдень и ночью нужен только один рисунок. В сумерках совмещаем два.
function loadArt(name, light) {
  const files = [];
  if (light < 1) files.push(name + (Object.hasOwn(places, name) ? '.png' : '.webp'));
  if (light > 0) files.push(name + '-day.webp');
  return files.map(file => {
    const img = new Image();
    img.src = 'assets/' + file + '?v=3';
    return img;
  });
}

function paintArt(container, pictures, light, className) {
  pictures.forEach((img, i) => {
    const art = document.createElement('div');
    art.className = className;
    art.style.setProperty('--art', `url("${img.src}")`);
    if (i) art.style.opacity = light;
    container.append(art);
  });
}

function sceneArt(state, place = state.place) {
  const taken = (place === 'home' && state.found) || (place === 'cafe' && state.chats > 0);
  const together = place === 'street' && state.line === 'together';
  return {
    name: together ? 'together-poses' : place + (taken ? '-after' : ''),
    light: state.outcome ? 0 : Day.daylight(state.time)
  };
}

function changeArt(place) {
  const {name: art, light} = sceneArt(s, place);
  const together = art === 'together-poses';
  const key = art + ':' + light;
  if (key === renderedArt) return;
  renderedArt = key;
  game.dataset.place = place;
  const period = light === 0 ? 'темно' : light === 1 ? 'день' : s.time < 720 ? 'рассвет' : 'закат';
  scene.setAttribute('aria-label', (together ? 'У кафе вместе с Силуэтом' : places[place][1]) + ', ' + period);
  scene.style.setProperty('--glow', 4 * light * (1 - light));
  scene.style.setProperty('--horizon', s.time < 720 ? '#ffd994' : '#ff9878');
  const pictures = loadArt(art, light);
  const prev = $('#location').lastElementChild;
  const view = document.createElement('div');
  view.className = 'view ' + place;
  paintArt(view, pictures, light, together ? 'picture together' : 'picture');
  $('#location').append(view);
  if (prev) {
    view.classList.add('loading');
    Promise.allSettled(pictures.map(img => img.decode())).then(() => {
      view.classList.remove('loading');
      setTimeout(() => prev.remove(), shortMotion.matches ? 0 : 550);
    });
  }
  if (!s.outcome) preloadPoses(place);
  const snow = $('#weather');
  if (snow.dataset.place === place) return;
  snow.dataset.place = place;
  snow.replaceChildren();
  for (let i = 0; i < (place === 'street' ? 45 : 14); i++) {
    const flake = document.createElement('i');
    flake.className = 'flake';
    flake.style.cssText = `--left:${Math.random() * 100}%;--size:${.23 + Math.random() * .75}cqw;--duration:${3.4 + Math.random() * 5}s;--delay:-${Math.random() * 10}s`;
    snow.append(flake);
  }
}

function speak(who, phrase) {
  const box = $('#bubble');
  $('#speaker').textContent = who;
  $('#phrase').textContent = phrase;
  $('#phrase').classList.toggle('short', phrase.length < 41);
  box.classList.toggle('speech', who === silhouette);
  box.classList.remove('enter');
  void box.offsetWidth;
  box.classList.add('enter');
  fit();
}

function sayLine() {
  if (s.outcome) return speak('Мои мысли', s.outcome === 'success' ? 'Готово! А это ещё что за записка?' : 'Сегодня я выбираю плед.');
  if (s.line === 'together') {
    return speak(silhouette, breakLines[(s.sharedBreaks - 1) % breakLines.length]);
  }
  const lines = thoughts[s.line];
  if (lines) return speak('Мои мысли', lines[(s.batches + s.breaks + s.chats) % lines.length]);
  speak(s.place === 'cafe' ? silhouette : 'Мои мысли', places[s.place][2]);
}

function actionButton(key) {
  const [title, preview, color, sprite] = buttons[key];
  const done = key === 'audit' && s.audited;
  const time = lengthText(Day.actions[key].min);
  const details = Day.effects(s, key);
  const desc = Day.stats.filter(k => details[k]).map(k => labels[k][0] + ' ' + (details[k] > 0 ? '+' : '') + details[k] + '%').join(', ');
  return `<button type="button" class="action ${color}" data-action="${key}" ${done ? 'disabled' : ''} aria-label="${done ? 'Ревизия закрыта' : title + ', ' + time + ', ' + (desc || preview)}">
    <span class="action-icon">${sprite === 'phone' || sprite === 'coffee' ? item(sprite) : icon(sprite)}</span>
    <span class="action-text"><strong>${done ? 'Ревизия закрыта' : title}</strong><small>${done ? 'Всё сошлось' : preview}</small></span>
    <span class="duration">${done ? 'Готово' : '<i class="watch"></i>' + time}</span>
  </button>`;
}

function renderLocation(place) {
  changeArt(place);
  $('#placeName').textContent = places[place][0].toUpperCase();
  $('#placeDetail').textContent = places[place][1];
  $('#pickup').hidden = place !== 'home' || s.found;
  for (const b of document.querySelectorAll('[data-go]')) {
    if (b.dataset.go === place) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  const keys = {
    cafe: ['smoke', 'order', 'chat'],
    street: ['smoke', 'breathe'],
    home: ['sleep', !s.found ? 'find' : s.snacks ? 'eat' : null, 'audit']
  };
  $('#actions').innerHTML = keys[place].filter(Boolean).map(actionButton).join('');
}

function render(previous) {
  renderLocation(s.place);
  $('#quantity').textContent = s.snacks;
  $('#bag').classList.toggle('full', !!s.snacks);
  $('#bag').setAttribute('aria-label', 'Инвентарь. Молочных ломтиков в рюкзаке — ' + s.snacks);
  updateStats(previous);
  sayLine();
}

function flash(text, sprite = 'star', warm = false, duration = 3000) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.hidden = false;
  toast.classList.toggle('warm', warm);
  toast.innerHTML = item(sprite);
  toast.append(document.createTextNode(text));
  toastTimer = setTimeout(() => toast.hidden = true, duration);
}

function travel(place) {
  if (busy || modal.open || s.outcome) return;
  $('#toast').hidden = true;
  s.place = place;
  s.line = '';
  render();
  save();
}

// Кадры в каждом атласе нумеруются слева направо, сверху вниз.
const sequences = {
  order: ['cafe', [0, 1], 'checklist', 'Оформляю заявку…'],
  extra: ['cafe', [0, 1], 'star', 'Ещё одну!'],
  chat: ['cafe', [2], '', 'Разговор за чашкой кофе'],
  gift: ['cafe', [2, 3], 'star', 'А это тебе!'],
  sleep: ['home', [0], 'moon', 'Ещё пять минуточек…'],
  find: ['home', [3], 'star', 'Нашёлся!'],
  audit: ['home', [2], 'checklist', 'Сверяю остатки…'],
  eat: ['home', [1], 'star', 'М-м-м…'],
  together: ['together', [0, 1, 2, 3], '', 'Перекур с Силуэтом'],
  smoke: ['street', [0, 1], '', 'Маленький перерыв'],
  breathe: ['street', [2, 3], '', 'Глубокий вдох…']
};
function preloadPoses(place) {
  return loadArt(place + '-poses', Day.daylight(s.time));
}

function showFrame(pictures, n) {
  const ready = pictures.filter(img => img.naturalWidth);
  if (!ready.length) return;
  const frame = document.createElement('div');
  paintArt(frame, ready, Day.daylight(s.time), 'pose');
  frame.style.setProperty('--u', n % 2 ? '99.8%' : '.2%');
  frame.style.setProperty('--v', n >= 2 ? '99.8%' : '.2%');
  const layer = $('#poses');
  if (layer.classList.contains('visible')) {
    layer.append(frame);
  } else {
    layer.replaceChildren(frame);
    layer.classList.add('visible');
  }
}

function particles(effect) {
  const layer = $('#motion');
  layer.replaceChildren();
  const [, , symbol, caption] = sequences[effect];
  const count = effect === 'order' || effect === 'extra' ? 3 : 5;
  for (let n = 0; n < count; n++) {
    const particle = document.createElement('span');
    particle.style.setProperty('--n', n);
    particle.style.setProperty('--side', n % 2 ? '1' : '-1');
    particle.className = 'particle';
    if (effect === 'sleep') particle.textContent = 'Хр-р…';
    else if (symbol) particle.innerHTML = item(symbol);
    layer.append(particle);
  }
  const status = document.createElement('strong');
  status.className = 'doing';
  status.textContent = caption;
  layer.append(status);
}

async function animateAction(key, prev, next) {
  const type = key === 'chat' && prev.chats === 0 ? 'gift' : key;
  const [place, frames] = sequences[type];
  const outsideSnack = key === 'eat' && prev.place !== 'home';
  const pictures = outsideSnack ? [] : preloadPoses(place);
  const after = sceneArt(next);
  loadArt(after.name, after.light);
  if ((key === 'smoke' || key === 'together') && prev.place !== 'street') {
    renderLocation('street');
    fit();
    await wait(240);
  }
  game.dataset.act = type;
  if (!outsideSnack) {
    await Promise.race([Promise.allSettled(pictures.map(img => img.decode())), wait(480)]);
    showFrame(pictures, frames[0]);
  }
  particles(type);
  if (outsideSnack) {
    $('#motion').insertAdjacentHTML('beforeend', '<span class="bite">' + item('snack') + '</span>');
  }
  await wait(type === 'together' ? 510 : 740);
  for (const n of frames.slice(1)) {
    showFrame(pictures, n);
    if (type === 'together' && n !== frames.at(-1)) await wait(530);
  }
  if (type === 'breathe') $('.doing').textContent = '…и выдох';
  if (type === 'order' || type === 'extra') $('.doing').textContent = 'Заявка готова!';
  if (type === 'audit') $('.doing').textContent = 'Ревизия закрыта!';
  if (type === 'gift' || type === 'find') {
    $('#motion').insertAdjacentHTML('beforeend', '<span class="to-bag">' + item('snack') + '</span>');
  }
  await wait(type === 'together' ? 520 : 910);
  $('#poses').classList.remove('visible');
  $('#motion').replaceChildren();
  delete game.dataset.act;
}

function report(key, prev) {
  if (key === 'eat') flash('Тайная забота: кто-то явно неравнодушен', 'present', false, 4000);
  else if (key === 'extra') flash('Заявочный берсерк! Ещё +4% к работе целый час.', 'checklist', true, 3900);
  else if (s.snacks > prev.snacks && s.event !== 'space') flash('+1 Молочный ломтик в рюкзаке', 'snack');
  else if (s.stress >= 80) flash('Стресс за 80%. Пора отвлечься!', 'coffee', true);
  else if (s.energy < 15) flash('Сил мало. Работа добавит ещё 8% стресса.', 'moon', true);
}

function tooLate(key) {
  const remaining = Day.end - s.time;
  if (Day.actions[key].min <= remaining) return false;
  popup('До конца смены ' + lengthText(remaining),
    `<p>На это нужно ${lengthText(Day.actions[key].min)}. Можно выбрать другое действие или закончить день.</p>`,
    [choice('Вернуться', closeModal, 'green'), choice('Завершить смену', () => {
      s.time = Day.end;
      Day.finish(s);
      save();
      render();
      ending();
    })], 'moon', true);
  return true;
}

async function perform(key, reply = '') {
  if (busy || s.outcome || tooLate(key)) return;
  const prev = s;
  const next = Day.play(s, key);
  if (next === s) return;
  busy = true;
  $('.page').inert = true;
  closeModal();
  $('#toast').hidden = true;
  game.classList.add('busy');
  try {
    if (next.outcome) {
      const endingArt = new Image();
      endingArt.src = 'assets/endings.webp?v=3';
    }
    await animateAction(key, prev, next);
  } finally {
    s = next;
    save();
    render(prev);
    game.classList.remove('busy');
    if (reply && !s.outcome) speak(silhouette, reply);
    report(key, prev);
    if (s.outcome || s.event) {
      await wait(s.outcome ? 960 : 680);
      presentEvent();
    }
    busy = false;
    $('.page').inert = false;
  }
}

// Карточки не затрагивают игровое время до выбора действия.
let dismissible = false;
function choice(title, run, color = 'cream', sub = '') {
  return { title, run, color, sub };
}
function closeModal() {
  if (modal.open) modal.close();
}
function popup(title, body, choices, symbol, canClose = false, mode = '') {
  dismissible = canClose;
  sheet.className = 'sheet wool ' + mode;
  sheet.innerHTML = `${canClose ? '<button class="x" aria-label="Закрыть">×</button>' : ''}
    ${symbol ? item(symbol) : ''}<h2 id="modalName">${title}</h2>${body}
    <div class="choices"></div>`;
  if (canClose) $('.x').onclick = closeModal;
  for (const {title, run, color, sub} of choices) {
    const b = document.createElement('button');
    b.className = 'choice ' + color;
    b.innerHTML = `<span>${title}</span>${sub ? '<small>' + sub + '</small>' : ''}`;
    b.onclick = run;
    $('.choices').append(b);
  }
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $('.choice').focus({preventScroll: true});
}
function breakChoice(key, title) {
  const { stress, mood, min } = Day.actions[key];
  const preview = `−${-stress}% стресс　+${mood}% настроение　${lengthText(min)}`;
  return choice(title, () => perform(key), key === 'together' ? 'lilac' : 'blue', preview);
}

function chooseBreak() {
  if (tooLate('smoke')) return;
  preloadPoses('together');
  const inside = s.place === 'cafe';
  const nearby = s.line === 'together';
  const prompt = inside ? 'Силуэт уже у двери. «Я с тобой?»'
    : nearby ? '«Ещё немного постоим?»' : 'Силуэт машет тебе из окна кафе.';
  popup(inside ? 'Выйти на перекур' : 'Перекур у кафе',
    '<p>' + prompt + '</p>',
    [breakChoice('together', inside ? 'Выйти с Силуэтом' : nearby ? 'Остаться с Силуэтом' : 'Позвать Силуэта'),
     breakChoice('smoke', inside ? 'Выйти одной' : 'Побыть одной')], 'coffee', true);
}

function invite() {
  const bonus = Day.effects(s, 'extra');
  preloadPoses('together');
  popup('Зовут выйти на перекур',
    '<p>Силуэт кивает на дверь. «Пойдём или ещё одну заявку?»</p>',
    [breakChoice('together', 'Пойти с Силуэтом'),
     choice('Остаться за заявкой', () => perform('extra'), 'gold', `+${bonus.work}% работа　+${bonus.stress}% стресс　15 мин`)], 'coffee');
}

function chat() {
  if (tooLate('chat')) return;
  const first = s.chats === 0;
  const lines = [
    ['Я тут случайно взял два ломтика. Поможешь исправить ошибку?',
      'Это что, подгон?', 'Тс-с. Официально это премия.',
      'А заявку на него писать?', 'Уже одобрено. Подпись — шоколадом.'],
    ['Если очень тихо сидеть, заявки нас не заметят.',
      'Прячемся за кассой?', 'Я за. Ты бери кофе, я — печенье.',
      'Пойдём на перекур?', null],
    ['Кофе, снег и ни одной новой заявки. О чём мечтаешь?',
      'О выходном', 'Тогда забронируем один на двоих?',
      'Чтобы ты заглядывал чаще', 'А я уже придумал повод на завтра.']
  ];
  const [question, a, ra, b, rb] = lines[first ? 0 : 1 + (s.chats - 1) % 2];
  const say = reply => perform('chat', reply);
  const second = rb === null ? breakChoice('together', b) : choice(b, () => say(rb), 'blue');
  popup('Подозрительно знакомый силуэт', `<p>«${question}»</p>`,
    [choice(a, () => say(ra), 'lilac'), second], first ? 'present' : 'coffee', true, 'chat-card');
}

function inventory() {
  if (busy || s.outcome) return;
  const available = s.snacks > 0;
  const hints = [];
  if (!s.found) hints.push('Дома на столе остался ломтик.');
  if (!s.chats) hints.push('В кафе Силуэт хочет с тобой поболтать.');
  hints.push('Иногда сладкое находится само, где угодно.');
  popup('Рюкзак', available
    ? `<p class="emphasis">Молочный ломтик × ${s.snacks}</p>
       <p>+32% настроение, +26% энергия, −28% стресс</p>
       <p class="fine">«Тайная забота» на 90 мин. Работа приносит на 5% меньше стресса.</p>`
    : `<p>Ломтиков пока нет.</p><p class="fine">${hints.join(' ')}</p>`,
    [available ? choice('Съесть ломтик · 5 мин', () => perform('eat'), 'green') :
      !s.found ? choice('Заглянуть домой', () => { closeModal(); travel('home'); }, 'gold') :
      choice('Заглянуть в кафе', () => { closeModal(); travel('cafe'); }, 'lilac'),
    choice('Закрыть', closeModal)], available ? 'snack' : 'backpack', true);
}

function statsLine() {
  return `<div class="summary">
    <span>Заявок побеждено <b>${s.orders}</b></span>
    <span>Перекуров <b>${s.breaks}</b></span>
    ${s.sharedBreaks ? '<span>Из них с Силуэтом <b>' + s.sharedBreaks + '</b></span>' : ''}
    <span>Работа <b>${s.work}%</b></span>
    <span>Стресс <b>${s.stress}%</b></span>
  </div>`;
}
function info() {
  if (busy || s.outcome) return;
  const buffs = [];
  if (s.careUntil > s.time) buffs.push(`Тайная забота до ${formatTime(s.careUntil)} · −5% стресса от работы`);
  if (s.rushUntil > s.time) buffs.push(`Заявочный берсерк до ${formatTime(s.rushUntil)} · +4% работы`);
  popup('Смена до ' + formatTime(Day.end),
    `<p>Доведи работу до 100% и удержи стресс ниже 100%. Перемещения бесплатны.</p>${statsLine()}
    ${buffs.map(txt => '<p class="buff">' + txt + '</p>').join('')}
    <p class="fine">При энергии ниже 15% работа добавит ещё 8% стресса, а при настроении ниже 25% — ещё 4%.</p>`,
    [choice('Продолжить', closeModal, 'green'), choice('Начать заново', confirmReset)], 'checklist', true);
}
function confirmReset() {
  popup('Начать новый день?', '<p>Текущая смена не сохранится.</p>',
    [choice('Продолжить смену', closeModal, 'blue'), choice('Начать заново', restart, 'pink')], 'moon', true);
}
function restart() {
  closeModal();
  s = Day.start();
  save();
  $('#toast').hidden = true;
  render();
}
function ending() {
  const success = s.outcome === 'success';
  const [title, body, symbol] = {
    success: ['Всё успела!', 'Заявки закрыты, гирлянда горит. А под ёлкой кое-кто оставил записку…', 'envelope'],
    stress: ['Срочный побег под плед с ломтиком', 'Стресс дошёл до 100%. Плед принял тебя в команду без собеседования.', 'snack'],
    late: ['Смена закончилась', `Уже ${formatTime(Day.end)}. Остальные заявки подождут до следующего года.`, 'moon']
  }[s.outcome];
  const open = choice(success ? 'Открыть новогоднюю записку' : 'Всё равно открыть открытку', letter, 'gold');
  const again = choice(success ? 'Прожить день заново' : 'Попробовать ещё раз', restart, 'blue');
  popup(title, `<p>${body}</p>${statsLine()}`, success ? [open, again] : [again, open], symbol, false, 'final-card ' + s.outcome);
  if (s.outcome !== 'late') {
    const portrait = document.createElement('div');
    portrait.className = 'portrait';
    portrait.setAttribute('role', 'img');
    portrait.setAttribute('aria-label', success ? 'В руках конверт с золотой звёздочкой' : 'Под пледом с Молочным ломтиком');
    sheet.querySelector('.item').replaceWith(portrait);
  }
}
function letter() {
  popup('С Новым годом!', `<p>${note.slice(note.indexOf('!') + 2).replace('А вообще', '</p><p>А вообще')}</p>
      <span class="signature">Тот самый Силуэт</span>`,
    [choice('К итогам дня', ending, 'lilac'), choice('Сыграть ещё раз', restart, 'green')], 'envelope', false, 'letter');
}
function presentEvent() {
  if (s.outcome) return ending();
  if (s.event === 'invite') return invite();
  if (s.event === 'space') {
    const where = {home: 'между подушками', street: 'в кармане куртки', cafe: 'рядом с кассой'}[s.place];
    popup('Из космоса с любовью', `<p>Смотри-ка, ${where} нашёлся Молочный ломтик!</p><p class="buff">+1 в рюкзак</p>`,
      [choice('Здорово!', () => {s.event = ''; save(); closeModal();}, 'gold')], 'snack');
  }
}

modal.addEventListener('cancel', event => { if (!dismissible) event.preventDefault(); });
modal.addEventListener('click', event => {
  if (event.target === modal && dismissible) closeModal();
});
$('#actions').onclick = event => {
  const b = event.target.closest('[data-action]');
  if (!b || b.disabled || busy || modal.open) return;
  if (b.dataset.action === 'smoke') chooseBreak();
  else if (b.dataset.action === 'chat') chat();
  else perform(b.dataset.action);
};
$('.tabs').onclick = event => {
  const b = event.target.closest('[data-go]');
  if (b) travel(b.dataset.go);
};
$('#bag').onclick = inventory;
$('#info').onclick = info;
$('#pickup').onclick = () => perform('find');

buildStats();
render();
presentEvent();
new ResizeObserver(fit).observe(game);
document.fonts.ready.then(fit);
if (s.time === Day.startTime) {
  setTimeout(() => {
    if (!busy && !modal.open && s.time === Day.startTime && s.place === 'home') {
      flash(`К ${formatTime(Day.end)} закрой 100% работы. Следи за стрессом!`, 'checklist', true, 4000);
    }
  }, 4500);
}
