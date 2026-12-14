import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addUniqueItem,
  calculateProgressPercent,
  canAccessMediaSettings,
  canAccessTeacherManagement,
  convertVideoToEmbedUrl,
  evaluateQuizAnswer,
  extractUrlFromInput,
  getQuizPredicate,
  isSafeHttpUrl,
  parseGeniallyUrl,
  parseHashToPage,
  parseScratchProjectUrl,
  toggleItemInList,
} from './astroLogic';

test('extractUrlFromInput extracts src from iframe snippets, trims plain URLs, and rejects unsafe schemes', () => {
  assert.equal(
    extractUrlFromInput('  https://youtu.be/libKVRa01L8  '),
    'https://youtu.be/libKVRa01L8'
  );
  assert.equal(
    extractUrlFromInput('<iframe src="https://www.menti.com/alq6n3t7wtb5"></iframe>'),
    'https://www.menti.com/alq6n3t7wtb5'
  );
  assert.equal(extractUrlFromInput('javascript:alert(1)'), '');
  assert.equal(extractUrlFromInput('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(isSafeHttpUrl('https://www.menti.com/alq6n3t7wtb5'), true);
  assert.equal(isSafeHttpUrl('javascript:void(0)'), false);
});

test('convertVideoToEmbedUrl supports YouTube short/watch links and Google Drive', () => {
  const yt = convertVideoToEmbedUrl('https://youtu.be/libKVRa01L8?si=f2aEnCWPvFlN5LA-');
  assert.equal(yt.embedUrl, 'https://www.youtube.com/embed/libKVRa01L8?rel=0');
  assert.equal(yt.watchUrl, 'https://www.youtube.com/watch?v=libKVRa01L8');

  const gdrive = convertVideoToEmbedUrl('https://drive.google.com/file/d/1AbCdEfG/view');
  assert.equal(gdrive.embedUrl, 'https://drive.google.com/file/d/1AbCdEfG/preview');
  assert.equal(gdrive.watchUrl, 'https://drive.google.com/file/d/1AbCdEfG/view');
});

test('parseScratchProjectUrl converts Scratch URL to both Scratch and TurboWarp embed URLs', () => {
  const official = parseScratchProjectUrl('https://scratch.mit.edu/projects/1443969240', 'scratch');
  assert.equal(official.projectId, '1443969240');
  assert.equal(official.embedUrl, 'https://scratch.mit.edu/projects/1443969240/embed');
  assert.equal(official.openUrl, 'https://scratch.mit.edu/projects/1443969240');

  const mirror = parseScratchProjectUrl('https://scratch.mit.edu/projects/1443969240', 'turbowarp');
  assert.equal(mirror.embedUrl, 'https://turbowarp.org/1443969240/embed');
});

test('parseGeniallyUrl preserves view.genially.com URL and extracts ID', () => {
  const res = parseGeniallyUrl('https://view.genially.com/6b0e429a8566333f545fc753');
  assert.equal(res.geniallyId, '6b0e429a8566333f545fc753');
  assert.equal(res.embedUrl, 'https://view.genially.com/6b0e429a8566333f545fc753');
});

test('progress helpers compute percentages and toggle/add items cleanly', () => {
  assert.equal(calculateProgressPercent(3, 5), 60);
  assert.equal(calculateProgressPercent(10, 5), 100);
  assert.deepEqual(toggleItemInList([1, 2], 2), [1]);
  assert.deepEqual(toggleItemInList([1], 3), [1, 3]);
  assert.deepEqual(addUniqueItem(['teori'], 'teori'), ['teori']);
  assert.deepEqual(addUniqueItem(['teori'], 'planet'), ['teori', 'planet']);
});

test('quiz evaluation scores accurately and assigns predicate', () => {
  assert.deepEqual(evaluateQuizAnswer(1, 1), { isCorrect: true, pointsEarned: 100 });
  assert.deepEqual(evaluateQuizAnswer(0, 1), { isCorrect: false, pointsEarned: 0 });
  assert.equal(getQuizPredicate(400, 500), 'Sangat Baik');
  assert.equal(getQuizPredicate(300, 500), 'Baik');
  assert.equal(getQuizPredicate(200, 500), 'Perlu Penguatan');
});

test('parseHashToPage maps valid hashes including settings and admin teacher management routes', () => {
  assert.equal(parseHashToPage('#materi'), 'materi');
  assert.equal(parseHashToPage('#SIMULASI'), 'simulasi');
  assert.equal(parseHashToPage('#pengaturan-link'), 'pengaturan-link');
  assert.equal(parseHashToPage('#settings'), 'pengaturan-link');
  assert.equal(parseHashToPage('#manajemen-guru'), 'manajemen-guru');
  assert.equal(parseHashToPage('#admin-guru'), 'manajemen-guru');
  assert.equal(parseHashToPage('#unknown'), 'beranda');
});

test('access helpers enforce approvalStatus for guru and restrict teacher management to admin_utama', () => {
  assert.equal(canAccessMediaSettings('admin_utama'), true);
  assert.equal(canAccessMediaSettings('guru', 'approved'), true);
  assert.equal(canAccessMediaSettings('guru', 'pending'), false);
  assert.equal(canAccessMediaSettings('guru', 'rejected'), false);
  assert.equal(canAccessMediaSettings('siswa'), false);
  assert.equal(canAccessMediaSettings(null), false);

  assert.equal(canAccessTeacherManagement('admin_utama'), true);
  assert.equal(canAccessTeacherManagement('guru'), false);
  assert.equal(canAccessTeacherManagement('siswa'), false);
  assert.equal(canAccessTeacherManagement(null), false);
});

