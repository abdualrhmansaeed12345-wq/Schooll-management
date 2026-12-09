'use strict';
// Program.cs supplies the actual C#-generated script and native chunk values.
// No copy of the production loader is maintained in this oracle.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
input.nativeSeedParts = input.nativeSeedPartsUtf16.map(value => Buffer.from(value, 'base64').toString('utf16le'));
let assertions = 0;
function check(condition, message) { assertions++; assert.ok(condition, message); }
function source(script) {
  const blocks = [...script.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
  check(blocks.length > 0, 'The actual native script was not supplied.');
  return blocks.filter(match => !match[0].includes('type="application/json"')).map(match => match[1]).join('\n');
}
const seedCode = source(input.seedScript), dbCode = source(input.dbScript);
check(input.seedScript.length < 4096 && Buffer.byteLength(input.seedJson) > 2 * 1024 ** 2,
  'The fixture did not separate the large seed from bounded HTML.');
check(input.nativeSeedParts.join('') === input.seedJson, 'The oracle did not receive the actual native chunks.');
check(input.nativeSeedParts.every(part => part.length > 0 && part.length <= 128 * 1024), 'A native seed chunk exceeded its bound.');
check(input.nativeSeedParts.some((part, index) => index + 1 < input.nativeSeedParts.length &&
  part.charCodeAt(part.length - 1) >= 0xd800 && part.charCodeAt(part.length - 1) <= 0xdbff &&
  input.nativeSeedParts[index + 1].charCodeAt(0) >= 0xdc00 && input.nativeSeedParts[index + 1].charCodeAt(0) <= 0xdfff),
  'The actual native chunk transport did not preserve the isolated surrogate pair at its boundary.');
const expected = JSON.parse(input.seedJson);

function execute(options = {}) {
  let dbAt = 0, dbComplete = false, dbReads = 0;
  let seedAt = 0, seedComplete = false, seedReads = 0, seedAckCalls = 0, stopCalls = 0;
  let nativeGeneration = options.staleNative ? input.stale : input.generation;
  const failures = [], trace = [], element = { textContent: '' };
  let pieces = input.nativeSeedParts;
  if (options.malformed) {
    pieces = pieces.slice();
    pieces[pieces.length - 1] = pieces.at(-1).slice(0, -1) + '!';
  }
  if (options.wrongEnvelope) {
    const changed = input.seedJson.replace('"documentGeneration447":"' + input.generation + '"',
      '"documentGeneration447":"' + input.stale + '"');
    check(changed !== input.seedJson && changed.length === input.seedJson.length, 'The envelope mutation was ineffective.');
    pieces = [];
    for (let at = 0; at < changed.length; at += 128 * 1024) pieces.push(changed.slice(at, at + 128 * 1024));
  }
  const context = {
    __schoolUiGeneration313: input.generation,
    performance: { now: () => 1 },
    document: { documentElement: { innerHTML: 'original document' }, getElementById: () => element },
    stop() { stopCalls++; },
    SchoolAppHost: {
      readStartup403(token, offset, count) {
        check(token === input.generation && offset === dbAt && count <= 128 * 1024, 'The database request changed its contract.');
        dbReads++; const part = input.dbJson.slice(offset, offset + count); dbAt += part.length; return part;
      },
      completeStartup403(token, length) {
        dbComplete = token === input.generation && length === input.dbJson.length && dbAt === length;
        return dbComplete;
      },
      failStartup403() { throw Error('The seed failure escaped into the database channel.'); },
      readStartupSeed724(token, offset, count) {
        seedReads++;
        check(!Object.hasOwn(context, '__schoolStartupSeed447'), 'The seed global appeared before its final ACK.');
        if (token !== nativeGeneration) return '';
        check(offset === seedAt && count <= 128 * 1024, 'The seed read was unordered or oversized.');
        let part = pieces[Math.floor(offset / (128 * 1024))];
        if (options.partial && seedReads === 2) part = part.slice(0, -1);
        seedAt += part.length;
        if (options.changeAfterRead && seedAt === input.seedJson.length) context.__schoolUiGeneration313 = input.stale;
        return part;
      },
      completeStartupSeed724(token, length) {
        seedAckCalls++; trace.push('complete');
        check(!Object.hasOwn(context, '__schoolStartupSeed447'), 'The seed was published before native completion.');
        seedComplete = !options.rejectAck && token === nativeGeneration && length === input.seedJson.length && seedAt === length;
        if (options.changeDuringAck) {
          context.__schoolUiGeneration313 = input.stale; nativeGeneration = input.stale;
          seedComplete = false; return true;
        }
        return seedComplete;
      },
      failStartupSeed724(token) {
        failures.push(token); if (token === nativeGeneration) seedComplete = false;
      }
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(dbCode, context, { timeout: 5000 });
  check(dbComplete && element.textContent === input.dbJson, 'The independent database channel did not finish before the seed.');
  const beforeDbReads = dbReads;
  if (options.staleDocument) context.__schoolUiGeneration313 = input.stale;
  if (options.missingBridge) delete context.SchoolAppHost.readStartupSeed724;
  vm.runInContext(seedCode, context, { timeout: 10000 });
  check(dbComplete && dbReads === beforeDbReads && element.textContent === input.dbJson, 'Seed work changed the already completed database channel.');
  return { context, seedComplete, seedReads, seedAckCalls, stopCalls, failures, trace, nativeGeneration };
}

const good = execute();
check(good.seedComplete && good.stopCalls === 0 && good.failures.length === 0, 'A complete seed was rejected.');
check(JSON.stringify(good.context.__schoolStartupSeed447) === JSON.stringify(expected),
  'The exact receipt, manifest, Unicode, value types or array order changed.');
check(good.context.__schoolStartupSeed447.documentGeneration447 === input.generation,
  'The seed did not retain the original generation.');
check(good.context.__schoolStartupSeedChunkMetrics724.chunks === input.nativeSeedParts.length &&
  good.context.__schoolStartupSeedChunkMetrics724.characters === input.seedJson.length,
  'The successful loader did not report its actual bounded reads.');
check(good.seedAckCalls === 1, 'The loader acknowledged more than once.');

const rejected = [
  ['partial', { partial: true }, 0],
  ['parse failure after complete DB', { malformed: true }, 0],
  ['stale native channel', { staleNative: true }, 0],
  ['stale document', { staleDocument: true }, 0],
  ['missing seed bridge', { missingBridge: true }, 0],
  ['rejected final ACK', { rejectAck: true }, 1],
  ['wrong envelope generation', { wrongEnvelope: true }, 0],
  ['generation changed after read', { changeAfterRead: true }, 0],
  ['generation changed during ACK', { changeDuringAck: true }, 1]
];
for (const [name, options, ackCalls] of rejected) {
  const result = execute(options);
  check(!Object.hasOwn(result.context, '__schoolStartupSeed447'), name + ': seed global was published.');
  check(!result.seedComplete && result.stopCalls === 1 && result.failures.length === 1, name + ': transfer did not fail closed.');
  check(result.seedAckCalls === ackCalls, name + ': completion happened at the wrong stage.');
  check(typeof result.context.__schoolStartupSeedChunkFailure724 === 'string' &&
    result.context.document.documentElement.innerHTML !== 'original document', name + ': failure left the ordinary application running.');
  if (options.changeDuringAck) check(result.nativeGeneration === input.stale, 'An old failure revoked the next generation.');
}
process.stdout.write(JSON.stringify({ ok: true, assertions, cases: 1 + rejected.length,
  characters: input.seedJson.length, utf8Bytes: Buffer.byteLength(input.seedJson),
  seedChunks: input.nativeSeedParts.length, generatedScriptCharacters: input.seedScript.length,
  originalGeneration: input.generation, databaseChannelIndependent: true,
  utf16BoundaryPreserved: true, parsedBeforeCompletion: true, publishedOnlyAfterCompletion: true }));
