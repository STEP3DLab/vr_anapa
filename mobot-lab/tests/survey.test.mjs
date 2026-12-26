import test from 'node:test';
import assert from 'node:assert/strict';
import {Survey, marks, YARD_LIMIT} from '../survey.js';
import {trainingDose} from '../console44.js';

const meter = run => trainingDose(run.forward, run.left);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);

function start() {
  const run = new Survey();
  run.on = true;
  return run;
}

test('Turning in place changes the heading without moving the radiation sensor', () => {
  const run = start();
  run.travel(0.7);
  const reading = meter(run);
  run.rotate(Math.PI / 2);
  assert.equal(meter(run), reading);
  run.travel(0.5);
  near(run.forward, 0.7);
  near(run.left, 0.5);
});

test('Stop takes precedence over advance on the final steering frame', () => {
  const run = start();
  run.rotate(-0.2);
  assert.equal(run.action, 'align');
  run.turning = true;
  run.steer(0.11);
  assert.ok(Math.abs(run.error) < 0.035);
  assert.equal(run.action, 'stop');
  run.turning = false;
  assert.equal(run.steer(1), false);
  assert.equal(run.forward, 0);
});

test('Recording requires an active run at the current mark and cannot double-count', () => {
  const run = start();
  assert.equal(run.record(99), false);
  run.travel(3);
  assert.equal(run.action, 'record');
  assert.equal(run.travel(1), 0);
  assert.ok(run.record(meter(run)));
  assert.equal(run.record(99), false);
  assert.deepEqual(run.log, [137]);
  run.on = false;
  run.reset();
  run.travel(1.1);
  assert.equal(run.record(99), false);
});

test('A reverse pass through a checkpoint stops at the near edge', () => {
  const run = start();
  run.rotate(Math.PI);
  near(run.travel(-3), -0.985);
  assert.equal(run.action, 'record');
});

test('A parallel pass outside the radius does not count as arrival', () => {
  const run = start();
  run.rotate(Math.PI / 2);
  run.travel(0.12);
  run.rotate(-Math.PI / 2);
  near(run.travel(1.5), 1.5);
  assert.equal(run.arrived, false);
});

test('Free driving clips signed track travel at the yard boundary', () => {
  const run = new Survey();
  near(run.travel(-8), -YARD_LIMIT);
  assert.ok(run.limit);
  near(run.travel(-1), 0);
  near(run.travel(0.3), 0.3);
  assert.equal(run.limit, false);
  run.rotate(Math.PI / 2);
  near(run.travel(5), YARD_LIMIT);
});

for (const increment of [0.0055, 0.0792, 4]) {
  test('Complete run with step ' + increment + ' retains identical readings and resets', () => {
    const run = start();
    assert.equal(meter(run), 14);
    for (const mark of marks) {
      assert.equal(run.goal, mark);
      run.turning = true;
      for (let i = 0; i < 300 && run.turning; i++) run.steer(1 / 60);
      assert.equal(run.action, 'advance');
      for (let i = 0; i < 500 && !run.arrived; i++) {
        run.travel(increment);
        run.observe(meter(run));
      }
      assert.equal(run.action, 'record');
      assert.ok(run.record(meter(run)));
    }
    assert.equal(run.action, 'restart');
    assert.deepEqual(run.log, [137, 80, 15]);
    assert.equal(run.travel(1), 0);
    run.observe(199);
    assert.equal(run.peak, 137);
    run.reset();
    assert.deepEqual(run, start());
  });
}
