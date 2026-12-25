'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const { runCli, removeTempFiles } = require('../lib/runner');

test('output arrives line by line and the exit code is passed on', async () => {
  const seen = [];
  const run = runCli(process.execPath, ['-e', 'console.log("a"); process.stdout.write("b\\nc"); process.exit(3)'], {
    onLine: (l) => seen.push(l),
  });
  const result = await run.promise;
  assert.deepStrictEqual(seen, ['a', 'b', 'c']);
  assert.strictEqual(result.code, 3);
  assert.strictEqual(result.killed, false);
});

test('kill ends the run and reports it', async () => {
  const run = runCli(process.execPath, ['-e', 'console.log("started"); setInterval(() => {}, 1000)'], {
    onLine: () => run.kill(),
  });
  const result = await run.promise;
  assert.strictEqual(result.killed, true);
  assert.strictEqual(result.code, -1);
});

test('a program that cannot start rejects', async () => {
  await assert.rejects(runCli(path.join(os.tmpdir(), 'no-such-lodlite-cli.exe'), [], {}).promise);
});

test('removeTempFiles deletes *.tmp below the folder only', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'lodlite-test-'));
  try {
    await fs.mkdir(path.join(dir, 'a', 'b'), { recursive: true });
    await fs.writeFile(path.join(dir, 'a', 'b', 'x.bto.tmp'), '');
    await fs.writeFile(path.join(dir, 'a', 'keep.bto'), '');
    await removeTempFiles(dir);
    assert.deepStrictEqual(await fs.readdir(path.join(dir, 'a', 'b')), []);
    assert.deepStrictEqual(await fs.readdir(path.join(dir, 'a')), ['b', 'keep.bto']);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
