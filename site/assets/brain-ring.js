import {answerTimes, assignPair, createGame, decodeBrainRingData, defaultAnswerTime, hasAnswer, initialOrder, levels, moveItem, questionsPerRound, shuffle} from './brain-ring-game.js';
import {awardFor, cardPNG, cardStyles, drawAwardCard, clockDisplay, recipientName, socialShareLinks} from './brain-ring-awards.js';

const copy = {
  ru: {
    journal: 'Математика с Мансур-абый',
    title: 'Брейн-ринг с Мансур-абый',
    intro: 'Задачи, история математики и вопросы на смекалку',
    modes: {timed: 'Брейн-ринг', practice: 'Тренировка'},
    selectMode: 'Режим игры', difficulty: 'Сложность', rounds: 'Раунды', answerTime: 'Время на вопрос, с',
    levels: {progressive: 'От простого к сложному', beginner: 'Начальная сложность', intermediate: 'Средняя сложность', expert: 'Экспертная сложность'},
    rules: '6 в раунде · 1 попытка · +1 за верный ответ',
    start: 'Начать игру', restart: 'Заново', confirmRestart: 'Начать игру заново?',
    round: (round, total) => `Раунд ${round} из ${total}`,
    question: (number, total) => `Вопрос ${number} из ${total}`,
    score: 'Очки',
    formats: {
      short_input: 'Введите короткий ответ.',
      single_choice: 'Выберите один вариант.',
      multiple_choice: 'Отметьте все подходящие варианты.',
      matching: 'Выберите пункт слева, затем соответствующий пункт справа. Повторное нажатие на пару снимает её.',
      ordering: 'Расставьте пункты по порядку кнопками ↑ и ↓.',
    },
    input: 'Ваш ответ', answerOptions: 'Варианты ответа',
    left: 'Пункты', right: 'Соответствия',
    pair: (number) => `Пара ${number}`,
    countPairs: (count, total) => `Собрано пар: ${count} из ${total}`,
    move: {up: (name) => `Поднять «${name}»`, down: (name) => `Опустить «${name}»`},
    submit: 'Ответить', skip: 'Пропустить', time: 'Осталось времени', next: 'Следующий вопрос', finish: 'К результатам',
    roundComplete: (round) => `Раунд ${round} завершён`, roundResults: 'К итогам раунда',
    roundScore: 'Очки за раунд', runningScore: 'Всего за игру', continueRound: 'Продолжить',
    autoRound: 'Следующий раунд начнётся автоматически, когда истечёт время',
    answer: 'Правильный ответ', explanation: 'Пояснение',
    readMore: 'Почитать по теме', result: 'Игра завершена',
    scoreTotal: (points, total) => `${points} из ${total}`,
    mistakes: (count) => `Разобрать ошибки (${count})`, perfect: 'Все ответы верны',
    noAnswer: 'Ответа не было', replay: 'Новая игра', summary: 'К результату', point: '+1 очко',
    quantity: 'Единицы измерения можно опустить.',
    roundScores: 'Очки по раундам', card: 'Карточка результата', appearance: 'Оформление карточки', bestTopic: 'Лучшая тема',
    styles: {parchment: 'Пергамент', indigo: 'Индиго', night: 'Тёмная'},
    download: 'Сохранить', shareLink: 'Поделиться ссылкой', linkLabel: 'Ссылка', shareImage: 'Поделиться карточкой',
    shareResult: (score) => `Мой результат в игре «Брейн-ринг с Мансур-абый» — ${score}.`,
    attachCard: 'Сохраните PNG, прикрепите его в чате и вставьте подпись.',
    captionLabel: 'Подпись со ссылкой', copyCaption: 'Скопировать подпись',
    captionCopied: 'Подпись скопирована.', captionSelected: 'Подпись выделена. Скопируйте её вручную.',
    name: 'Введите своё имя',
    defaultName: 'Игрок', nameInvalid: 'В имени нельзя использовать знаки < и >.',
    congrats: (name) => `Поздравляем, ${name}!`, encourage: (name) => name ? `Не сдавайся, ${name}!` : 'Не сдавайся!',
    debug: ['Ответить правильно', 'Ответить неправильно'], cardError: 'Не удалось сохранить карточку. Попробуйте ещё раз.',
    award: {
      retry: 'Попробуй ещё раз', player: 'Участник брейн-ринга', puzzler: 'Любитель головоломок', inventor: 'Изобретатель',
      erudite: 'Эрудит', expert: 'Знаток истории математики', master: 'Мастер брейн-ринга',
    },
    topicAwards: {
      logic: 'Логик', history: 'Историк математики', arithmetic: 'Мастер счёта',
      algebra: 'Знаток алгебры', geometry: 'Геометр', combinatorics: 'Мастер комбинаторики',
      measurement: 'Знаток мер и инструментов', language: 'Знаток языка математики',
    },
  },
  en: {
    journal: 'Mathematics with Mansur',
    title: 'Brain Ring with Mansur',
    intro: 'Puzzles, mathematical history, and questions that reward a second look',
    modes: {timed: 'Brain Ring', practice: 'Practice'},
    selectMode: 'Game mode', difficulty: 'Difficulty', rounds: 'Rounds', answerTime: 'Time per question (s)',
    levels: {progressive: 'Increasing difficulty', beginner: 'Beginner difficulty', intermediate: 'Intermediate difficulty', expert: 'Expert difficulty'},
    rules: '6 per round · 1 try · +1 per correct answer',
    start: 'Start game', restart: 'Re-play', confirmRestart: 'Start over?',
    round: (round, total) => `Round ${round} of ${total}`,
    question: (number, total) => `Question ${number} of ${total}`,
    score: 'Score',
    formats: {
      short_input: 'Enter a short answer.',
      single_choice: 'Choose one answer.',
      multiple_choice: 'Select every correct option.',
      matching: 'Choose an item on the left, then its match on the right. Select the same pair again to remove it.',
      ordering: 'Put the items in order using the ↑ and ↓ buttons.',
    },
    input: 'Your answer', answerOptions: 'Answer options',
    left: 'Items', right: 'Matches',
    pair: (number) => `Pair ${number}`,
    countPairs: (count, total) => `Pairs matched: ${count} of ${total}`,
    move: {up: (name) => `Move “${name}” up`, down: (name) => `Move “${name}” down`},
    submit: 'Submit answer', skip: 'Skip', time: 'Time left', next: 'Next question', finish: 'View results',
    roundComplete: (round) => `Round ${round} complete`, roundResults: 'View round results',
    roundScore: 'Round score', runningScore: 'Total so far', continueRound: 'Continue',
    autoRound: 'The next round starts when the timer runs out',
    answer: 'Correct answer', explanation: 'Explanation',
    readMore: 'Read more on this topic', result: 'Game complete',
    scoreTotal: (points, total) => `${points} of ${total}`,
    mistakes: (count) => `Review mistakes (${count})`, perfect: 'Every answer was correct',
    noAnswer: 'No answer submitted', replay: 'New game', summary: 'Back to results', point: '+1 point',
    quantity: 'Units are optional.',
    roundScores: 'Scores by round', card: 'Result card', appearance: 'Card design', bestTopic: 'Best topic',
    styles: {parchment: 'Parchment', indigo: 'Indigo', night: 'Night'},
    download: 'Download', shareLink: 'Share link', linkLabel: 'Link', shareImage: 'Share card',
    shareResult: (score) => `My score in Brain Ring with Mansur was ${score}.`,
    attachCard: 'Save the PNG, attach it in your chat and paste the caption.',
    captionLabel: 'Caption with link', copyCaption: 'Copy caption',
    captionCopied: 'Caption copied.', captionSelected: 'The caption is selected. Copy it manually.',
    name: 'Enter your name',
    defaultName: 'Gamer', nameInvalid: 'Enter a name without < or >.',
    congrats: (name) => `Congratulations, ${name}!`, encourage: (name) => name ? `Keep going, ${name}!` : 'Keep going!',
    debug: ['Mark correct', 'Mark incorrect'], cardError: 'The card could not be saved. Please try again.',
    award: {
      retry: 'Give it another try', player: 'Brain Ring Player', puzzler: 'Puzzle Enthusiast', inventor: 'Inventor',
      erudite: 'Mathematics Scholar', expert: 'History of Mathematics Expert', master: 'Brain Ring Master',
    },
    topicAwards: {
      logic: 'Puzzle Solver', history: 'Mathematical History Explorer', arithmetic: 'Number Expert',
      algebra: 'Formula Explorer', geometry: 'Geometry Explorer', combinatorics: 'Combination Master',
      measurement: 'Measurement Expert', language: 'Mathematical Language Expert',
    },
  },
};

const root = document.querySelector('#brain-ring');
const bank = decodeBrainRingData(document.querySelector('#brain-ring-data').textContent);

const language = root.dataset.language;
const t = copy[language];
const hud = root.querySelector('[data-game-hud]');
const panel = root.querySelector('[data-game-panel]');
const debug = root.dataset.debug === 'true' || root.dataset.portable === 'true'
  || (['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('debug') === '1');
const settings = {mode: 'timed', difficulty: 'progressive', rounds: 3, answerTime: defaultAnswerTime};
let game;
let countdown;
let winnerName;
let awardStyle;

function element(tag, classes, content) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (content !== undefined) node.textContent = content;
  return node;
}

function button(content, action, classes = 'ring-button') {
  const control = element('button', classes, content);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function select(id, title, choices, value, change) {
  const label = element('label', 'field');
  label.htmlFor = id;
  label.append(element('span', 'field-label', title));
  const control = element('select');
  control.id = id;
  for (const [key, text] of choices) {
    const option = element('option', '', text);
    option.value = key;
    control.append(option);
  }
  control.value = value;
  control.addEventListener('change', () => change(control.value));
  label.append(control);
  return label;
}

function segmentedChoices(name, title, choices, value, change) {
  const group = element('fieldset', 'segment-field');
  group.id = name;
  group.append(element('legend', 'field-label', title));
  const items = element('div', 'segments');
  for (const [key, text] of choices) {
    const label = element('label', 'segment');
    const input = element('input');
    input.type = 'radio';
    input.name = name;
    input.value = key;
    input.checked = key === value;
    input.addEventListener('change', () => change(key));
    label.append(input, element('span', '', text));
    items.append(label);
  }
  group.append(items);
  return group;
}

function heading(tag, text, classes) {
  const node = element(tag, classes, text);
  node.tabIndex = -1;
  return node;
}

function focus(element) {
  element.focus({preventScroll: true});
}

function journalURL(path) {
  if (location.protocol === 'file:' || root.dataset.portable === 'true') {
    return new URL(path, 'https://history-math.org').href;
  }
  return (root.dataset.linkBase || '') + path;
}

function page() {
  panel.className = 'ring-panel';
  panel.replaceChildren();
  hud.className = 'ring-hud';
  hud.replaceChildren();
  return panel;
}

function renderSettings(shouldFocus = false) {
  clearInterval(countdown);
  game = null;
  winnerName = t.defaultName;
  awardStyle = undefined;
  const panel = page();
  panel.classList.add('setup');
  const title = heading('h1', t.title);
  hud.classList.add('ring-intro');
  hud.append(title, element('p', 'intro', t.intro));

  const fields = element('form', 'settings');
  const answerTime = segmentedChoices('answer-time', t.answerTime, answerTimes.map(seconds => [seconds, seconds]),
    settings.answerTime, (seconds) => { settings.answerTime = seconds; });
  answerTime.hidden = settings.mode === 'practice';
  const modes = element('fieldset', 'mode-field');
  modes.append(element('legend', 'field-label', t.selectMode));
  const modeList = element('div', 'mode-list');
  for (const mode of ['timed', 'practice']) {
    const card = element('label', 'mode-card');
    const input = element('input');
    input.type = 'radio';
    input.name = 'mode';
    input.value = mode;
    input.checked = settings.mode === mode;
    input.addEventListener('change', () => {
      settings.mode = mode;
      answerTime.hidden = mode === 'practice';
    });
    card.append(input, element('span', '', t.modes[mode]));
    modeList.append(card);
  }
  modes.append(modeList);

  const row = element('div', 'settings-row');
  row.append(
    select('difficulty', t.difficulty, ['progressive', ...levels].map((level) => [level, t.levels[level]]),
      settings.difficulty, (value) => { settings.difficulty = value; }),
    segmentedChoices('rounds', t.rounds, [1, 2, 3].map(count => [count, count]),
      settings.rounds, (count) => { settings.rounds = count; }),
    answerTime,
  );
  const start = element('button', 'ring-button primary', t.start);
  start.type = 'submit';
  fields.append(modes, row, element('p', 'rules', t.rules), start);
  fields.addEventListener('submit', (event) => {
    event.preventDefault();
    game = createGame(bank, settings, {debug});
    renderGame(true);
  });
  panel.append(element('p', 'intro setup-intro', t.intro), fields);
  if (shouldFocus) focus(title);
}

function renderStatus(panel, state) {
  const header = element('div', 'ring-status-row');
  const row = element('div', 'status');
  const stage = element('span', 'round', t.round(state.round, settings.rounds));
  const difficulty = element('span', 'difficulty', t.levels[state.level]);
  row.append(stage, difficulty);
  header.append(row, gameTools(state));
  panel.append(header);

  const progress = element('div', 'progress-label', t.question(state.position, questionsPerRound));
  const bar = element('progress', 'round-progress');
  bar.max = questionsPerRound;
  bar.value = state.position - (state.phase === 'answer' ? 1 : 0);
  bar.setAttribute('aria-label', progress.textContent);
  panel.append(progress, bar);
}

function gameTools(state) {
  const tools = element('div', 'ring-tools');
  if (debug && state.phase === 'answer') {
    t.debug.forEach((label, index) => tools.append(button(label, () => {
      if (game.debugAnswer(index === 0) || game.state().phase !== 'answer') renderGame();
    }, 'ring-debug')));
  }
  tools.append(button(t.restart, () => { if (confirm(t.confirmRestart)) renderSettings(true); }, 'ring-button ring-restart'));
  return tools;
}

function setDrumDigit(slot, digit, previous) {
  const reel = element('span', 'ring-digit-reel');
  reel.append(element('span', '', digit));
  if (previous !== undefined) {
    reel.append(element('span', '', previous));
    reel.classList.add('rolling');
  }
  slot.replaceChildren(reel);
}

function renderHud(state) {
  const metrics = element('div', 'ring-metrics');
  const score = element('div', 'ring-score');
  score.append(element('span', '', t.score), element('strong', '', state.points));
  metrics.append(score);
  hud.append(metrics);
  if (settings.mode === 'practice') return;

  const timer = element('div', 'ring-timer');
  timer.setAttribute('role', 'timer');
  timer.setAttribute('aria-label', t.time);
  const dial = element('div', 'ring-dial');
  dial.setAttribute('aria-hidden', 'true');
  for (const [index, number] of ['60', '15', '30', '45'].entries()) {
    dial.append(element('span', `ring-tick tick-${index}`, number));
  }
  const hand = element('span', 'ring-hand');
  const value = element('span', 'ring-time');
  const minute = element('span', 'ring-digit-slot');
  const colon = element('span', 'ring-time-colon', ':');
  const seconds = element('span', 'ring-seconds');
  const drums = [element('span', 'ring-digit-slot'), element('span', 'ring-digit-slot')];
  seconds.append(...drums);
  value.append(minute, colon, seconds);
  const timeText = element('span', 'visually-hidden');
  dial.append(hand, value);
  timer.append(dial, timeText);
  metrics.prepend(timer);

  function display(timeLeft) {
    const frame = clockDisplay(timeLeft);
    hand.style.setProperty('--hand-angle', `${frame.angle}deg`);
    const previous = timeText.textContent;
    if (previous !== frame.text) {
      const minutes = frame.text.slice(0, -3);
      if (minute.textContent !== minutes) setDrumDigit(minute, minutes);
      for (const [index, slot] of drums.entries()) {
        const digit = frame.text.at(index - 2);
        const oldDigit = previous.at(index - 2);
        if (digit !== oldDigit) setDrumDigit(slot, digit, oldDigit);
      }
      timeText.textContent = frame.text;
    }
    timer.classList.toggle('urgent', frame.seconds <= 10);
  }
  if (state.phase === 'feedback') {
    display(state.last.timeLeft);
    return;
  }

  function tick() {
    const remaining = game.state().timeLeft;
    display(remaining);
    if (remaining === 0 && game.expire()) renderGame(state.phase === 'intermission');
  }
  countdown = setInterval(tick, 100);
  tick();
}

function renderOptions(area, question, update) {
  const options = element('fieldset', 'choice-options');
  options.append(element('legend', 'visually-hidden', t.answerOptions));
  const multiple = question.format === 'multiple_choice';
  for (const option of shuffle(question.answer.options)) {
    const row = element('label', 'answer-choice');
    const input = element('input');
    input.type = multiple ? 'checkbox' : 'radio';
    input.name = 'answer';
    input.value = option.id;
    input.addEventListener('change', () => {
      update(multiple ? Array.from(options.querySelectorAll(':checked'), (item) => item.value) : input.value);
    });
    row.append(input, element('span', '', option.text));
    options.append(row);
  }
  area.append(options);
}

function renderTextEntry(area, update) {
  const label = element('label', 'field');
  const control = element('input', 'text-input');
  control.type = 'text';
  control.name = 'answer';
  control.autocomplete = 'off';
  control.maxLength = 120;
  label.append(element('span', 'field-label', t.input), control);
  control.addEventListener('input', () => update(control.value));
  area.append(label);
}

function renderOrdering(area, question, update) {
  const key = question.answer;
  const list = element('ol', 'ordering');
  let order = initialOrder(key.items, key.order);
  const labels = Object.fromEntries(key.items.map(({id, text}) => [id, text]));

  function draw() {
    list.replaceChildren(...order.map((id, index) => {
      const item = element('li');
      const controls = element('div', 'order-controls');
      const text = labels[id];
      const moves = [[-1, 'up', '↑'], [1, 'down', '↓']];
      for (const [step, direction, symbol] of moves) {
        const control = button(symbol, () => {
          order = moveItem(order, index, step);
          draw();
          update(order);
          const row = list.children[index + step];
          const same = row.querySelector(`[data-direction="${direction}"]`);
          (same.disabled ? row.querySelector('button:not(:disabled)') : same)?.focus();
        }, 'ring-button compact');
        control.dataset.direction = direction;
        control.disabled = index + step < 0 || index + step >= order.length;
        control.setAttribute('aria-label', t.move[direction](text));
        controls.append(control);
      }
      item.append(element('span', '', text), controls);
      return item;
    }));
  }

  draw();
  area.append(list);
}

function renderMatching(area, question, update) {
  const left = shuffle(question.answer.left);
  const right = shuffle(question.answer.right);
  const columns = element('div', 'match-columns');
  const status = element('p', 'match-count');
  status.setAttribute('role', 'status');
  let active;
  let matches = {};
  const leftControls = new Map();
  const rightControls = new Map();

  function draw() {
    for (const [index, item] of left.entries()) {
      const control = leftControls.get(item.id);
      control.setAttribute('aria-pressed', String(item.id === active));
      control.classList.toggle('paired', Object.hasOwn(matches, item.id));
      control.querySelector('.pair-mark').textContent = Object.hasOwn(matches, item.id) ? String(index + 1) : '';
      control.setAttribute('aria-label',
        Object.hasOwn(matches, item.id) ? `${item.text}, ${t.pair(index + 1)}` : item.text);
    }
    for (const item of right) {
      const index = left.findIndex(({id}) => matches[id] === item.id);
      const control = rightControls.get(item.id);
      control.classList.toggle('paired', index !== -1);
      control.querySelector('.pair-mark').textContent = index === -1 ? '' : String(index + 1);
      control.setAttribute('aria-label', index === -1 ? item.text : `${item.text}, ${t.pair(index + 1)}`);
      control.disabled = active === undefined;
    }
    status.textContent = t.countPairs(Object.keys(matches).length, left.length);
    update(matches);
  }

  function group(label, items, controls, pick) {
    const column = element('div', 'match-column');
    column.append(element('strong', 'field-label', label));
    for (const item of items) {
      const control = button('', () => pick(item.id), 'ring-button match');
      control.append(element('span', '', item.text));
      const mark = element('span', 'pair-mark');
      mark.setAttribute('aria-hidden', 'true');
      control.append(mark);
      controls.set(item.id, control);
      column.append(control);
    }
    return column;
  }

  columns.append(
    group(t.left, left, leftControls, (id) => {
      active = active === id ? undefined : id;
      draw();
    }),
    group(t.right, right, rightControls, (id) => {
      const previous = active;
      matches = assignPair(matches, active, id);
      active = undefined;
      draw();
      leftControls.get(previous).focus();
    }),
  );
  area.append(columns, status);
  draw();
}

function renderAnswer(panel, question) {
  const form = element('form', 'answer-form');
  let instructions = t.formats[question.format];
  const input = question.answer.input;
  if (input === 'speed' || input === 'percent' || input === 'quantity') instructions += ' ' + t.quantity;
  const instruction = element('p', 'instruction', instructions);
  const fields = element('div', 'answer-fields');
  const submit = element('button', 'ring-button primary', t.submit);
  submit.type = 'submit';
  submit.disabled = true;
  let answer;
  const update = (value) => { answer = value; submit.disabled = !hasAnswer(question, value); };

  if (question.format === 'matching') {
    renderMatching(fields, question, update);
  } else if (question.format === 'ordering') {
    renderOrdering(fields, question, update);
  } else if (question.format.endsWith('choice')) {
    renderOptions(fields, question, update);
  } else {
    renderTextEntry(fields, update);
  }
  const controls = element('div', 'actions');
  controls.append(submit, button(t.skip, () => {
    game.skip();
    if (game.state().phase !== 'answer') renderGame();
  }));
  form.append(instruction, fields, controls);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    game.submit(answer);
    if (game.state().phase !== 'answer') renderGame();
  });
  panel.append(form);
}

function textBlock(container, label, text) {
  if (!text) return;
  container.append(element('h3', 'field-label', label), element('p', 'prose', text));
}

function renderFeedback(container, entry, {showStatus = true} = {}) {
  const {feedback, outcome} = entry;
  if (showStatus) {
    const title = heading('h2', feedback.message, 'outcome');
    title.classList.add(feedback.points ? 'positive' : 'negative');
    if (feedback.points) title.append(element('span', 'point', t.point));
    container.append(title);
  }
  if (outcome !== 'correct') textBlock(container, t.input, attemptText(entry));
  textBlock(container, t.answer, feedback.answer);
  if (feedback.explanations.length) {
    const details = element('details', 'explanation');
    details.open = true;
    details.append(element('summary', '', t.explanation),
      ...feedback.explanations.map((note) => element('p', 'prose', note)));
    container.append(details);
  }
  if (feedback.links.length) {
    const list = element('ul', 'related');
    for (const link of feedback.links) {
      const item = element('li');
      const a = element('a', '', link.title);
      a.href = journalURL(link.url);
      a.target = '_blank';
      a.rel = 'noopener';
      item.append(a);
      list.append(item);
    }
    container.append(element('h3', 'field-label', t.readMore), list);
  }
}

function attemptText({question, attempt}) {
  if (attempt === null) return t.noAnswer;
  const key = question.answer;
  const lookup = (items, id) => items.find((item) => item.id === id).text;
  switch (question.format) {
    case 'single_choice':
      return lookup(key.options, attempt);
    case 'multiple_choice':
      return attempt.map((id) => lookup(key.options, id)).join('; ');
    case 'ordering':
      return attempt.map((id) => lookup(key.items, id)).join(' → ');
    case 'matching':
      return key.left.map(({id, text}) => `${text} — ${lookup(key.right, attempt[id])}`).join('\n');
    default:
      return attempt;
  }
}

function renderRoundScores(panel, rounds) {
  const block = element('section', 'round-scores');
  block.append(element('h2', '', t.roundScores));
  const list = element('ul');
  for (const {round, level, points, total} of rounds) {
    const item = element('li');
    item.append(element('span', '', `${t.round(round, rounds.length)} · ${t.levels[level]}`),
      element('strong', '', t.scoreTotal(points, total)));
    list.append(item);
  }
  block.append(list);
  panel.append(block);
}

function loadAwardImage(url) {
  if (!url) return Promise.resolve(null);
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image, () => null);
}

function renderAward(panel, state, {rank, illustrationTopic}, {topicName, topicLabel, caption}) {
  const section = element('section', 'award');
  const picture = element('div', 'award-picture');
  const editor = element('div', 'award-settings');
  const canvas = element('canvas', 'award-preview');
  const score = t.scoreTotal(state.points, state.total);
  const title = t.award[rank];
  const mode = t.modes[settings.mode];
  const filename = `brain-ring-${language}-${state.points}-of-${state.total}.png`;
  const url = new URL(language === 'ru' ? '/ru/brain-ring/' : '/brain-ring/', 'https://history-math.org').href;
  const shareText = [t.shareResult(score), rank === 'retry' ? '' : title, caption].filter(Boolean).join('\n');
  const shareCaption = `${shareText}\n${url}`;
  const nativeShareAvailable = typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
  canvas.setAttribute('role', 'img');
  awardStyle ??= document.documentElement.dataset.theme === 'dark' ? 'night' : 'parchment';

  let logo;
  let artworkReady = false;
  let shareFile;
  let pendingPNG;
  const art = {};
  const rounds = state.rounds.map(({points, total}) => `${points}/${total}`).join(' · ');
  function draw() {
    const recipient = rank === 'retry' ? t.encourage(winnerName) : (winnerName ? t.congrats(winnerName) : '');
    canvas.setAttribute('aria-label', [recipient, title, score, caption].filter(Boolean).join(' · '));
    drawAwardCard(canvas, {style: awardStyle, logo, journal: t.journal, game: t.modes.timed, rank: title,
      topic: topicName, topicLabel, score, rounds: `${t.roundScores}  ${rounds}`, mode, recipient, art});
    if (artworkReady && nativeShareAvailable) prepareShareFile();
  }

  function prepareShareFile() {
    // Sharing must start in the click handler. Encode the latest card ahead of that gesture.
    const request = cardPNG(canvas).then(blob => new File([blob], filename, {type: blob.type}));
    pendingPNG = request;
    shareFile = undefined;
    shareCard.disabled = true;
    request.catch(() => undefined).then(file => {
      if (pendingPNG !== request) return;
      shareFile = file;
      shareCard.disabled = false;
    });
  }

  const note = element('p', 'share-status');
  note.setAttribute('role', 'status');
  const download = button(t.download, async () => {
    try {
      const url = URL.createObjectURL(shareFile ?? await cardPNG(canvas));
      const link = element('a');
      link.download = filename;
      link.href = url;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch { note.textContent = t.cardError; }
  }, 'ring-link');
  const share = element('div', 'share-links');
  share.setAttribute('role', 'group');
  share.setAttribute('aria-label', t.shareLink);
  const linkLabel = element('span', 'share-link-label', t.linkLabel);
  linkLabel.setAttribute('aria-hidden', 'true');
  share.append(linkLabel);
  for (const {name, href, icon} of socialShareLinks(url, shareText)) {
    const link = element('a', 'share-icon');
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = `${t.shareLink} · ${name}`;
    link.setAttribute('aria-label', link.title);
    const img = element('img');
    img.src = root.dataset[icon.replace('.svg', 'Icon')]
      || new URL(icon, new URL(root.dataset.shareIcons, document.baseURI)).href;
    img.alt = '';
    img.width = 19;
    img.height = 19;
    link.append(img);
    share.append(link);
  }
  const fallback = element('div', 'share-card-fallback');
  fallback.id = 'card-share-fallback';
  fallback.hidden = true;
  const captionField = element('textarea', 'text-input');
  captionField.readOnly = true;
  captionField.rows = 4;
  captionField.value = shareCaption;
  const captionLabel = element('label', 'field');
  captionLabel.append(element('span', 'field-label', t.captionLabel), captionField);
  const copyCaption = button(t.copyCaption, async () => {
    try {
      await navigator.clipboard.writeText(shareCaption);
      note.textContent = t.captionCopied;
    } catch {
      captionField.focus();
      captionField.select();
      note.textContent = t.captionSelected;
    }
  });
  fallback.append(element('p', '', t.attachCard), captionLabel, copyCaption);
  const shareCard = button(t.shareImage, async () => {
    try {
      const data = {files: [shareFile], title: t.title, text: shareCaption};
      if (shareFile && navigator.canShare(data)) {
        await navigator.share(data);
        return;
      }
    } catch {
      // The manual controls also cover devices with no suitable share target.
    }
    fallback.hidden = false;
    copyCaption.focus();
  }, 'ring-button primary');
  shareCard.setAttribute('aria-controls', fallback.id);

  const name = element('label', 'field');
  const input = element('input', 'text-input');
  input.type = 'text';
  input.name = 'card-recipient';
  input.autocomplete = 'off';
  input.maxLength = 60;
  input.value = winnerName;
  const nameError = element('span', 'name-error', t.nameInvalid);
  nameError.id = 'card-recipient-error';
  nameError.hidden = true;
  input.addEventListener('input', () => {
    const recipient = recipientName(input.value);
    const invalid = recipient === null;
    winnerName = recipient ?? '';
    nameError.hidden = !invalid;
    input.setAttribute('aria-invalid', String(invalid));
    if (invalid) input.setAttribute('aria-describedby', nameError.id);
    else input.removeAttribute('aria-describedby');
    draw();
  });
  name.append(element('span', 'field-label', t.name), input, nameError);
  download.disabled = true;
  shareCard.disabled = true;
  const controls = element('div', 'award-controls');
  controls.append(shareCard, download, share);
  picture.append(canvas, controls, fallback, note);
  editor.append(name,
    segmentedChoices('card-style', t.appearance, Object.keys(cardStyles).map(key => [key, t.styles[key]]),
      awardStyle, (value) => { awardStyle = value; draw(); }));
  section.append(picture, editor);
  panel.append(element('h2', 'award-card-label', t.card), section);

  draw();
  const embeddedArt = JSON.parse(root.dataset.embeddedAwardArt || '{}');
  const illustrationURL = name => embeddedArt[name] || (root.dataset.awardArtBase + name + '.webp');
  Promise.all([
    loadAwardImage(root.dataset.awardLogo),
    loadAwardImage(illustrationURL('rank-' + rank)),
    loadAwardImage(illustrationTopic ? illustrationURL('topic-' + illustrationTopic) : null),
  ]).then(([journalLogo, portrait, prop]) => {
    logo = journalLogo;
    art.portrait = portrait;
    art.prop = prop;
    artworkReady = true;
    draw();
    download.disabled = false;
    if (!nativeShareAvailable) shareCard.disabled = false;
  });
}

function renderMistakeReview(panel, state) {
  const grid = element('div', 'mistake-grid');
  const detail = element('section', 'feedback mistake-detail');
  detail.id = 'ring-mistake-detail';
  detail.hidden = true;
  detail.setAttribute('aria-labelledby', 'ring-mistake-question');
  let selected;

  for (const entry of state.mistakes) {
    const control = button(undefined, () => {
      selected?.setAttribute('aria-expanded', 'false');
      if (selected === control) {
        selected = undefined;
        detail.hidden = true;
        return;
      }
      selected = control;
      control.setAttribute('aria-expanded', 'true');
      const question = element('h2', 'mistake-question', entry.question.prompt);
      question.id = 'ring-mistake-question';
      detail.replaceChildren(question);
      renderFeedback(detail, entry, {showStatus: false});
      detail.hidden = false;
    }, 'ring-button mistake-control');
    control.setAttribute('aria-controls', detail.id);
    control.setAttribute('aria-expanded', 'false');
    control.append(
      element('span', 'mistake-position', t.round(entry.round, state.rounds.length)),
      element('span', 'mistake-position', t.question(entry.position, questionsPerRound)),
      element('span', 'mistake-label', entry.question.review_label),
    );
    grid.append(control);
  }
  panel.append(grid, detail, button(t.summary, () => renderResult(), 'ring-button primary'));
}

function renderResult(showMistakes = false) {
  const state = game.state();
  const panel = page();
  panel.classList.add('results');
  const title = heading('h1', showMistakes ? t.mistakes(state.mistakes.length) : t.result);
  if (showMistakes) {
    panel.append(title);
    renderMistakeReview(panel, state);
  } else {
    const award = awardFor(state.points, state.total, state.topics);
    const {rank, topic, illustrationTopic} = award;
    const topicName = topic ? t.topicAwards[topic] : bank.topics[illustrationTopic];
    const topicLabel = topicName && !topic ? t.bestTopic : '';
    const caption = topicLabel ? `${topicLabel} · ${topicName}` : topicName;
    const score = element('div', 'result-grade');
    score.append(element('p', 'result-score', t.scoreTotal(state.points, state.total)),
      element('h2', 'award-title', t.award[rank]));
    if (caption) score.append(element('p', 'award-topic', caption));
    hud.classList.add('ring-summary');
    hud.append(title, score);
    const overview = element('div', 'result-overview');
    renderRoundScores(overview, state.rounds);
    if (!state.mistakes.length) overview.append(element('p', 'perfect', t.perfect));
    panel.append(overview);
    renderAward(panel, state, award, {topicName, topicLabel, caption});
    const actions = element('div', 'actions result-actions');
    if (state.mistakes.length) {
      actions.append(button(t.mistakes(state.mistakes.length), () => renderResult(true)));
    }
    actions.append(button(t.replay, () => renderSettings(true), 'ring-button primary'));
    panel.append(actions);
  }
  focus(title);
}

function advanceGame() {
  if (game.advance()) renderGame(true);
}

function renderRoundBreak(panel, state) {
  const title = heading('h1', t.roundComplete(state.round));
  const header = element('div', 'ring-status-row');
  header.append(title, gameTools(state));

  const round = state.rounds[state.round - 1];
  const totals = [[t.roundScore, round.points, round.total]];
  if (state.round > 1) totals.push([t.runningScore, state.points, state.index + 1]);
  const scores = element('dl', 'round-break-scores');
  for (const [label, points, total] of totals) {
    const score = element('div');
    score.append(element('dt', 'field-label', label), element('dd', '', t.scoreTotal(points, total)));
    scores.append(score);
  }

  const controls = element('div', 'actions');
  controls.append(button(t.continueRound, advanceGame, 'ring-button primary'));
  if (settings.mode === 'timed') controls.append(element('p', 'round-break-note', t.autoRound));
  const card = element('section', 'round-break');
  card.append(header, scores, controls);
  panel.append(card);
  return title;
}

function renderQuestion(panel, state) {
  renderStatus(panel, state);
  const title = heading('h1', state.question.prompt, 'question');
  panel.append(element('p', 'topic', bank.topics[state.question.topic]), title);
  if (state.phase === 'answer') {
    renderAnswer(panel, state.question);
    return title;
  }
  const feedback = element('section', 'feedback');
  renderFeedback(feedback, state.last);
  let label = state.nextStartsRound ? t.roundResults : t.next;
  if (state.index + 1 === state.total) label = t.finish;
  feedback.append(button(label, advanceGame, 'ring-button primary'));
  panel.append(feedback);
  return feedback.querySelector('h2');
}

function renderGame(scroll = false) {
  clearInterval(countdown);
  const state = game.state();
  if (state.phase === 'complete') {
    renderResult();
    return;
  }
  const panel = page();
  const title = state.phase === 'intermission' ? renderRoundBreak(panel, state) : renderQuestion(panel, state);
  renderHud(state);
  focus(title);
  if (state.phase === 'feedback') title.parentElement.scrollIntoView({block: 'nearest'});
  else if (scroll) hud.scrollIntoView({block: 'nearest'});
}

renderSettings();
