import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('Three frame loop stops before XR setup and restarts with a fresh provider', () => {
  const source = readFileSync(new URL('../engine/three.module.min.js', import.meta.url), 'utf8');
  // The vendored module does not export the animation helper.
  const start = source.indexOf('function Cn(){');
  const end = source.indexOf('function Ln(', start);
  assert.ok(start >= 0 && end > start, 'Recheck the vendored helper after a Three upgrade');
  const loop = runInNewContext(source.slice(start, end) + ';Cn()');
  loop.stop();
  const frames = [];
  loop.setAnimationLoop((time, frame) => frames.push([time, frame]));
  for (let cycle = 0; cycle < 3; cycle++) {
    let next = 0;
    const pending = new Map();
    const canceled = [];
    loop.setContext({
      requestAnimationFrame(callback) {
        const id = next++;
        pending.set(id, callback);
        return id;
      },
      cancelAnimationFrame(id) { canceled.push(id); pending.delete(id); },
    });
    loop.stop();
    loop.start();
    loop.start();
    assert.deepEqual([...pending.keys()], [0]);
    if (cycle !== 1) {
      const first = pending.get(0);
      pending.delete(0);
      first(cycle + 10, cycle);
    }
    loop.stop();
    loop.stop();
    assert.equal(pending.size, 0);
    assert.deepEqual(canceled, [cycle === 1 ? 0 : 1]);
  }
  assert.deepEqual(frames, [[10, 0], [12, 2]]);
});
