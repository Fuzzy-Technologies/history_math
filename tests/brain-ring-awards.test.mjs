import test from 'node:test';
import assert from 'node:assert/strict';
import {awardFor, stopwatchDegrees} from '../site/assets/brain-ring-awards.js';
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

test('stopwatch follows elapsed time at one full turn per minute', () => {
  assert.equal(stopwatchDegrees(0), 0);
  assert.equal(stopwatchDegrees(15000), 90);
  assert.equal(stopwatchDegrees(60000), 360);
  assert.equal(stopwatchDegrees(120000), 720);
});
