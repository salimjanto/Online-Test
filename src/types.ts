export type QuestionType = "multiple_choice" | "multiple_select" | "true_false" | "short_answer" | "numeric" | "essay" | "fill_blank" | "matching" | "ordering";
export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options: string[];
  answer: string | string[];
  points: number;
  explanation?: string;
}
export interface Exam {
  id: string;
  title: string;
  description: string;
  duration: number;
  published: boolean;
  createdAt: string;
  questions: Question[];
  attempts: number;
  slug?: string;
}
export interface Branding {
  schoolName: string;
  appName: string;
  logo: string;
  accent: string;
}