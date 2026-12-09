#!/usr/bin/env node
'use strict';
// Optional diagnostics only. No application writes, debugger pauses, or gate result.
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify, parseArgs} = require('node:util');
const execute = promisify(execFile);
const PACKAGE = 'com.schoolqa.recordworkspace725';
const TITLE = 'School725 record components';
const DOCUMENT = 'file:///android_asset/';
const {values} = parseArgs({options: {
  output: {type: 'string'}, 'stop-file': {type: 'string'},
  interval: {type: 'string', default: '20'}, duration: {type: 'string', default: '3900'}
}});
const interval = Number(values.interval), duration = Number(values.duration);
if (!values.output || !values['stop-file'] || !Number.isInteger(interval) || interval < 10 || interval > 60
    || !Number.isInteger(duration) || duration < 60 || duration > 7200) {
  throw Error('Use --output DIR --stop-file FILE [--interval 20] [--duration 3900].');
}
const output = path.resolve(values.output), stopFile = path.resolve(values['stop-file']);
fs.mkdirSync(output, {recursive: true});
const samples = fs.openSync(path.join(output, 'samples.jsonl'), 'wx');
const diagnostics = fs.openSync(path.join(output, 'diagnostics.jsonl'), 'wx');
const started = Date.now();
let stopped = false, serial = '', pid = '', port = '', sampleCount = 0, diagnosticCount = 0;
const suppressedPids = new Set();
const stamp = () => ({at: new Date().toISOString(), elapsedSeconds: Math.round((Date.now() - started) / 1000), pid: pid || null});
const diag = code => { diagnosticCount++; fs.writeSync(diagnostics, JSON.stringify({...stamp(), code}) + '\n'); };
const fault = code => Object.assign(Error(code), {observerCode: code});
process.on('SIGTERM', () => { stopped = true; });
process.on('SIGINT', () => { stopped = true; });
const adb = async (...args) => (await execute('adb', serial ? ['-s', serial, ...args] : args,
  {encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024})).stdout;
const numbers = (value, keys) => Object.fromEntries(keys.filter(key => Number.isFinite(value?.[key])
  && value[key] >= 0).map(key => [key, value[key]]));

// The expression reads fixed QA diagnostics only. Never read db, proof, records,
// storage, DOM text, network bodies, screenshots, or exception messages.
const EXPRESSION = `(() => {
  if (document.title !== ${JSON.stringify(TITLE)} || location.href !== ${JSON.stringify(DOCUMENT)}
      || window.origin !== 'null') return {scopeMatches:false};
  const pick = (value, keys) => Object.fromEntries(keys.filter(key => Number.isFinite(value?.[key])
    && value[key] >= 0).map(key => [key,value[key]]));
  const rawStatus = String(window.__qa725Status || 'waiting');
  const status = rawStatus === 'PASS' ? 'PASS' : rawStatus.startsWith('FAIL ') ? 'FAIL' : rawStatus === 'waiting' ? 'waiting' : 'unknown';
  return {scopeMatches:true, stage:String(window.__qa725Stage || '').slice(0,512), status,
    nativeCounts: typeof window.NativeQa725?.counts === 'function'
      ? pick(JSON.parse(NativeQa725.counts()), ['mainReads','workerReads','hashRequests','asyncHashRequests730',
        'legacyHashRequests730','canonicalMainReads','canonicalWorkerReads','canonicalOpaqueWorkerRequests']) : null,
    saveProgress: typeof window.SchoolBackgroundSync349?.saveProgress601 === 'function'
      ? pick(SchoolBackgroundSync349.saveProgress601(), ['generation','id','at','verifiedPages725']) : null};
})()`;

async function removeForward() {
  if (!port) return;
  const owned = port; port = '';
  try { await adb('forward', '--remove', 'tcp:' + owned); } catch { diag('FORWARD_CLEANUP_FAILED'); }
}
async function processId() {
  let value;
  try { value = (await adb('shell', 'pidof', PACKAGE)).trim(); }
  catch (error) { if (error.code === 1) return ''; throw error; }
  if (!value) return '';
  if (!/^[1-9][0-9]*$/.test(value)) throw fault('QA_PROCESS_NOT_UNIQUE');
  return value;
}
async function validateProcess() {
  const command = await adb('shell', 'cat', '/proc/' + pid + '/cmdline');
  if (command.replace(/\0+$/, '') !== PACKAGE) throw fault('QA_PROCESS_IDENTITY_REJECTED');
  const details = await adb('shell', 'dumpsys', 'package', PACKAGE);
  if (!/\b(?:flags|pkgFlags)\s*=\s*\[[^\]]*\bDEBUGGABLE\b/.test(details)) throw fault('QA_DEBUGGABLE_NOT_CONFIRMED');
}
async function memory() {
  const text = await adb('shell', 'dumpsys', 'meminfo', PACKAGE), value = {};
  for (const [name, pattern] of [['totalPssKiB', /TOTAL PSS:\s*(\d+)/], ['totalRssKiB', /TOTAL RSS:\s*(\d+)/],
      ['javaHeapPssKiB', /Java Heap:\s*(\d+)/], ['nativeHeapPssKiB', /Native Heap:\s*(\d+)/]]) {
    const match = text.match(pattern); if (match) value[name] = Number(match[1]);
  }
  return value;
}
async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { socket.close(); reject(fault('CDP_CONNECT_TIMEOUT')); }, 5000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, {once: true});
    socket.addEventListener('error', () => { clearTimeout(timer); reject(fault('CDP_CONNECT_FAILED')); }, {once: true});
  });
  return socket;
}
let messageId = 0;
function call(socket, method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++messageId;
    const finish = (error, result) => {
      clearTimeout(timer); socket.removeEventListener('message', receive); socket.removeEventListener('close', closed);
      if (error) reject(error); else resolve(result);
    };
    const receive = event => {
      let value; try { value = JSON.parse(String(event.data)); } catch { return; }
      if (value.id !== id) return;
      finish(value.error ? fault('CDP_REQUEST_FAILED') : null, value.result);
    };
    const closed = () => finish(fault('CDP_DISCONNECTED'));
    // A client deadline only. Do not send Runtime.evaluate.timeout or terminate
    // execution: either could interrupt the actual QA program being observed.
    const timer = setTimeout(() => finish(fault('CDP_REPLY_TIMEOUT')), 5000);
    socket.addEventListener('message', receive); socket.addEventListener('close', closed);
    socket.send(JSON.stringify({id, method, params}));
  });
}
async function sampleCdp(row) {
  if (suppressedPids.has(pid)) return;
  if (!port) {
    const selected = (await adb('forward', 'tcp:0', 'localabstract:webview_devtools_remote_' + pid)).trim();
    if (!/^[0-9]+$/.test(selected) || Number(selected) < 1 || Number(selected) > 65535) throw fault('FORWARD_PORT_INVALID');
    port = selected;
  }
  const response = await fetch('http://127.0.0.1:' + port + '/json/list', {signal: AbortSignal.timeout(5000)});
  if (!response.ok) throw fault('CDP_TARGETS_UNAVAILABLE');
  const targets = await response.json();
  const found = Array.isArray(targets) ? targets.filter(target => target.type === 'page'
    && target.title === TITLE && target.url === DOCUMENT) : [];
  if (found.length !== 1) throw fault('EXACT_QA_DOCUMENT_UNAVAILABLE');
  const url = new URL(found[0].webSocketDebuggerUrl);
  if (url.protocol !== 'ws:' || !['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== port
      || url.username || url.password || url.search || url.hash || !/^\/devtools\/page\/[^/]+$/.test(url.pathname)) {
    throw fault('CDP_TARGET_SCOPE_REJECTED');
  }
  if (await processId() !== pid) throw fault('QA_PROCESS_CHANGED');
  const socket = await connect(url.toString());
  try {
    const result = await call(socket, 'Runtime.evaluate', {expression: EXPRESSION, returnByValue: true,
      silent: true, awaitPromise: false, includeCommandLineAPI: false, allowUnsafeEvalBlockedByCSP: false});
    if (result.exceptionDetails) throw fault('QA_DIAGNOSTIC_READ_FAILED');
    if (result.result?.value?.scopeMatches !== true) throw fault('QA_DOCUMENT_CHANGED');
    row.runtime = result.result.value;
    row.jsHeapBytes = numbers(await call(socket, 'Runtime.getHeapUsage'),
      ['usedSize', 'totalSize', 'embedderHeapUsedSize', 'backingStorageSize']);
  } finally { socket.close(); }
}

(async () => {
  try {
    const devices = (await adb('devices')).split(/\r?\n/).slice(1).filter(line => line.trim())
      .map(line => line.trim().split(/\s+/));
    if (devices.length !== 1 || devices[0][1] !== 'device' || !/^emulator-[0-9]+$/.test(devices[0][0])) {
      throw fault('SINGLE_EMULATOR_REQUIRED');
    }
    serial = devices[0][0];
    while (!stopped && !fs.existsSync(stopFile) && Date.now() - started < duration * 1000) {
      try {
        const current = await processId();
        if (current !== pid) {
          await removeForward(); pid = current;
          if (pid) { await validateProcess(); diag('QA_PROCESS_IDENTIFIED'); }
        }
        if (pid) {
          const row = {...stamp()};
          try { row.androidMemory = await memory(); } catch { diag('MEMORY_COUNTERS_UNAVAILABLE'); }
          try { await sampleCdp(row); }
          catch (error) {
            diag(error.observerCode || 'CDP_UNAVAILABLE');
            // Do not queue repeated evaluations behind an unresponsive renderer.
            if (error.observerCode === 'CDP_REPLY_TIMEOUT') suppressedPids.add(pid);
          }
          sampleCount++; fs.writeSync(samples, JSON.stringify(row) + '\n');
        }
      } catch (error) { diag(error.observerCode || 'ADB_OBSERVATION_FAILED'); await removeForward(); pid = ''; }
      for (let seconds = 0; seconds < interval && !stopped && !fs.existsSync(stopFile); seconds++) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  } catch (error) { diag(error.observerCode || 'OBSERVER_SETUP_FAILED'); }
  finally {
    await removeForward();
    fs.writeFileSync(path.join(output, 'OBSERVER_SUMMARY.json'), JSON.stringify({format: 1,
      observerOnly: true, gateDecision: null, package: PACKAGE, document: DOCUMENT,
      sampleCount, diagnosticCount, stoppedAt: new Date().toISOString()}, null, 2) + '\n', {flag: 'wx'});
    fs.closeSync(samples); fs.closeSync(diagnostics);
  }
})().catch(() => { process.exitCode = 1; });
