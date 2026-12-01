import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parse} from 'yaml';
import {
  answerTimes, assignPair, createGame, defaultAnswerTime, hasAnswer, initialOrder, levels, makeSchedule, moveItem,
} from '../site/assets/brain-ring-game.js';

const read = (name) => parse(readFileSync(new URL(`../site/_data/brain_ring/${name}.yaml`, import.meta.url), 'utf8'));
const pilot = read('pilot');
const ids = new Set(Object.values(pilot.levels).flat());
const banks = ['ru', 'en'].map(read);
const active = (questions) => questions.filter((question) => ids.has(question.source_id));


function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function key(question) {
  const answer = question.answer;
  switch (question.format) {
    case 'short_input': return answer.accepted[0];
    case 'single_choice':
    case 'multiple_choice': return answer.correct;
    case 'matching': return answer.pairs;
    case 'ordering': return answer.order;
  }
}

test('skipping records one mistake and each new timed question starts at the chosen limit', () => {
  for (const bank of banks) {
    for (const answerTime of answerTimes) {
      let now = 0;
      const game = createGame(bank, pilot, {mode: 'timed', difficulty: 'beginner', rounds: 1, answerTime},
        {clock: () => now, random: seeded(31)});
      const {question} = game.state();
      assert.equal(game.state().timeLeft, answerTime * 1000);
      now += 250;
      assert.ok(game.skip());
      const skipped = game.state();
      assert.equal(skipped.last.attempt, null);
      assert.equal(skipped.last.outcome, 'incorrect');
      assert.equal(skipped.last.feedback.answer, question.answer_text);
      assert.equal(skipped.points, 0);
      assert.equal(skipped.mistakes.length, 1);
      assert.equal(game.skip(), false);
      now += 15000;
      assert.ok(game.advance());
      assert.equal(game.state().timeLeft, answerTime * 1000);
      now += 100;
      assert.ok(game.submit(key(game.state().question)));
      assert.ok(game.advance());
      assert.equal(game.state().timeLeft, answerTime * 1000);
      assert.equal(game.state().points, 1);
    }
  }
  const game = createGame(banks[0], pilot, {mode: 'practice', difficulty: 'beginner', rounds: 1});
  assert.ok(game.skip());
  assert.equal(game.state().mistakes.length, 1);
  assert.equal(game.state().last.outcome, 'incorrect');
  assert.equal(game.state().timeLeft, null);
});

test('a timed round break has its own countdown and expires into one fresh question', () => {
  for (const answerTime of answerTimes) {
    let now = 0;
    const limit = answerTime * 1000;
    const game = createGame(banks[0], pilot, {mode: 'timed', rounds: 2, difficulty: 'progressive', answerTime},
      {clock: () => now, random: seeded(31), debug: true});
    for (let index = 0; index < pilot.questions_per_round; index += 1) {
      now += 250;
      assert.ok(game.debugAnswer(index < 3));
      if (game.state().nextStartsRound) now += limit * 2;
      assert.ok(game.advance());
    }
    const breakState = game.state();
    assert.equal(breakState.phase, 'intermission');
    assert.equal(breakState.round, 1);
    assert.equal(breakState.rounds[0].points, 3);
    assert.equal(breakState.timeLeft, limit);
    assert.equal(breakState.mistakes.length, 3);

    now += limit - 1;
    assert.equal(game.expire(), false);
    assert.equal(game.state().timeLeft, 1);
    now += 1;
    assert.equal(game.submit(key(breakState.question)), false);
    assert.equal(game.skip(), false);
    assert.equal(game.debugAnswer(true), false);
    assert.equal(game.state().phase, 'intermission');
    assert.ok(game.expire());
    assert.equal(game.expire(), false);
    assert.equal(game.advance(), false);
    const next = game.state();
    assert.equal(next.phase, 'answer');
    assert.equal(next.round, 2);
    assert.equal(next.position, 1);
    assert.equal(next.timeLeft, limit);
    assert.equal(next.points, breakState.points);
    assert.deepEqual(next.mistakes, breakState.mistakes);
  }
});

test('both pilot banks have five automatically scored formats and a full pool for each difficulty', () => {
  const formats = ['matching', 'multiple_choice', 'ordering', 'short_input', 'single_choice'];
  assert.equal(ids.size, Object.values(pilot.levels).flat().length);
  for (const bank of banks) {
    const picked = active(bank.questions);
    const token = /^(?:[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*|[+−–-]?\d+(?:[.,/]\d+)?)$/u;
    for (const q of picked.filter(({format}) => format === 'short_input')) {
      assert.ok(['quantity', 'speed', 'percent'].includes(q.answer.input)
        || q.answer.accepted.some((value) => token.test(value.trim())), q.id);
      assert.notEqual(q.answer.input, 'formula', q.id);
    }
    for (const level of levels) {
      assert.ok(picked.filter((question) => question.difficulty === level).length >= 3 * pilot.questions_per_round);
    }
    assert.deepEqual([...new Set(picked.map((question) => question.format))].sort(), formats);
    assert.ok(picked.every((question) => hasAnswer(question, key(question))));
  }
  for (const level of levels) {
    assert.ok(pilot.levels[level].length >= 3 * pilot.questions_per_round);
  }
});

test('each playable source question scores through the game with its saved answer key', () => {
  for (const bank of banks) {
    for (const question of active(bank.questions)) {
      assert.ok(pilot.levels[question.difficulty].includes(question.source_id), question.id);
      const fixture = {questions_per_round: 1, levels: {[question.difficulty]: [question.source_id]}};
      const options = {mode: 'practice', rounds: 1, difficulty: question.difficulty};
      const game = createGame(bank, fixture, options);
      assert.equal(game.submit(key(question)), true, question.id);
      assert.equal(game.state().last.outcome, 'correct', question.id);
      assert.equal(game.state().points, 1, question.id);
    }
  }
});

test('conditional distractors keep their original yes or no answer key', () => {
  for (const bank of banks) {
    for (const question of active(bank.questions)) {
      const {options, correct} = question.answer;
      const distractors = options?.filter(({id}) => id.startsWith('condition-'));
      if (!distractors?.length) continue;
      assert.ok(options.some(({text}) => /^(Да|Yes)$/.test(text)), question.id);
      assert.ok(options.some(({text}) => /^(Нет|No)$/.test(text)), question.id);
      assert.ok(distractors.every(({id}) => id !== correct), question.id);
      for (const {id} of distractors) {
        const fixture = {questions_per_round: 1, levels: {[question.difficulty]: [question.source_id]}};
        const game = createGame(bank, fixture, {mode: 'practice', rounds: 1, difficulty: question.difficulty});
        assert.ok(game.submit(id));
        assert.equal(game.state().last.outcome, 'incorrect', question.id);
      }
    }
  }
});

test('the Plato and Luzin stories are playable in both languages', () => {
  const plato = 'br-2025-04-26-q01';
  const luzin = 'br-2026-02-28-q03';
  assert.ok(pilot.levels.intermediate.includes(plato));
  assert.ok(pilot.levels.expert.includes(luzin));
  for (const bank of banks) {
    const questions = active(bank.questions);
    const silentTeacher = questions.find(({source_id}) => source_id === plato);
    const continuum = questions.find(({source_id}) => source_id === luzin);
    assert.match(silentTeacher.prompt, /по преданию|according to tradition/i);
    assert.deepEqual(silentTeacher.links, []);
    assert.match(continuum.digest, /Виленкин|Vilenkin/);
    assert.match(continuum.digest, /2005, (?:с|p)\. 86/);
  }
});

test('the schedule rotates difficulty, balances topics and formats, and varies between games', () => {
  for (const bank of banks) {
    const options = {difficulty: 'progressive', rounds: 3};
    const schedule = makeSchedule(bank.questions, pilot, options, seeded(1));
    assert.notDeepEqual(schedule, makeSchedule(bank.questions, pilot, options, seeded(22)));
    for (const [index, level] of levels.entries()) {
      const round = schedule.filter((entry) => entry.round === index + 1);
      assert.equal(round.length, 6);
      assert.ok(round.every((entry) => entry.level === level));
      assert.ok(new Set(round.map(({question}) => question.topic)).size >= 3);
      assert.ok(new Set(round.map(({question}) => question.format)).size >= 2);
    }
    assert.equal(new Set(schedule.map(({question}) => question.source_id)).size, schedule.length);
  }
});

test('full games complete in both languages and modes for every round count and difficulty', () => {
  for (const bank of banks) {
    for (const mode of ['timed', 'practice']) {
      for (const difficulty of ['progressive', ...levels]) {
        for (const rounds of [1, 2, 3]) {
          let elapsed = 0;
          const seen = new Set();
          const game = createGame(bank, pilot, {mode, difficulty, rounds}, {
            clock: () => elapsed,
            random: seeded(5071),
          });
          const total = rounds * 6;
          for (let n = 0; n < total; n += 1) {
            const {question, timeLeft, level, phase} = game.state();
            assert.equal(phase, 'answer');
            assert.equal(level, difficulty === 'progressive' ? levels[Math.floor(n / 6)] : difficulty);
            assert.ok(!seen.has(question.source_id));
            seen.add(question.source_id);
            assert.equal(game.advance(), false);
            if (mode === 'timed') {
              assert.equal(timeLeft, defaultAnswerTime * 1000);
            } else {
              assert.equal(timeLeft, null);
              elapsed += 300000;
              assert.equal(game.expire(), false);
            }

            if (mode === 'timed' && n === 0) {
              elapsed += timeLeft;
              assert.equal(game.submit(key(question)), false);
              assert.equal(game.state().last.outcome, 'timeout');
              assert.equal(game.state().last.feedback.answer, question.answer_text);
            } else {
              assert.equal(game.submit(key(question)), true);
              assert.equal(game.submit(key(question)), false);
              assert.equal(game.state().last.feedback.points, 1);
            }

            assert.equal(game.state().timeLeft, null);
            assert.equal(game.state().index, n);
            assert.equal(game.advance(), true);
            if ((n + 1) % pilot.questions_per_round === 0 && n + 1 < total) {
              const pause = game.state();
              assert.equal(pause.phase, 'intermission');
              assert.equal(pause.index, n);
              if (mode === 'practice') {
                assert.equal(pause.timeLeft, null);
                elapsed += 300000;
                assert.equal(game.expire(), false);
                assert.equal(game.state().phase, 'intermission');
              }
              assert.ok(game.advance());
            }
          }
          const result = game.state();
          assert.equal(result.phase, 'complete');
          assert.equal(result.points, total - (mode === 'timed' ? 1 : 0));
          assert.equal(result.mistakes.length, mode === 'timed' ? 1 : 0);
          assert.equal(game.advance(), false);
        }
      }
    }
  }
});

test('incomplete answers do not use the attempt, and mistakes keep the submitted answer', () => {
  for (const bank of banks) {
    const game = createGame(bank, pilot, {mode: 'practice', difficulty: 'intermediate', rounds: 1}, {
      random: seeded(12),
    });

    while (game.state().phase !== 'complete') {
      const {question} = game.state();
      const answer = question.answer;
      assert.equal(game.submit(''), false);
      if (question.format === 'matching') {
        const [first, second] = answer.left;
        const pairs = {...answer.pairs, [first.id]:answer.pairs[second.id], [second.id]:answer.pairs[first.id]};
        assert.equal(game.submit(pairs), true);
        assert.deepEqual(game.state().last.attempt, pairs);
      } else if (question.format === 'short_input') {
        assert.equal(game.submit('unmatched input'), true);
      } else if (question.format === 'ordering') {
        assert.equal(game.submit(moveItem(answer.order, 0, 1)), true);
      } else if (question.format === 'single_choice') {
        game.submit(answer.options.find(({id}) => id !== answer.correct).id);
      } else {
        game.submit([answer.options.find(({id}) => !answer.correct.includes(id)).id]);
      }
      assert.equal(game.state().last.outcome, 'incorrect');
      assert.equal(game.state().last.feedback.points, 0);
      assert.equal(game.state().last.feedback.answer, question.answer_text);
      assert.equal(game.advance(), true);
    }

    assert.equal(game.state().mistakes.length, 6);
    assert.equal(game.state().points, 0);
  }
});

test('tapping pairs and moving order items preserves unique choices', () => {
  assert.deepEqual(assignPair({a: '1'}, 'b', '1'), {b: '1'});
  assert.deepEqual(assignPair({b: '1'}, 'b', '1'), {});
  assert.deepEqual(assignPair({b: '1'}, 'a', '2'), {a: '2', b: '1'});
  const items = [{id: 'a'}, {id: 'b'}, {id: 'c'}];
  assert.notDeepEqual(initialOrder(items, ['a','b','c'], () => .999), ['a','b','c']);
  assert.deepEqual(moveItem(['a','b','c'], 1, -1), ['b','a','c']);
  assert.deepEqual(moveItem(['a','b','c'], 0, -1), ['a','b','c']);
});

test('the review shortcuts use one attempt and are absent from a normal game', () => {
  const options = {mode: 'timed', difficulty: 'beginner', rounds: 1};
  let elapsed = 0;
  const clock = () => elapsed;
  assert.equal(createGame(banks[0], pilot, options, {clock}).debugAnswer, undefined);
  const game = createGame(banks[0], pilot, options, {clock, debug: true});
  elapsed = 1600;
  assert.equal(game.debugAnswer(true), true);
  assert.equal(game.state().last.feedback.points, 1);
  assert.equal(game.state().last.timeLeft, game.state().timeLimit - elapsed);
  assert.equal(game.debugAnswer(true), false);
  game.advance();
  assert.equal(game.debugAnswer(false), true);
  assert.equal(game.state().mistakes.length, 1);
  game.advance();
  elapsed += game.state().timeLimit;
  assert.equal(game.debugAnswer(true), false);
  assert.equal(game.state().last.outcome, 'timeout');
});
