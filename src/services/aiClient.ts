import type { CurriculumLesson, EducationLevel, HighSchoolStream, TermNumber } from '../types/curriculum';

export interface TutorMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface FeynmanResult {
  score: number;
  strengths: string[];
  missingPoints: string[];
  feedback: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const endpoint = url.startsWith('http') ? url : `${API_BASE_URL}${url}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'تعذر الاتصال بالخادم، يرجى المحاولة مجدداً.');
  }
  return data as T;
}

export async function askSocraticTutor(params: {
  studentName: string;
  level: EducationLevel;
  grade: number;
  stream?: HighSchoolStream;
  subjectName: string;
  lessonTitle: string;
  lessonSummary: string[];
  lessonExplanation: string;
  strictBookOnly?: boolean;
  sourcePage?: string;
  messages: TutorMessage[];
}): Promise<string> {
  const data = await postJson<{ reply: string }>('/api/ai/tutor', params);
  return data.reply;
}

export async function simplifyLessonText(params: {
  level: EducationLevel;
  grade: number;
  subjectName: string;
  lessonTitle: string;
  currentText: string;
  stepDepth: number;
}): Promise<string> {
  const data = await postJson<{ simplified: string }>('/api/ai/simplify', params);
  return data.simplified;
}

export async function evaluateFeynmanExplanation(params: {
  studentName: string;
  level: EducationLevel;
  grade: number;
  lessonTitle: string;
  lessonSummary: string[];
  studentExplanation: string;
}): Promise<FeynmanResult> {
  return postJson<FeynmanResult>('/api/ai/feynman', params);
}

export async function generateAiLesson(params: {
  level: EducationLevel;
  grade: number;
  stream?: HighSchoolStream;
  subjectName: string;
  term: TermNumber;
  lessonId: string;
  lessonTitle: string;
  language: 'ar' | 'fr' | 'en';
}): Promise<CurriculumLesson> {
  const data = await postJson<{ lesson: Omit<CurriculumLesson, 'id' | 'title' | 'term'> }>(
    '/api/ai/generate-lesson',
    params
  );
  return {
    ...data.lesson,
    id: params.lessonId,
    title: params.lessonTitle,
    term: params.term,
    isAiGenerated: true,
    hasFullContent: true,
  };
}
