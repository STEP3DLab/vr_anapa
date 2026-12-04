import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

const lab = new URL('../', import.meta.url);
const repo = new URL('../', lab);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

test('release manifest verifies the original and published passports separately', async () => {
  const release = JSON.parse(await readFile(new URL('data/release-data.json', lab), 'utf8'));
  assert.deepEqual(release.models.map(({year, revision}) => [year, revision]), [[1986, 'v7'], [1987, 'v23']]);
  for (const entry of release.models) {
    const original = await readFile(new URL(entry.original, repo));
    const published = await readFile(new URL(entry.copy, lab));
    assert.equal(hash(original), entry.sha256, `${entry.year}: original passport`);
    assert.equal(hash(published), entry.copySha256, `${entry.year}: published passport`);
    assert.equal(JSON.parse(published).physicalScaleKnown, false);
  }
});
