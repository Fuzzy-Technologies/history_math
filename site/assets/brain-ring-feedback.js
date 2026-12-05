const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺';

export function normalizeShortAnswer(value) {
  const text = value.normalize('NFC').toLowerCase().trim()
    .replaceAll('ё', 'е')
    .replace(/[’‘]/gu, "'")
    .replace(/[«»“”„]/gu, '"')
    .replace(/[−‐‑‒–—―]/gu, '-')
    .replace(/\s+/gu, ' ');
  if (/^[+-]?\d{1,3}(?: \d{3})+$/u.test(text)) return text.replaceAll(' ', '');
  return text.replace(/(?<=\p{L}{2})\.$/u, '');
}

function normalizeMath(value) {
  return normalizeShortAnswer(value)
    .replace(/[×·⋅]/gu, '*')
    .replace(/÷/gu, '/')
    .replace(/\*\*/gu, '^')
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁻⁺]+/gu, (digits) => '^' + [...digits].map((digit) => '0123456789n-+'[superscripts.indexOf(digit)]).join(''))
    .replace(/\^\s*\(\s*([+-]?(?:\d+|[a-z]))\s*\)/gu, '^$1')
    .replace(/(\d),(?=\d)/gu, '$1.')
    .replace(/\s*([-+*/^=%()])\s*/gu, '$1');
}

const measurement = /^([+-]?(?:\d{1,3}(?: \d{3})+|\d+)(?:[.,]\d+)?)\s*(.*?)\s*$/u;
const units = {
  speed: /^(?:км\/?(?:ч|час)|кмвчас|километр(?:а|ов)?вчас|km\/?h|kph|kmperhour|kilomet(?:er|re)s?perhour)$/u,
  percent: /^(?:%|процент(?:а|ов)?|percent)$/u,
  kilometres: /^(?:км|километр(?:а|ов)?|km|kilomet(?:er|re)s?)$/u,
  metres: /^(?:м|метр(?:а|ов)?|m|met(?:er|re)s?)$/u,
  centimetres: /^(?:см|сантиметр(?:а|ов)?|cm|centimet(?:er|re)s?)$/u,
  millimetres: /^(?:мм|миллиметр(?:а|ов)?|mm|millimet(?:er|re)s?)$/u,
  kilograms: /^(?:кг|килограмм(?:а|ов)?|kg|kilograms?)$/u,
  grams: /^(?:г|грамм(?:а|ов)?|g|grams?)$/u,
  hours: /^(?:ч|час(?:а|ов)?|h|hrs?|hours?)$/u,
  minutes: /^(?:мин|минут(?:а|ы)?|mins?|minutes?)$/u,
  years: /^(?:года?|лет|yrs?|years?(?:old)?)$/u,
  degrees: /^(?:°|град|градус(?:а|ов)?|deg|degrees?)$/u,
};

function normalizeQuantity(value, unit) {
  const match = normalizeShortAnswer(value).match(measurement);
  if (!match) return null;
  const [, number, suffix] = match;
  const written = suffix.replace(/\s/gu, '').replace(/\.$/u, '');
  const canonical = Object.keys(units).find((key) => units[key].test(written)) ?? written;
  if (canonical && unit !== 'quantity' && canonical !== unit) return null;
  const [integer, decimal = ''] = number.replace(/^\+/u, '').replaceAll(' ', '').replace(',', '.').split('.');
  const digits = integer.replace(/^(-?)0+(?=\d)/u, '$1');
  const fraction = decimal.replace(/0+$/u, '');
  const exact = fraction ? `${digits}.${fraction}` : digits.replace(/^-0$/u, '0');
  return {number: exact, suffix: canonical};
}

function fractionParts(value) {
  const match = value.normalize('NFKC').trim().match(/^([+-]?\d+)\s*[/⁄∕]\s*([+-]?\d+)$/u);
  if (!match || BigInt(match[2]) === 0n) return null;
  return [BigInt(match[1]), BigInt(match[2])];
}

function exactDecimal(value) {
  const quantity = normalizeQuantity(value, 'quantity');
  return quantity && !quantity.suffix ? quantity.number : null;
}

function digitSequenceKey(value) {
  if (!/^\d+(?:[ ,;/-]+\d+)*$/u.test(value)) return null;
  return value.replace(/[ ,;/-]+/gu, '');
}

function integerPairKey(value) {
  const match = value.trim().toLowerCase().match(/^(-?\d+)(?:\s*[,;]\s*|\s+(?:(?:и|and)\s+)?)(-?\d+)$/u);
  if (match) return match.slice(1).sort().join(';');
  // Preserve explicitly listed alternatives such as the coin denominations written as a sum.
  return normalizeShortAnswer(value).replace(/\s*\+\s*/gu, '+');
}

function wordTokens(value) {
  if (/[^\p{L}\p{M}\p{P}\s]/u.test(value)) return [];
  return value.replace(/(?<=\p{L})'(?=\p{L})/gu, '').match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];
}

function wordKey(value, unordered) {
  const words = wordTokens(value);
  if (unordered) words.sort();
  return words.join(' ');
}

function separatedSpellingWords(value) {
  const words = wordTokens(value);
  return ['a', 'an', 'the'].includes(words[0]) ? words.slice(1) : words;
}

function spellingWords(value) {
  const text = value.replace(/^(?:an?|the) /u, '').replace(/[.!?]+$/u, '');
  return /^\p{L}[\p{L}\p{M}]*(?:[ '-]\p{L}[\p{L}\p{M}]*)*$/u.test(text) ? text.split(' ') : [];
}

function oneTypo(value, expected) {
  if (expected.length < 6 || Math.abs(value.length - expected.length) > 1) return false;
  let index = 0;
  while (index < value.length && value[index] === expected[index]) index++;
  if (value.length < expected.length) return value.slice(index) === expected.slice(index + 1);
  if (value.length > expected.length) return value.slice(index + 1) === expected.slice(index);
  return value.slice(index + 1) === expected.slice(index + 1)
    || (value[index] === expected[index + 1] && value[index + 1] === expected[index]
      && value.slice(index + 2) === expected.slice(index + 2));
}

function matchesSpelling(plain, accepted, tokenize) {
  const words = tokenize(plain);
  if (!words.length) return false;
  return accepted.some((answer) => {
    const key = tokenize(normalizeShortAnswer(answer));
    if (key.length !== words.length) return false;
    const index = key.findIndex((word, position) => word !== words[position]);
    return index === -1 || (oneTypo(words[index], key[index])
      && key.slice(index + 1).every((word, offset) => word === words[index + 1 + offset]));
  });
}

export function matchesShortAnswer(value, accepted, input = 'plain') {
  const plain = normalizeShortAnswer(value);
  if (!plain) return false;
  if (accepted.some((answer) => normalizeShortAnswer(answer) === plain)) return true;
  if (input === 'digit_sequence') {
    const key = digitSequenceKey(plain);
    return key !== null && accepted.some((answer) => digitSequenceKey(normalizeShortAnswer(answer)) === key);
  }
  if (input === 'unordered_integer_pair') {
    const key = integerPairKey(value);
    return accepted.some((answer) => integerPairKey(answer) === key);
  }
  if (input === 'words' || input === 'unordered_words') {
    const unordered = input === 'unordered_words';
    const key = wordKey(plain, unordered);
    return Boolean(key) && accepted.some((answer) => wordKey(normalizeShortAnswer(answer), unordered) === key);
  }
  if (input === 'spelling') {
    return matchesSpelling(plain, accepted, spellingWords) || matchesSpelling(plain, accepted, separatedSpellingWords);
  }
  if (input === 'formula') return accepted.some((answer) => normalizeMath(answer) === normalizeMath(value));
  if (input === 'fraction') {
    const fraction = fractionParts(value);
    if (fraction === null) {
      const decimal = exactDecimal(value);
      return decimal !== null && accepted.some((answer) => exactDecimal(answer) === decimal);
    }
    return accepted.some((answer) => {
      const key = fractionParts(answer);
      return key !== null && fraction[0] * key[1] === key[0] * fraction[1];
    });
  }
  if (input !== 'quantity' && !Object.hasOwn(units, input)) return false;
  const quantity = normalizeQuantity(value, input);
  if (!quantity) return false;
  const keys = accepted.map((answer) => normalizeQuantity(answer, input)).filter(Boolean);
  const primaryUnit = keys.find((key) => key.suffix)?.suffix;
  return keys.some((key) => key.number === quantity.number && (quantity.suffix
    ? quantity.suffix === key.suffix
    : !key.suffix || key.suffix === primaryUnit));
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
