import test from 'node:test';
import assert from 'node:assert/strict';
import {awardFor, clockDisplay, recipientName, socialShareLinks} from '../site/assets/brain-ring-awards.js';
import {summarizeRounds, summarizeTopics} from '../site/assets/brain-ring-game.js';

test('four ranks use score ratios and the strong topic needs at least two correct answers', () => {
  const oneCorrect = [{topic:'history', points:1, total:1}];
  assert.deepEqual(awardFor(0, 6, []), {rank:'player', topic:null});
  assert.deepEqual(awardFor(3, 6, oneCorrect), {rank:'solver', topic:null});
  assert.deepEqual(awardFor(14, 18, [
    {topic:'geometry', points:3, total:5},
    {topic:'history', points:3, total:4},
  ]), {rank:'expert', topic:'history'});
  assert.deepEqual(awardFor(6, 6, [{topic:'arithmetic', points:3, total:3}]), {rank:'master', topic:'arithmetic'});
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
