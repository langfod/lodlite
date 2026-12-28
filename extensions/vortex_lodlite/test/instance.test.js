'use strict';
const test = require('node:test');
const assert = require('node:assert');

const inst = require('../lib/instance');

test('plugins.txt keeps the load order and enabled markers, loadorder.txt only the names', () => {
  const text = '# header\r\n*Skyrim.esm\r\n*Update.esm\r\nDisabled.esp\r\n*Mod.esl\r\n';
  const files = inst.pluginFiles(text);
  assert.strictEqual(files.plugins, '*Skyrim.esm\r\n*Update.esm\r\nDisabled.esp\r\n*Mod.esl\r\n');
  assert.strictEqual(files.loadorder, 'Skyrim.esm\r\nUpdate.esm\r\nDisabled.esp\r\nMod.esl\r\n');
});

test('modlist.txt lists the highest priority first, only + lines are mods', () => {
  const lines = inst.modlistText(['low', 'mid', 'high']).split('\r\n');
  assert.deepStrictEqual(lines.filter((l) => l.startsWith('+')), ['+high', '+mid', '+low']);
});

test('output mod ids are per profile and never inputs', () => {
  const id = inst.outputModId('Main: test');
  assert.strictEqual(id, 'lodlite - Output (Main_ test)');
  assert.ok(inst.isOutputModId(id));
  assert.ok(!inst.isOutputModId('Some LOD mod'));
});

test('ModOrganizer.ini lists the tools as customExecutables with forward slashes', () => {
  const ini = inst.instanceIni('C:\\Games\\Skyrim', ['C:\\Tools\\TexGen.exe', undefined, '']);
  assert.match(ini, /gamePath=C:\/Games\/Skyrim/);
  assert.match(ini, /^1\\binary=C:\/Tools\/TexGen\.exe$/m);
  assert.match(ini, /size=1/);
});

test('game folder follows the store', () => {
  assert.strictEqual(inst.gameFolderName('gog'), 'Skyrim Special Edition GOG');
  assert.strictEqual(inst.gameFolderName(undefined), 'Skyrim Special Edition');
});

test('command line: always the paths, optional flags only when set', () => {
  const base = {
    instanceDir: 'i', profileName: 'p', outDir: 'o', modsDir: 'm', overwriteDir: 'w', profileDir: 'pd',
    gameDir: 'g', dataDir: 'd', cacheDir: 'c',
  };
  const plain = inst.buildArgs(base);
  assert.deepStrictEqual(plain.slice(0, 4), ['world', '--instance', 'i', '--profile']);
  assert.ok(!plain.includes('--force') && !plain.includes('--skyrim-ini') && !plain.includes('--terrain-vertex-colors'));
  const full = inst.buildArgs({ ...base, skyrimIni: 's.ini', terrainVertexColors: false, mapLod32: true, excludeWorlds: ['A', 'B'], force: true });
  assert.deepStrictEqual(full.slice(-10), [
    '--skyrim-ini', 's.ini', '--terrain-vertex-colors', '0', '--map-lod32', '1', '--exclude-worlds', 'A,B', '--force', '1',
  ]);
  assert.ok(!plain.includes('--map-lod32') && !plain.includes('--exclude-worlds'));
  assert.ok(!inst.buildArgs({ ...base, excludeWorlds: [] }).includes('--exclude-worlds'));
});

test('progress follows the CLI output', () => {
  const p = new inst.Progress();
  assert.strictEqual(p.label('x'), 'Reading the load order...');
  p.feed('worlds with LOD (same plugins and LODSettings as the last run): 4: Tamriel, Solstheim, A, B');
  assert.strictEqual(p.total, 4);
  p.feed('Tamriel: up to date, same inputs as the last build (--force 1 builds anyway); 0.1 s');
  assert.strictEqual(p.percent(), 25);
  p.feed('--- Solstheim (inputs changed)');
  assert.match(p.world, /^Solstheim/);
  assert.strictEqual(p.percent(), 25);
  assert.match(p.label('terrain: 12 cells'), /^World 2 of 4: Solstheim/);
  p.feed('--- Skyrim (forced)');
  assert.strictEqual(p.percent(), 50);
});

test('lodlite_rules.ini: keywords below [Protected], quotes and comments allowed', () => {
  const text = '; comment\r\n[Other]\r\nIgnored\r\n[Protected]\r\nLodestar Paper Maps\r\n"Quoted Mod"\r\n# note\r\n\r\n  Spaced  \r\n';
  assert.deepStrictEqual(inst.parseRules(text).protectedKeywords, ['lodestar paper maps', 'quoted mod', 'spaced']);
  assert.deepStrictEqual(inst.parseRules('NoSection\r\n').protectedKeywords, []);
});

test('lodlite_rules.ini: [Options] set only the keys that are present', () => {
  assert.deepStrictEqual(inst.parseRules('[Protected]\r\nmap_lod32=1\r\n').options, {});
  assert.deepStrictEqual(inst.parseRules('[Options]\r\n; c\r\nmap_lod32 = maybe\r\n').options, { mapLod32: true });
  const text =
    '[Options]\r\nTerrain_Vertex_Colors=False\r\nmap_lod32=true\r\nexclude_worlds = DLC2SolstheimWorld, "WyrmstoothWorld";Other\r\nunknown=1\r\n';
  assert.deepStrictEqual(inst.parseRules(text).options, {
    terrainVertexColors: false,
    mapLod32: true,
    excludeWorlds: ['DLC2SolstheimWorld', 'WyrmstoothWorld', 'Other'],
  });
  assert.deepStrictEqual(inst.parseRules('[Options]\r\nexclude_worlds=\r\nmap_lod32=\r\n').options, {
    excludeWorlds: [],
    mapLod32: false,
  });
});

test('a mod is protected when a keyword is in its name, file name, id or folder', () => {
  const mod = { id: 'Lodestar-123', installationPath: 'Lodestar Paper Maps v2', attributes: { name: 'Lodestar' } };
  assert.ok(inst.matchesKeyword(mod, ['paper maps']));
  assert.ok(inst.matchesKeyword({ id: 'x', attributes: { logicalFileName: 'Some PAPER MAPS' } }, ['paper maps']));
  assert.ok(!inst.matchesKeyword(mod, ['dyndolod']));
  assert.ok(!inst.matchesKeyword(mod, []));
});
