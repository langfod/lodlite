'use strict';
// Runs lodlite_cli and hands its output over line by line.

const { spawn } = require('child_process');
const fs = require('fs/promises');
const path = require('path');

// Resolves with { code, killed, lines, seconds }; rejects when the program cannot be started.
// The returned kill() ends the run early (the cache stays consistent: the next run finishes it).
function runCli(cli, args, { cwd, onLine }) {
  let child;
  let killed = false;
  const lines = [];
  const started = Date.now();

  const promise = new Promise((resolve, reject) => {
    child = spawn(cli, args, { cwd, windowsHide: true });
    const pending = { out: '', err: '' };
    const feed = (key, chunk) => {
      const parts = (pending[key] + chunk).split('\n');
      pending[key] = parts.pop();
      for (const raw of parts) {
        const line = raw.replace(/\r$/, '');
        if (line !== '') {
          lines.push(line);
          onLine?.(line);
        }
      }
    };
    child.stdout.setEncoding('utf8').on('data', (chunk) => feed('out', chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk) => feed('err', chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      for (const rest of [pending.out, pending.err]) {
        if (rest.trim() !== '') {
          lines.push(rest.trimEnd());
          onLine?.(rest.trimEnd());
        }
      }
      resolve({ code: killed ? -1 : code, killed, lines, seconds: (Date.now() - started) / 1000 });
    });
  });

  return {
    promise,
    kill: () => {
      killed = true;
      child?.kill();
    },
  };
}

async function writeLog(file, cli, args, result) {
  const quoted = [cli, ...args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  const outcome = result.killed ? 'skipped by the user' : `exit ${result.code}`;
  const text =
    `lodlite ${new Date().toISOString()}: ${quoted}\n` +
    result.lines.join('\n') +
    `\n${outcome} after ${result.seconds.toFixed(1)} s\n`;
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text, 'utf8');
}

// A killed or failed build can leave *.tmp files in the output folder; the CLI never reads them.
async function removeTempFiles(dir) {
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch (err) {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.name.toLowerCase().endsWith('.tmp')) {
        await fs.unlink(full).catch(() => undefined);
      }
    }
  }
}

module.exports = { runCli, writeLog, removeTempFiles };
