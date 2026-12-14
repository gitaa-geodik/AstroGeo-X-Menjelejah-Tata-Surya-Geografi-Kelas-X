export type PageId =
  | 'beranda'
  | 'apersepsi'
  | 'video'
  | 'materi'
  | 'simulasi'
  | 'evaluasi'
  | 'pengaturan-link'
  | 'manajemen-guru';

export type UserRole = 'admin_utama' | 'guru' | 'siswa';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const DEFAULT_MENTI_URL = 'https://www.menti.com/alq6n3t7wtb5';
export const DEFAULT_VIDEO_URL = 'https://youtu.be/libKVRa01L8?si=f2aEnCWPvFlN5LA-';
export const DEFAULT_SCRATCH_URL = 'https://scratch.mit.edu/projects/1443969240';
export const DEFAULT_GENIALLY_URL = 'https://view.genially.com/6b0e429a8566333f545fc753';

export function isSafeHttpUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractUrlFromInput(rawInput: string): string {
  if (!rawInput) return '';
  const trimmed = rawInput.trim();
  const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
  const candidate = srcMatch && srcMatch[1] ? srcMatch[1].trim() : trimmed;
  return isSafeHttpUrl(candidate) ? candidate : '';
}

export function convertVideoToEmbedUrl(url: string): {
  embedUrl: string;
  watchUrl: string;
} {
  const cleanUrl = extractUrlFromInput(url);
  if (!cleanUrl) return { embedUrl: '', watchUrl: '' };

  const ytMatch = cleanUrl.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch && ytMatch[1]) {
    const id = ytMatch[1];
    const tMatch = cleanUrl.match(/[?&](?:t|start)=(\d+)/);
    const startParam = tMatch && tMatch[1] ? `&start=${tMatch[1]}` : '';
    return {
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0${startParam}`,
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
    };
  }

  const gdriveMatch = cleanUrl.match(
    /drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/
  );
  if (gdriveMatch && gdriveMatch[1]) {
    return {
      embedUrl: `https://drive.google.com/file/d/${gdriveMatch[1]}/preview`,
      watchUrl: `https://drive.google.com/file/d/${gdriveMatch[1]}/view`,
    };
  }

  return { embedUrl: cleanUrl, watchUrl: cleanUrl };
}

export function parseScratchProjectUrl(
  rawUrl: string,
  engine: 'scratch' | 'turbowarp' = 'scratch'
): {
  projectId: string | null;
  embedUrl: string;
  openUrl: string;
} {
  const clean = extractUrlFromInput(rawUrl);
  if (!clean) {
    return { projectId: null, embedUrl: '', openUrl: '' };
  }

  const scratchIdMatch = clean.match(
    /(?:scratch\.mit\.edu\/projects\/|turbowarp\.org\/)(\d+)/i
  );
  if (scratchIdMatch && scratchIdMatch[1]) {
    const projectId = scratchIdMatch[1];
    const embedUrl =
      engine === 'turbowarp'
        ? `https://turbowarp.org/${projectId}/embed`
        : `https://scratch.mit.edu/projects/${projectId}/embed`;
    return {
      projectId,
      embedUrl,
      openUrl: `https://scratch.mit.edu/projects/${projectId}`,
    };
  }

  return {
    projectId: null,
    embedUrl: clean,
    openUrl: clean,
  };
}

export function normalizeMentimeterUrl(rawUrl: string): {
  embedUrl: string;
  openUrl: string;
} {
  const clean = extractUrlFromInput(rawUrl);
  if (!clean) return { embedUrl: '', openUrl: '' };
  return { embedUrl: clean, openUrl: clean };
}

export function parseGeniallyUrl(rawUrl: string): {
  geniallyId: string | null;
  embedUrl: string;
  openUrl: string;
} {
  const clean = extractUrlFromInput(rawUrl);
  if (!clean) {
    return { geniallyId: null, embedUrl: '', openUrl: '' };
  }
  const match = clean.match(/view\.genially\.com\/([a-f0-9]+)/i);
  if (match && match[1]) {
    const id = match[1];
    return {
      geniallyId: id,
      embedUrl: `https://view.genially.com/${id}`,
      openUrl: `https://view.genially.com/${id}`,
    };
  }
  return {
    geniallyId: null,
    embedUrl: clean,
    openUrl: clean,
  };
}

export function calculateProgressPercent(
  completedCount: number,
  totalCount: number
): number {
  if (totalCount <= 0) return 0;
  const clamped = Math.max(0, Math.min(completedCount, totalCount));
  return Math.round((clamped / totalCount) * 100);
}

export function toggleItemInList<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function addUniqueItem<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list : [...list, item];
}

export function evaluateQuizAnswer(
  selectedIndex: number,
  correctIndex: number,
  pointsPerQuestion = 100
): { isCorrect: boolean; pointsEarned: number } {
  const isCorrect = selectedIndex === correctIndex;
  return {
    isCorrect,
    pointsEarned: isCorrect ? pointsPerQuestion : 0,
  };
}

export function getQuizPredicate(score: number, maxScore: number): string {
  if (maxScore <= 0) return 'Perlu Latihan';
  const pct = (score / maxScore) * 100;
  if (pct >= 80) return 'Sangat Baik';
  if (pct >= 60) return 'Baik';
  return 'Perlu Penguatan';
}

export function canAccessMediaSettings(
  role: UserRole | null | undefined,
  approvalStatus?: ApprovalStatus | null
): boolean {
  if (role === 'admin_utama') return true;
  if (role === 'guru') {
    return approvalStatus === undefined || approvalStatus === null || approvalStatus === 'approved';
  }
  return false;
}

export function canAccessTeacherManagement(role: UserRole | null | undefined): boolean {
  return role === 'admin_utama';
}

export function parseHashToPage(hash: string): PageId {
  const clean = hash.replace(/^#/, '').toLowerCase().trim();
  if (clean === 'pengaturan-link' || clean === 'settings' || clean === 'admin-links') {
    return 'pengaturan-link';
  }
  if (clean === 'manajemen-guru' || clean === 'admin-guru' || clean === 'teacher-approvals') {
    return 'manajemen-guru';
  }
  const validPages: PageId[] = [
    'beranda',
    'apersepsi',
    'video',
    'materi',
    'simulasi',
    'evaluasi',
  ];
  if (validPages.includes(clean as PageId)) {
    return clean as PageId;
  }
  return 'beranda';
}

