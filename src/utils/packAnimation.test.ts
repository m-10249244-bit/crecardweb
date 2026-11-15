import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMATION_STAGE_ORDER,
  calculatePullProgress,
  calculateTearProgress,
  getNextAnimationStage,
  getStageDuration,
  getStageIndex,
  IDLE_HINT_DELAY_MS,
  isCardFlippedToFront,
  isPackVisible,
  isPullComplete,
  isTearComplete,
} from './packAnimation';

test('7-stage animation sequence follows exact ordered progression', () => {
  assert.deepEqual(ANIMATION_STAGE_ORDER, [
    'intro',
    'movement',
    'opening',
    'emergence',
    'flip',
    'reveal',
    'collection',
  ]);

  let stage = getNextAnimationStage('idle');
  assert.equal(stage, 'intro');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'movement');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'opening');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'emergence');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'flip');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'reveal');
  stage = getNextAnimationStage(stage);
  assert.equal(stage, 'collection');
  assert.equal(getNextAnimationStage('collection'), 'collection');
});

test('stage indices and visibility flags behave deterministically', () => {
  assert.equal(getStageIndex('idle'), 0);
  assert.equal(getStageIndex('flip'), 5);
  assert.equal(getStageIndex('collection'), 7);

  assert.equal(isCardFlippedToFront('emergence'), false);
  assert.equal(isCardFlippedToFront('flip'), true);
  assert.equal(isCardFlippedToFront('reveal'), true);

  assert.equal(isPackVisible('intro'), true);
  assert.equal(isPackVisible('emergence'), true);
  assert.equal(isPackVisible('flip'), false);
});

test('reduced-motion shortens stage durations and terminal stages return null', () => {
  const normalFlip = getStageDuration('flip', false);
  const reducedFlip = getStageDuration('flip', true);
  assert.ok(normalFlip !== null && reducedFlip !== null);
  assert.ok(reducedFlip < normalFlip);
  assert.equal(getStageDuration('collection', false), null);
  assert.equal(getStageDuration('idle', false), null);
});

test('interactive tear and pull progress helpers clamp and threshold accurately', () => {
  assert.equal(calculateTearProgress(0, 240), 0);
  assert.equal(isTearComplete(calculateTearProgress(40, 240)), false);
  assert.equal(isTearComplete(calculateTearProgress(140, 240)), true);
  assert.equal(isTearComplete(calculateTearProgress(-140, 240)), true);
  assert.equal(calculateTearProgress(500, 240), 1);

  assert.equal(calculatePullProgress(25, 150), 0);
  assert.equal(isPullComplete(calculatePullProgress(-40, 150)), false);
  assert.equal(isPullComplete(calculatePullProgress(-120, 150)), true);
  assert.equal(calculatePullProgress(-400, 150), 1);
  assert.equal(IDLE_HINT_DELAY_MS, 10000);
});
