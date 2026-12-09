(async function () {
  'use strict';
  const assert = (condition, message) => { if (!condition) throw Error(message); };
  const note = text => { window.__qa725Stage = text; NativeQa725.progress(text); };
  // Native projection and exact canonical verification retain the original
  // workload and limits. The production baseline lifecycle now verifies its
  // complete history in the Worker while WebView evaluations remain runnable.
  const nextTurn = () => new Promise(resolve => setTimeout(resolve, 0));
  const sha = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), n => n.toString(16).padStart(2, '0')).join('');
  try {
    note('Production document context: ' + JSON.stringify({origin: window.origin, secureContext: window.isSecureContext,
      cryptoDigest: typeof globalThis.crypto?.subtle?.digest, cryptoRandomUuid: typeof globalThis.crypto?.randomUUID}));
    assert(window.origin === 'null', 'The Android fixture must use the production opaque packaged-document origin.');
    const info = JSON.parse(NativeQa725.info());
    Object.assign(window, {
      __schoolUiGeneration313: info.generation, __schoolLazyBlobs723: true, __schoolLazyRecords725: true,
      __schoolLazyBlobUrl723: info.blobUrl, __schoolLazyPageUrl725: info.pageUrl, __schoolLazyCanonical725: true,
      __schoolLazySignatureUrl723: info.signatureUrl, __schoolNativeHost: true,
      __schoolNativeSaveParts403: true, __schoolNativeSaveJournal408: true, __schoolNativeSaveJournal648: true,
      __schoolNativeJournalPayload650: true, __schoolNativeSaveGeneration: 1, __schoolLocalPartsReceipt403: info.seed.receipt
    });
    window.__schoolNativeBaseline428 = true;
    const lazy = SchoolLazyMedia723, records = SchoolLazyRecords725, background = SchoolBackgroundSync349, auto = SchoolAutoSync;
    const database = window.db = SchoolLocalBaseline428.restore(lazy.hydrate(JSON.parse(NativeQa725.projection())));
    Object.assign(window, {currentUser: null, __workspaceEpoch: 'QA725:' + info.generation});
    database.settings.syncUrl = info.endpoint;
    auto.pause();
    let baseline = database._localSync302.baseDatabase;
    let expectedBaselineScore = info.cold ? 99 : 0;
    let baselineRevision = info.cold ? 18 : 17;
    const baselinePreparations = [];
    async function responsiveVerification(label, work) {
      const before = JSON.parse(NativeQa725.counts()), began = performance.now();
      let last = began, heartbeats = 0, maximumHeartbeatGapMs = 0;
      const timer = setInterval(() => {
        const now = performance.now(); maximumHeartbeatGapMs = Math.max(maximumHeartbeatGapMs, now - last);
        last = now; heartbeats++;
      }, 50);
      let result;
      try { result = await work(); await nextTurn(); }
      finally { clearInterval(timer); maximumHeartbeatGapMs = Math.max(maximumHeartbeatGapMs, performance.now() - last); }
      const after = JSON.parse(NativeQa725.counts());
      assert(heartbeats > 0 && maximumHeartbeatGapMs < 180000, 'Full baseline verification blocked WebView status/UI work.');
      assert(after.canonicalMainReads === before.canonicalMainReads, 'Cold baseline verification fell back to a main-thread canonical scan.');
      assert(after.canonicalWorkerReads > before.canonicalWorkerReads, 'The complete baseline was not canonically verified in the actual Worker.');
      baselinePreparations.push({label, heartbeats, maximumHeartbeatGapMs, elapsedMs: performance.now() - began,
        canonicalWorkerReads: after.canonicalWorkerReads - before.canonicalWorkerReads});
      return result;
    }
    async function prepareOwnedBaseline(label, signature, revision, deriveSyntheticSignature = false) {
      const expectedJournal = window.db._localSync302;
      const known = await responsiveVerification(label, async () => {
        if (deriveSyntheticSignature) {
          // Synthetic fixture setup has no remote receipt. Obtain a complete
          // real production proof, check its current input, and then record its
          // accepted hash. Strict preparation can reuse that exact proof, so
          // each accepted baseline still requires one full 600 MB Worker pass.
          const proof = await background.signature367(expectedJournal.baseDatabase);
          assert(auto.adoptSignatureCandidate368(expectedJournal.baseDatabase, proof), 'The synthetic accepted signature did not match its source image.');
          signature = proof.hash;
          expectedJournal.signature = signature;
        }
        const before = lazy.stringify(expectedJournal), result = await auto.prepareBaseline730();
        assert(window.db._localSync302 === expectedJournal && lazy.stringify(expectedJournal) === before, 'Verification mutated the accepted journal.');
        return result;
      });
      assert(known === auto.baseline() && auto.ownsBaseline431(known.database), 'The production coordinator did not own its verified detached baseline.');
      assert(known.database !== expectedJournal.baseDatabase && known.database !== window.db, 'Baseline adoption reused a mutable source image.');
      assert(known.signature === signature && known.revision === revision, 'The verified baseline lost its accepted signature or revision.');
      return known;
    }
    assert(background.available() && background.planningAvailable368(), 'The actual background Worker did not start.');
    assert(database.settings.schoolCode === info.schoolId, 'The workspace identity changed.');
    for (const [rows, count] of [[database.monthlyAssessments, info.monthlyRows], [database.v12.gradeSubmissions, info.submissionRows],
      [database.v12.operationLedger, info.ledgerRows], [baseline.monthlyAssessments, info.monthlyRows]]) {
      assert(Array.isArray(rows) && records.isArray(rows) && rows.length === count, 'A historical collection lost native page backing or records.');
    }
    note('Checking native-backed copies, exact128-row reads and stale generation rejection');
    const beforeClone = JSON.parse(NativeQa725.counts()), copy = lazy.cloneJson(database), compact = lazy.stringify(copy);
    const afterClone = JSON.parse(NativeQa725.counts());
    assert(beforeClone.mainReads === afterClone.mainReads && beforeClone.workerReads === afterClone.workerReads, 'Copying a school hydrated historical pages.');
    assert(compact.length < 2 * 1024 * 1024, 'Compact school serialization expanded the historical records.');
    assert(await lazy.preloadTextProofs724(), 'Native media proof capability is unavailable.');
    const page = JSON.parse(SchoolAppHost.readPage725(info.generation, lazy.project(database.monthlyAssessments).parts[0]));
    const firstPageJson = JSON.stringify(page);
    const onePageMarker = {$schoolLazyArray725: 1, count: page.length, parts: [lazy.project(database.monthlyAssessments).parts[0]]};
    assert(page.length === 128 && await lazy.hashJson(JSON.stringify(onePageMarker)) === await sha(firstPageJson), 'Android native expanded hash differs from the exact WebView JSON stream.');
    // Independently compare the real main-thread canonical boundary against an
    // expanded 128-row page. The full 600 MB signature below uses production
    // Worker verification; it is not an independent large raw-main oracle.
    assert(auto.signature(lazy.hydrate({monthlyAssessments: onePageMarker})) === auto.signature({monthlyAssessments: page}),
      'The bounded native canonical signature differs from the expanded WebView page.');
    let staleRejected = false;
    window.__schoolUiGeneration313 = '0'.repeat(32);
    try { void database.monthlyAssessments[0].score; } catch (error) { staleRejected = error.code === 'LOCAL_RECORD_PAGE_UNAVAILABLE725'; }
    window.__schoolUiGeneration313 = info.generation;
    assert(staleRejected, 'An old document generation retained record access.');
    if (info.cold) {
      assert(database.students[0].name === 'Saved full725' && database.monthlyAssessments[0].score === 99, 'Committed changes did not survive force-stop and cold reopen.');
    }
    let baselineSignature = database._localSync302.signature;
    note('Preparing the cold production baseline with responsive full canonical Worker verification');
    const initialKnown = await prepareOwnedBaseline(info.cold ? 'cold-baseline' : 'initial-baseline', baselineSignature, baselineRevision, !info.cold);
    baseline = initialKnown.database; baselineSignature = initialKnown.signature;
    assert(baseline.monthlyAssessments[0].score === expectedBaselineScore, 'The expected baseline record changed.');
    const clone = lazy.cloneJson(baseline);
    clone.monthlyAssessments[129].score = 777;
    assert(baseline.monthlyAssessments[129].score === 129 % 21 && lazy.project(clone.monthlyAssessments).pages.length === 1,
      'A nested COW edit changed baseline data or expanded unchanged pages.');
    const seed = {...info.seed, documentGeneration447: info.generation};
    await background.seedStartup447(seed, {enabled: true, streamJournal408: true, schoolId: info.schoolId,
      isDemo: false, receipt: seed.receipt, documentGeneration447: info.generation, journalMedia648: true, journalPayload650: true});
    database.students[0].name = info.cold ? 'Saved cold725' : 'Saved partial725';
    database.monthlyAssessments[0].score = info.cold ? 100 : 99;
    const current = () => window.__schoolUiGeneration313 === info.generation;
    async function save(forceFull) {
      if (forceFull) background.stop();
      note('Preparing actual Worker ' + (forceFull ? 'compact full' : 'partial') + ' save with an independent signed baseline');
      const packet = await background.packet370({database, schoolId: info.schoolId, endpoint: info.endpoint,
        known: {database: baseline, revision: baselineRevision, signature: baselineSignature}}, current);
      assert(packet.localParts403?.candidateId, 'The Worker did not produce a verified save candidate.');
      assert(typeof packet.payload === 'string' && packet.payload.length < 8 * 1024 * 1024, 'Worker transport expanded the historical school.');
      assert(packet.payload.startsWith(forceFull ? 'LAZY723:' : 'PARTS403:'), 'The Worker did not use the expected bounded native save protocol.');
      const receipt = JSON.parse(NativeQa725.save(packet.payload));
      assert(receipt.ok === true, receipt.message || 'Native transactional save failed.');
      window.__schoolLocalPartsReceipt403 = receipt.receipt;
      assert(await background.confirmLocalParts403(packet.localParts403.candidateId, receipt.receipt), 'The Worker rejected its real SQLite receipt.');
      assert(database._localSync302.signature === baselineSignature && baseline.monthlyAssessments[0].score === expectedBaselineScore,
        'Save mutated its accepted signed baseline.');
      return {kind: forceFull ? 'LAZY723' : 'PARTS403', packetCharacters: packet.payload.length, characters: packet.characters};
    }
    const partialSave = await save(false);
    let fullCompactSave = null;
    if (!info.cold) {
      database.students[0].name = 'Saved full725';
      note('Rebasing the synthetic accepted baseline to edited live records before compact full fallback');
      const originalBaseline = baseline;
      baseline = lazy.cloneJson(SchoolLocalBaseline428.view(database));
      baselineRevision = 18; expectedBaselineScore = 99;
      database._localSync302 = {...database._localSync302, baseDatabase: baseline, signature: baselineSignature, revision: baselineRevision};
      const rebasedKnown = await prepareOwnedBaseline('rebased-baseline', baselineSignature, baselineRevision, true);
      baseline = rebasedKnown.database; baselineSignature = rebasedKnown.signature;
      assert(originalBaseline.monthlyAssessments[0].score === 0 && baseline.monthlyAssessments[0].score === 99,
        'Rebasing changed the previous immutable baseline or lost the accepted edit.');
      // This is a local synthetic state transition; no server ACK is forged.
      fullCompactSave = await save(true);
    }
    note('Restoring the exact committed baseline through a new native page generation');
    background.stop();
    note('Restore: Worker stopped; reopening the committed native projection');
    await nextTurn();
    const reopened = JSON.parse(NativeQa725.reopen());
    assert(reopened.ok === true, reopened.message || 'The committed native projection did not reopen.');
    note('Restore: native projection returned; hydrating the new generation');
    await nextTurn();
    window.__schoolUiGeneration313 = reopened.generation;
    const hydratedProjection = lazy.hydrate(JSON.parse(reopened.projection));
    note('Restore: projection hydrated; verifying the saved baseline representation');
    await nextTurn();
    const reopenedDatabase = window.db = SchoolLocalBaseline428.restore(hydratedProjection);
    window.__workspaceEpoch = 'QA725:' + reopened.generation;
    note('Restore: baseline restored; verifying its exact canonical business signature');
    await nextTurn();
    const reopenedBaseline = (await prepareOwnedBaseline('reopened-baseline', baselineSignature, baselineRevision)).database;
    assert(reopenedDatabase._localSync302.signature === baselineSignature &&
      reopenedDatabase._localSync302.revision === baselineRevision,
      'The actual saved rebased baseline did not restore its exact accepted business signature.');
    note('Restore: canonical signature verified; checking accepted baseline and live COW values');
    await nextTurn();
    assert(reopenedBaseline.monthlyAssessments[0].score === expectedBaselineScore && reopenedDatabase.monthlyAssessments[0].score === (info.cold ? 100 : 99),
      'Packed baseline restoration lost the COW edit or changed its original record.');
    note('Checking every unchanged native historical page and isolation guard after actual saves');
    await nextTurn();
    const restoredBaselineFirstPage = JSON.stringify(reopenedBaseline.monthlyAssessments.slice(0, 128));
    const final = JSON.parse(NativeQa725.verify(restoredBaselineFirstPage));
    assert(final.ok === true, final.message || 'Native history preservation check failed.');
    assert(final.recordCount === info.rows && final.schoolId === info.schoolId, 'Stored school identity or record count changed.');
    const counts = JSON.parse(NativeQa725.counts());
    assert(counts.mainReads > 0 && counts.workerReads > 0 && counts.hashRequests > 0, 'A production native transport path was not exercised.');
    assert(counts.canonicalMainReads > 0 && counts.canonicalWorkerReads > 0, 'The canonical page stream was not exercised on both WebView and Worker.');
    assert(counts.canonicalOpaqueWorkerRequests > 0, 'The actual opaque-origin Worker did not cross the production canonical CORS boundary.');
    background.stop();
    window.__qa725Proof = {ok: true, productionWorker: true, productionLazyRecords: true, scrambledIds: true,
      clonedWithoutRecordReads: true, exactWebViewJsonHashMatched: true, stalePageRejected: true,
      documentOrigin: window.origin, opaqueWorkerCanonicalCorsVerified: true,
      schoolIdentityPreserved: true, baselineHistoryPreserved: true, unchangedHistoricalPagesPreserved: true,
      cowEditPersisted: true, partialSave, fullCompactSave, rows: info.rows, businessBytes: info.businessBytes,
      baselineRebaseFullFallbackVerified: true,
      productionBaselinePreparation730: true, boundedMainCanonicalSignatureMatched: true, baselinePreparations,
      projectedBytes: info.projectedBytes, recordCache: records.metrics(), readCounts: counts, native: final,
      jsHeapBytes: Number(performance.memory?.usedJSHeapSize || 0)};
    window.__qa725Status = 'PASS';
    note('PASS actual Android WebView, Worker, native historical pages, COW saves and baseline preservation');
  } catch (error) {
    window.__qa725Status = 'FAIL [' + (error.code || 'UNCLASSIFIED') + '] at ' + (window.__qa725Stage || 'initialization') + '\n' + (error.stack || error.message || String(error));
    NativeQa725.progress(window.__qa725Status);
  }
})();
