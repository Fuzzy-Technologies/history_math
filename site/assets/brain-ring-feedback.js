const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺';

export function normalizeShortAnswer(value) {
  return value.normalize('NFC').toLowerCase().trim().replace(/\s+/gu, ' ');
}

function normalizeMath(value) {
  return normalizeShortAnswer(value)
    .replace(/[−‐‑‒–—―]/gu, '-')
    .replace(/[×·⋅]/gu, '*')
    .replace(/÷/gu, '/')
    .replace(/\*\*/gu, '^')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺]+/gu, (digits) => '^' + [...digits].map((digit) => '0123456789n-+'[superscripts.indexOf(digit)]).join(''))
    .replace(/\^\s*\(\s*([+-]?(?:\d+|[a-z]))\s*\)/gu, '^$1')
    .replace(/(\d),(?=\d)/gu, '$1.')
    .replace(/\s*([-+*/^=%()])\s*/gu, '$1');
}

const measurement = /^([+-]?\d+(?:[.,]\d+)?)\s*(.*?)\s*$/u;
const units = {
  speed: /^(?:км\/?(?:ч|час)|километр(?:а|ов)?вчас|km\/?h|kph|kmperhour|kilomet(?:er|re)s?perhour)$/u,
  percent: /^(?:%|процент(?:а|ов)?|percent)$/u,
};

function normalizeQuantity(value, unit) {
  const match = normalizeShortAnswer(value).replace(/[−‐‑‒–—―]/gu, '-').match(measurement);
  if (!match) return null;
  const [, number, suffix] = match;
  const written = suffix.replace(/\s/gu, '');
  if (written && unit !== 'quantity' && !units[unit]?.test(written)) return null;
  return {number: Number(number.replace(',', '.')), suffix: written};
}

export function matchesShortAnswer(value, accepted, input = 'plain') {
  const plain = normalizeShortAnswer(value);
  if (!plain) return false;
  if (accepted.some((answer) => normalizeShortAnswer(answer) === plain)) return true;
  if (input === 'formula') return accepted.some((answer) => normalizeMath(answer) === normalizeMath(value));
  if (input !== 'quantity' && !Object.hasOwn(units, input)) return false;
  const quantity = normalizeQuantity(value, input);
  return quantity !== null && accepted.some((answer) => {
    const key = normalizeQuantity(answer, input);
    return key?.number === quantity.number
      && (input !== 'quantity' || !quantity.suffix || quantity.suffix === key.suffix);
  });
}

function explanationKey(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[«»“”"'!?.,;:\s]+/gu, '');
}

export function distinctExplanations(question) {
  const prior = [explanationKey(question.answer_text)];
  return [question.digest, question.author_explanation, question.author_note?.text].filter((text) => {
    if (!text?.trim()) return false;
    const key = explanationKey(text);
    if (!key || prior.some((shown) => shown === key || (key.length >= 35 && shown.includes(key)))) return false;
    prior.push(key);
    return true;
  });
}

export function getBrainRingFeedback(messages, question, outcome) {
  if (!Object.hasOwn(messages, outcome)) throw new RangeError(`Unknown Brain Ring outcome: ${outcome}`);
  const result = messages[outcome];
  return {
    message: result.message,
    points: result.points,
    answer: result.show_answer ? question.answer_text : null,
    explanations: distinctExplanations(question),
    links: question.links,
  };
}
