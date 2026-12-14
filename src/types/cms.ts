export type CmsRole = 'admin_utama' | 'admin' | 'guru' | 'siswa';
export type CmsApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface HomeAnnouncementItem {
  id: string;
  title: string;
  content: string;
  badgeLabel: string;
  isPublished: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface ApersepsiConfigItem {
  id: string;
  itemType: 'prompt' | 'poll_option' | 'word_tag';
  title: string;
  description: string | null;
  accentColor: string;
  voteCount: number;
  sortOrder: number;
  isActive: boolean;
}

export interface MateriAssetItem {
  id: string;
  subchapterId: string | null;
  title: string;
  fileType: 'image' | 'document';
  storagePath: string;
  publicUrl: string;
  caption: string | null;
  sortOrder: number;
}

export interface DynamicQuizQuestion {
  id: string;
  questionText: string;
  options: string[];
  correctIndex?: number;
  explanation?: string;
  points: number;
  sortOrder: number;
  isActive: boolean;
}

export interface QuizAttemptSummary {
  id: string;
  studentName: string;
  score: number;
  maxScore: number;
  correctCount: number;
  totalQuestions: number;
  predicate: string;
  submittedAt: string;
}
