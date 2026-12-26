export interface SourceRef {
  label: string;
  url: string;
  section: string;
}

export interface ModuleStep {
  id: string;
  title: string;
  input: string;
  operation: string;
  output: string;
  why: string;
  example: string;
  source: SourceRef;
  article?: string;
}

export interface ChapterGuide {
  chapterId: string;
  question: string;
  intuition: string;
  scope: string;
  inputs: { symbol: string; name: string; shape: string; meaning: string }[];
  modules: ModuleStep[];
  walkthrough: {
    title: string;
    formula?: string;
    explanation: string;
    substitution: string;
    result: string;
  }[];
  pitfalls: { myth: string; correction: string }[];
  connections: { target: string; label: string; relation: string }[];
  checkpoint: {
    question: string;
    options: string[];
    correctIndex: number;
    feedback: string[];
  };
  sources: SourceRef[];
}
