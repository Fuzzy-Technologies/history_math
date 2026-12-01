import {getBrainRingFeedback, matchesShortAnswer} from './brain-ring-feedback.js';

export const levels = ['beginner', 'intermediate', 'expert'];
export const answerTimes = [30, 45, 60];
export const defaultAnswerTime = 45;
export const questionsPerRound = 6;

export function decodeBrainRingData(encoded) {
  const mask = [0x93, 0x57, 0xb6, 0x4d, 0xe9, 0x32, 0x7a, 0xc5];
  const bytes = Uint8Array.from(atob(encoded), (char, index) => char.charCodeAt(0) ^ mask[index % mask.length]);
  return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes));
}

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function makeSchedule(questions, options, random = Math.random, roundSize = questionsPerRound) {
  const {difficulty, rounds} = options;
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > levels.length
      || (difficulty !== 'progressive' && !levels.includes(difficulty))) {
    throw new RangeError('Invalid Brain Ring game settings');
  }

  const pools = new Map(levels.map(level => [level, questions.filter(question => question.difficulty === level)]));
  const used = new Set();
  return Array.from({length: rounds}, (_, index) => {
    const level = difficulty === 'progressive' ? levels[index] : difficulty;
    const availableAt = tier => pools.get(tier).filter(question => !used.has(question.source_id));
    const primary = availableAt(level);
    const remainingRounds = difficulty === 'expert' ? rounds - index : 1;
    const expertCount = Math.ceil(primary.length / remainingRounds);
    const fallbackCount = level === 'expert' ? Math.min(Math.floor(roundSize / 3), Math.max(0, roundSize - expertCount)) : 0;
    const pool = shuffle(primary, random);
    const fallback = fallbackCount ? shuffle(availableAt('intermediate'), random) : [];
    const topics = new Map();
    const formats = new Map();
    const score = (question) => 2 * (topics.get(question.topic) ?? 0) + (formats.get(question.format) ?? 0);
    const selected = [];
    while (selected.length < roundSize) {
      const candidatesForTier = selected.length < roundSize - fallbackCount ? pool : fallback;
      const available = candidatesForTier.filter(question => !used.has(question.source_id));
      if (!available.length) throw new Error(`Insufficient pilot questions at ${level}`);
      const textCount = formats.get('short_input') ?? 0;
      const choices = textCount >= 2 ? available.filter((item) => item.format !== 'short_input') : available;
      const candidates = choices.length ? choices : available;
      const question = candidates.reduce((best, item) => score(item) < score(best) ? item : best);
      used.add(question.source_id);
      topics.set(question.topic, (topics.get(question.topic) ?? 0) + 1);
      formats.set(question.format, (formats.get(question.format) ?? 0) + 1);
      selected.push(question);
    }
    const round = fallbackCount ? shuffle(selected, random) : selected;
    return round.map((question, offset) => ({question, level, round: index + 1, position: offset + 1}));
  }).flat();
}

function sameOrder(answer, expected) {
  return answer.length === expected.length && answer.every((id, index) => id === expected[index]);
}

function validOptions(answer, options, minimum) {
  return Array.isArray(answer) && answer.length >= minimum
    && new Set(answer).size === answer.length
    && answer.every((id) => options.some((option) => option.id === id));
}

export function hasAnswer(question, value) {
  const key = question.answer;
  switch (question.format) {
    case 'short_input':
      return typeof value === 'string' && value.trim() !== '';
    case 'single_choice':
      return key.options.some((option) => option.id === value);
    case 'multiple_choice':
      return validOptions(value, key.options, 1);
    case 'ordering':
      return validOptions(value, key.items, key.items.length);
    case 'matching':
      return Boolean(value) && key.left.every((item) => Object.hasOwn(value, item.id))
        && validOptions(Object.values(value), key.right, key.right.length);
    default:
      return false;
  }
}

function correctAnswer(question, value) {
  const key = question.answer;
  switch (question.format) {
    case 'short_input':
      return matchesShortAnswer(value, key.accepted, key.input);
    case 'single_choice':
      return value === key.correct;
    case 'multiple_choice':
      return value.length === key.correct.length && value.every((id) => key.correct.includes(id));
    case 'matching':
      return Object.entries(key.pairs).every(([left, right]) => value[left] === right);
    case 'ordering':
      return sameOrder(value, key.order);
    default:
      return false;
  }
}

export function initialOrder(items, expected, random = Math.random) {
  const ids = shuffle(items, random).map(({id}) => id);
  return sameOrder(ids, expected) ? [...ids.slice(1), ids[0]] : ids;
}

export function moveItem(ids, index, step) {
  const destination = index + step;
  if (index < 0 || index >= ids.length || destination < 0 || destination >= ids.length) return ids;
  const result = [...ids];
  [result[index], result[destination]] = [result[destination], result[index]];
  return result;
}

export function assignPair(pairs, left, right) {
  const entries = Object.entries(pairs).filter(([key, value]) => key !== left && value !== right);
  return Object.fromEntries(pairs[left] === right ? entries : [...entries, [left, right]]);
}

export function createGame(bank, options, {
  clock = () => performance.now(), random = Math.random, debug = false, roundSize = questionsPerRound,
} = {}) {
  if (!['timed', 'practice'].includes(options.mode)) throw new RangeError('Invalid Brain Ring mode');
  const answerTime = options.answerTime ?? defaultAnswerTime;
  if (!answerTimes.includes(answerTime)) throw new RangeError('Invalid Brain Ring answer time');
  const timeLimit = answerTime * 1000;

  const schedule = makeSchedule(bank.questions, options, random, roundSize);
  const results = [];
  let index = 0;
  let phase = 'answer';
  let attempt = null;
  let deadline = null;
  let last = null;
  const currentQuestion = () => schedule[index].question;
  const nextStartsRound = () => schedule[index + 1]?.position === 1;

  function resetDeadline() {
    deadline = options.mode === 'timed' ? clock() + timeLimit : null;
  }

  function startQuestion() {
    phase = 'answer';
    attempt = null;
    last = null;
    resetDeadline();
  }

  function nextQuestion() {
    index += 1;
    startQuestion();
  }

  function resolve(outcome) {
    const entry = schedule[index];
    last = {
      ...entry, attempt, outcome, timeLeft: remaining(),
      feedback: getBrainRingFeedback(bank.feedback, entry.question, outcome),
    };
    results.push(last);
    phase = 'feedback';
    deadline = null;
  }

  function remaining() {
    return deadline === null ? null : Math.max(0, deadline - clock());
  }

  function expire() {
    if (remaining() !== 0) return false;
    if (phase === 'intermission') nextQuestion();
    else resolve('timeout');
    return true;
  }

  startQuestion();
  return {
    state: () => ({
      ...schedule[index], index, phase, last, attempt, nextStartsRound: nextStartsRound(),
      timeLeft: remaining(),
      timeLimit,
      total: schedule.length,
      points: results.reduce((sum, item) => sum + item.feedback.points, 0),
      rounds: summarizeRounds(schedule, results),
      topics: summarizeTopics(results),
      mistakes: results.filter(({outcome}) => outcome !== 'correct'),
    }),
    submit(value) {
      if (phase !== 'answer' || expire() || !hasAnswer(currentQuestion(), value)) return false;
      attempt = value;
      resolve(correctAnswer(currentQuestion(), value) ? 'correct' : 'incorrect');
      return true;
    },
    skip() {
      if (phase !== 'answer' || expire()) return false;
      resolve('incorrect');
      return true;
    },
    ...(debug ? {
      debugAnswer(correct) {
        if (phase !== 'answer' || expire() || typeof correct !== 'boolean') return false;
        resolve(correct ? 'correct' : 'incorrect');
        return true;
      },
    } : {}),
    expire,
    advance() {
      if (phase === 'intermission') {
        nextQuestion();
        return true;
      }
      if (phase !== 'feedback') return false;
      if (index === schedule.length - 1) {
        phase = 'complete';
      } else if (nextStartsRound()) {
        phase = 'intermission';
        resetDeadline();
      } else {
        nextQuestion();
      }
      return true;
    },
  };
}

export function summarizeRounds(schedule, results) {
  const rounds = new Map();
  for (const {round, level} of schedule) {
    if (!rounds.has(round)) rounds.set(round, {round, level, points: 0, total: 0});
    rounds.get(round).total += 1;
  }
  for (const {round, feedback} of results) rounds.get(round).points += feedback.points;
  return [...rounds.values()];
}

export function summarizeTopics(results) {
  const topics = new Map();
  for (const {question, feedback} of results) {
    const {topic} = question;
    if (!topics.has(topic)) topics.set(topic, {topic, points: 0, total: 0});
    topics.get(topic).points += feedback.points;
    topics.get(topic).total += 1;
  }
  return [...topics.values()];
}
