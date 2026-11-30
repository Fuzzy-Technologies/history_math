import test from 'node:test';
import assert from 'node:assert/strict';
import {awardFor, clockDisplay, recipientName, socialShareLinks} from '../site/assets/brain-ring-awards.js';
import {summarizeRounds, summarizeTopics} from '../site/assets/brain-ring-game.js';

test('the encouragement card and six ranks cover all scores in one, two, and three rounds', () => {
  const scales = [
    [6, [
      [0, 0, 'retry'], [1, 1, 'player'], [2, 2, 'puzzler'], [3, 3, 'inventor'],
      [4, 4, 'erudite'], [5, 5, 'expert'], [6, 6, 'master'],
    ]],
    [12, [
      [0, 2, 'retry'], [3, 3, 'player'], [4, 5, 'puzzler'], [6, 7, 'inventor'],
      [8, 9, 'erudite'], [10, 11, 'expert'], [12, 12, 'master'],
    ]],
    [18, [
      [0, 4, 'retry'], [5, 5, 'player'], [6, 8, 'puzzler'], [9, 11, 'inventor'],
      [12, 14, 'erudite'], [15, 17, 'expert'], [18, 18, 'master'],
    ]],
  ];
  for (const [total, ranges] of scales) {
    for (const [from, to, rank] of ranges) {
      for (let points = from; points <= to; points++) {
        assert.deepEqual(awardFor(points, total, []), {rank, topic: null, illustrationTopic: null}, `${points}/${total}`);
      }
    }
  }
});

test('encouragement scores yield only the encouragement card even for a perfect topic', () => {
  for (const [points, total] of [[2, 12], [4, 18]]) {
    const topics = [{topic: 'history', points, total: points}];
    assert.deepEqual(awardFor(points, total, topics), {
      rank: 'retry', topic: null, illustrationTopic: null,
    });
    assert.deepEqual(awardFor(points + 1, total, topics), {
      rank: 'player', topic: 'history', illustrationTopic: 'history',
    });
  }
});

test('a topic distinction requires two correct answers and at least 75 percent accuracy', () => {
  assert.deepEqual(awardFor(3, 6, [{topic:'history', points:1, total:1}]),
    {rank:'inventor', topic:null, illustrationTopic:'history'});
  assert.deepEqual(awardFor(14, 18, [
    {topic:'geometry', points:3, total:5},
    {topic:'history', points:3, total:4},
  ]), {rank:'erudite', topic:'history', illustrationTopic:'history'});
  assert.deepEqual(awardFor(6, 6, [{topic:'arithmetic', points:3, total:3}]),
    {rank:'master', topic:'arithmetic', illustrationTopic:'arithmetic'});
  assert.deepEqual(awardFor(6, 6, ['geometry', 'history', 'algebra', 'logic', 'arithmetic', 'language']
    .map(topic => ({topic, points:1, total:1}))), {rank:'master', topic:null, illustrationTopic:'geometry'});
});

test('rounds and topics sum independently and retain zero-point rounds', () => {
  const schedule = [
    {round:1, level:'beginner'}, {round:1, level:'beginner'}, {round:2, level:'intermediate'},
  ];
  const results = [
    {round:1, feedback:{points:1}, question:{topic:'history'}},
    {round:2, feedback:{points:0}, question:{topic:'geometry'}},
  ];
  assert.deepEqual(summarizeRounds(schedule, results), [
    {round:1, level:'beginner', points:1, total:2}, {round:2, level:'intermediate', points:0, total:1},
  ]);
  assert.deepEqual(summarizeTopics(results), [
    {topic:'history', points:1, total:1}, {topic:'geometry', points:0, total:1},
  ]);
});

test('the dial and the countdown share the same rounded second', () => {
  assert.deepEqual(clockDisplay(75000), {seconds:75, angle:90, text:'1:15'});
  assert.deepEqual(clockDisplay(59300), {seconds:60, angle:0, text:'1:00'});
  assert.deepEqual(clockDisplay(14400), {seconds:15, angle:90, text:'0:15'});
  assert.deepEqual(clockDisplay(0), {seconds:0, angle:0, text:'0:00'});
});

test('recipient names reject markup and social URLs delimit text and link parameters', () => {
  assert.equal(recipientName('  Тим\u202eур  Иванов  '), 'Тимур Иванов');
  assert.equal(recipientName('A'.repeat(65)).length, 60);
  assert.equal(recipientName('Tim & Alina'), 'Tim & Alina');
  assert.equal(recipientName('<script>alert(111);</script>'), null);
  assert.equal(recipientName('<b>Tim</b> & Alina'), null);
  const url = 'https://history-math.org/ru/brain-ring/';
  const text = 'Брейн-ринг & 4/6';
  const [telegram, vk, whatsapp, facebook] = socialShareLinks(url, text).map(({href}) => new URL(href));
  assert.equal(telegram.searchParams.get('text'), text);
  assert.equal(vk.searchParams.get('url'), url);
  assert.equal(whatsapp.searchParams.get('text'), text + '\n' + url);
  assert.equal(facebook.searchParams.get('u'), url);
});
