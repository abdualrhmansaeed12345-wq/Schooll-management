(async function () {
  'use strict';
  const assert = (ok, why) => { if (!ok) throw Error(why); };
  const sha = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), n => n.toString(16).padStart(2, '0')).join('');
  const note = text => { window.__qa723Stage = text; NativeQa723.progress(text); };
  async function verifySaved724() {
    assert(NativeQa723.beginVerify724() === true, 'Native verification did not start exactly once.');
    let result;
    while (!(result = NativeQa723.pollVerify724())) {
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    return JSON.parse(result);
  }
  try {
    const info = JSON.parse(NativeQa723.info());
    window.__schoolUiGeneration313 = info.generation;
    window.__schoolLazyBlobs723 = true;
    window.__schoolLazyBlobUrl723 = info.blobUrl;
    window.__schoolLazySignatureUrl723 = info.signatureUrl;
    window.__schoolNativeHost = true;
    window.__schoolNativeSaveParts403 = true;
    window.__schoolNativeSaveJournal408 = true;
    window.__schoolNativeSaveJournal648 = true;
    window.__schoolNativeJournalPayload650 = true;
    window.__schoolNativeSaveGeneration = 1;
    window.__schoolLocalPartsReceipt403 = info.seed.receipt;
    window.db = SchoolLazyMedia723.hydrate(JSON.parse(NativeQa723.projection()));
    const lazy = SchoolLazyMedia723, background = SchoolBackgroundSync349, database = window.db;
    assert(background.available() && background.planningAvailable368(), 'The production Web Worker did not start.');
    assert(database.settings.schoolCode === info.schoolId && database.students[0].id === 'S1', 'School or student identity changed.');
    assert(database.studentAttachments292.length === info.rows, 'The school is missing stored attachments.');
    assert(lazy.reference(database.studentAttachments292[0], 'data'), 'The first attachment was eagerly hydrated.');
    assert(lazy.reference(database.studentAttachments292.at(-1), 'data'), 'The final attachment was eagerly hydrated.');
    if (info.cold) {
      assert(database.students[0].name === 'حفظ كامل مضغوط 723', 'The full compact save did not survive process restart.');
      assert(database.studentAttachments292[0].status === 'approved-723', 'The attachment metadata did not survive process restart.');
    }
    note('Production WebView parsed the compact school; checking one real attachment');
    const readsBefore = JSON.parse(NativeQa723.counts());
    const copy = lazy.clone(database);
    const compactCopy = lazy.stringify(copy);
    const readsAfter = JSON.parse(NativeQa723.counts());
    assert(readsBefore.mainReads === readsAfter.mainReads && readsBefore.workerReads === readsAfter.workerReads, 'Cloning or compact serialization hydrated attachment bodies.');
    assert(compactCopy.length < 16 * 1024 * 1024, 'The compact school unexpectedly contains full media bodies.');
    const first = database.studentAttachments292[0];
    const firstReference = lazy.field(first, 'data');
    const body = first.data;
    assert(await sha(body) === firstReference.$schoolLazyBlob723, 'On-demand attachment bytes differ from the stored hash.');
    note('Reading production native text-summary batches without hydrating unchanged media');
    const beforeSummaries = JSON.parse(NativeQa723.counts());
    assert(await lazy.preloadTextProofs724(), 'The production summary capability was unavailable.');
    const afterSummaries = JSON.parse(NativeQa723.counts());
    assert(afterSummaries.mainProofBatches > beforeSummaries.mainProofBatches &&
      beforeSummaries.mainReads === afterSummaries.mainReads && beforeSummaries.workerReads === afterSummaries.workerReads,
      'Native summary loading read full attachment bodies through the WebView.');
    const textProof = lazy.textProof724(first, 'data');
    assert(textProof?.sha === firstReference.$schoolLazyBlob723 && textProof.bytes === firstReference.bytes,
      'The native text summary did not match the on-demand attachment capability.');
    const scalar = 'عربي 🏫\u2028 " \\ \n\t';
    const compactHashJson = JSON.stringify({scalar, body: firstReference, n: 1});
    assert(await lazy.hashJson(compactHashJson) === await sha(JSON.stringify({scalar, body, n: 1})), 'Native streaming hash differs from actual JSON.stringify in Android WebView.');
    let staleRejected = false;
    window.__schoolUiGeneration313 = '0'.repeat(32);
    try { void first.data; } catch (error) { staleRejected = error.code === 'LOCAL_MEDIA_UNAVAILABLE723'; }
    window.__schoolUiGeneration313 = info.generation;
    assert(staleRejected, 'A stale page could read an attachment.');
    let staleTextProofRejected = false;
    window.__schoolUiGeneration313 = '0'.repeat(32);
    try { lazy.textProof724(first, 'data'); } catch (error) { staleTextProofRejected = error.code === 'LOCAL_MEDIA_UNAVAILABLE723'; }
    window.__schoolUiGeneration313 = info.generation;
    assert(staleTextProofRejected, 'A stale page could reuse a native text summary.');

    const seed = {...info.seed, documentGeneration447: info.generation};
    await background.seedStartup447(seed, {enabled: true, streamJournal408: true, schoolId: info.schoolId, isDemo: false,
      receipt: seed.receipt, documentGeneration447: info.generation, journalMedia648: true, journalPayload650: true});
    database.students[0].name = info.cold ? 'حفظ بعد إعادة الفتح 723' : 'تعديل اسم الطالب 723';
    database.studentAttachments292[0].status = 'approved-723';
    note('Preparing a production Worker partial save of the large school');
    const current = () => window.__schoolUiGeneration313 === info.generation;
    async function save(forceFull) {
      if (forceFull) background.stop();
      const beforePacket = JSON.parse(NativeQa723.counts());
      const packet = await background.packet370({database, schoolId: info.schoolId, endpoint: info.endpoint}, current);
      const afterPacket = JSON.parse(NativeQa723.counts());
      assert(afterPacket.workerReads === beforePacket.workerReads && afterPacket.mainReads === beforePacket.mainReads,
        'A metadata-only save hydrated unchanged attachment bodies into a WebView or Worker.');
      assert(afterPacket.workerProofBatches > 0, 'The real Worker did not consume production native summary batches.');
      assert(typeof packet.payload === 'string' && packet.payload.length < 16 * 1024 * 1024, 'The worker transported the full media school.');
      assert(packet.localParts403?.candidateId, 'The worker did not produce a verified local save candidate.');
      assert(forceFull ? packet.payload.startsWith('LAZY723:') : packet.payload.startsWith('PARTS403:'), 'Unexpected production save format: ' + packet.payload.slice(0, 24));
      const result = JSON.parse(NativeQa723.save(packet.payload));
      assert(result.ok === true, result.message || 'The actual SQLite save failed.');
      window.__schoolLocalPartsReceipt403 = result.receipt;
      assert(await background.confirmLocalParts403(packet.localParts403.candidateId, result.receipt), 'The worker rejected its actual SQLite receipt.');
      return {characters: packet.characters, packetCharacters: packet.payload.length, kind: forceFull ? 'LAZY723' : 'PARTS403'};
    }
    const partial = await save(false);
    let full = null;
    if (!info.cold) {
      database.students[0].name = 'حفظ كامل مضغوط 723';
      note('Preparing the production Worker compact fallback without the planner cache');
      full = await save(true);
    }
    note('Verifying stored identities and all original document hashes after actual saves');
    const final = await verifySaved724();
    assert(final.ok === true, final.message || 'Native post-save preservation verification failed.');
    assert(final.attachmentCount === info.rows && final.schoolId === info.schoolId, 'The saved school identity or rows changed.');
    assert(final.savedWithMediaUnchanged === true && final.forgedMarkerRejected === true && final.crossSchoolReadRejected === true, 'A preservation or isolation check failed.');
    background.stop();
    window.__qa723Proof = {ok: true, cold: info.cold, productionWorker: true, productionLazyMedia: true,
      partialSave: partial, fullCompactSave: full, clonedWithoutMediaReads: true, actualWebViewJsonHashMatched: true,
      stalePageRejected: true, schoolIdentityPreserved: true, savedWithMediaUnchanged: true,
      nativeTextSummaryBatches: true, staleTextProofRejected: true, metadataSaveWithoutBodyReads: true,
      attachmentCount: info.rows, storedAttachmentBytes: info.storedAttachmentBytes,
      projectedBytes: info.projectedBytes, physicalStoredBytes: info.physicalStoredBytes,
      jsHeapBytes: Number(performance.memory?.usedJSHeapSize || 0), native: final, readCounts: JSON.parse(NativeQa723.counts())};
    window.__qa723Status = 'PASS';
    note('PASS production WebView, worker, SQLite save and attachment preservation');
  } catch (error) {
    window.__qa723Status = 'FAIL [' + (error.code || 'UNCLASSIFIED') + '] at ' + (window.__qa723Stage || 'initialization') + '\n' + (error.stack || error.message || String(error));
    NativeQa723.progress(window.__qa723Status);
  }
})();
