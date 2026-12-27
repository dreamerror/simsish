// Правила дня не зависят от браузера. Все сроки указаны в игровых минутах.
const Day = (() => {
  const startTime = 6 * 60;
  const end = 22 * 60;
  // Доля дневного света. На концах рассвета и сумерек свет меняется медленнее.
  function daylight(time) {
    const hours = time / 60;
    const t = Math.max(0, Math.min(1, (hours - 6.5) / 3.5, (18.5 - hours) / 3.5));
    return t * t * (3 - 2 * t);
  }

  const stats = ['energy', 'stress', 'work', 'mood'];
  const actions = {
    order:    { min: 45, work: 14, stress: 17, energy: -13, mood: -3 },
    extra:    { min: 15, work: 16, stress: 24, energy: -9, mood: -4 },
    audit:    { min: 60, work: 28, stress: 27, energy: -22, mood: -4 },
    chat:     { min: 15, stress: -25, mood: 20 },
    smoke:    { min: 15, stress: -19, mood: 6 },
    together: { min: 15, stress: -19, mood: 18 },
    breathe:  { min: 15, stress: -11, energy: 13, mood: 3 },
    sleep:    { min: 60, energy: 50, stress: -24, mood: 8 },
    find:     { min: 5 },
    eat:      { min: 5, mood: 32, energy: 26, stress: -28 }
  };

  function start() {
    return {
      place: 'home', time: startTime, energy: 78, stress: 14, work: 0, mood: 72,
      snacks: 0, found: false, audited: false, chats: 0, orders: 0,
      breaks: 0, sharedBreaks: 0, batches: 0, eaten: 0, careUntil: 0, rushUntil: 0,
      event: '', outcome: '', line: ''
    };
  }

  function effects(s, action) {
    const change = { ...actions[action] };
    if (change.work) {
      if (s.careUntil > s.time) change.stress -= 5;
      if (s.rushUntil > s.time) change.work += 4;
      if (s.energy < 15) change.stress += 8;
      if (s.mood < 25) change.stress += 4;
    }
    return change;
  }

  function finish(s) {
    if (s.stress >= 100) s.outcome = 'stress';
    else if (s.work >= 100) s.outcome = 'success';
    else if (s.time >= end) s.outcome = 'late';
    if (s.outcome) {
      s.event = '';
      s.place = 'home';
    }
    return s;
  }

  function play(state, action, roll = Math.random()) {
    if (state.outcome || !Object.hasOwn(actions, action)) return state;
    if (action === 'eat' && !state.snacks) return state;
    if ((action === 'find' && state.found) || (action === 'audit' && state.audited)) return state;

    const change = effects(state, action);
    const s = { ...state, event: '', line: action, time: state.time + change.min };
    if (s.time > end) return state;
    for (const stat of stats) {
      s[stat] = Math.min(100, Math.max(0, s[stat] + (change[stat] || 0)));
    }
    switch (action) {
      case 'order':
        s.orders++;
        s.batches++;
        if (s.batches % 3 === 2 && s.time + 15 <= end) s.event = 'invite';
        break;
      case 'extra':
        s.orders++;
        s.rushUntil = s.time + 60;
        break;
      case 'audit':
        s.audited = true;
        break;
      case 'smoke':
      case 'together':
        s.place = 'street';
        s.breaks++;
        if (action === 'together') s.sharedBreaks++;
        break;
      case 'chat':
        if (++s.chats === 1) s.snacks++;
        break;
      case 'find':
        s.found = true;
        s.snacks++;
        break;
      case 'eat':
        s.snacks--;
        s.eaten++;
        s.careUntil = s.time + 90;
        break;
    }
    finish(s);
    // Первая беседа и домашняя находка гарантированы и не расходуют случайный шанс.
    if (!s.outcome && !s.event && !['find', 'eat', 'extra'].includes(action) &&
        !(action === 'chat' && s.chats === 1) && roll < 0.16) {
      s.snacks++;
      s.event = 'space';
    }
    return s;
  }

  return { start, startTime, end, daylight, stats, actions, effects, play, finish };
})();

if (typeof module !== 'undefined') module.exports = Day;
