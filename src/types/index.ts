export type UserRole = 'ADMIN' | 'CLIENT' | 'FUTURE_STUDENT';
export type AccessTier = 'FREE' | 'CLIENT_ACTIVE' | 'COURSE_PRO' | 'VIP';

export interface User {
  id: number;
  login: string;
  email: string;
  fullName: string;
  role: UserRole;
  accessTier: AccessTier;
  isActive: boolean;
  notes: string;
  inviteToken?: string | null;
  createdAt: string;
}

export interface Subcategory {
  id: number;
  categoryId: number;
  name: string;
  sortOrder: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  subcategories: Subcategory[];
}

export interface ExerciseMedia {
  id: number;
  exerciseId: number;
  mediaType: 'video' | 'image';
  title: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  isPrivate: boolean;
  sortOrder: number;
  url: string;
  createdAt: string;
}

export interface Exercise {
  id: number;
  categoryId: number;
  categoryName?: string;
  subcategoryId: number | null;
  subcategoryName?: string | null;
  title: string;
  primaryMuscle: string;
  secondaryMuscles: string;
  equipment: string;
  exerciseType: string;
  difficulty: string;
  coverUrl: string;
  startingPosition: string;
  techniqueSteps: string[];
  breathing: string;
  amplitude: string;
  commonMistakes: string;
  trainerTips: string;
  accessTier: AccessTier;
  sortOrder: number;
  isPublished: boolean;
  media: ExerciseMedia[];
  createdAt: string;
  updatedAt: string;
}

export interface ProgramExerciseItem {
  id: number;
  programDayId: number;
  exerciseId: number;
  exerciseTitle: string;
  exerciseCoverUrl: string;
  primaryMuscle: string;
  equipment: string;
  setsCount: number;
  repsRange: string;
  workingWeight: string;
  restSeconds: number;
  trainerComment: string;
  sortOrder: number;
  videos: ExerciseMedia[];
}

export interface ProgramDay {
  id: number;
  programId: number;
  weekNumber: number;
  dayNumber: number;
  title: string;
  notes: string;
  sortOrder: number;
  exercises: ProgramExerciseItem[];
}

export interface Program {
  id: number;
  title: string;
  description: string;
  durationWeeks: number;
  goal: string;
  accessTier: AccessTier;
  isTemplate: boolean;
  days: ProgramDay[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutCompletion {
  id: number;
  assignmentId: number;
  programDayId: number;
  clientId: number;
  completedAt: string;
  clientComment: string;
  feelingRating: number;
}

export interface ProgramAssignment {
  id: number;
  programId: number;
  clientId: number;
  clientName?: string;
  clientLogin?: string;
  status: 'active' | 'completed' | 'paused';
  startDate: string;
  trainerNote: string;
  createdAt: string;
  program: Program;
  completions: WorkoutCompletion[];
}

export interface Article {
  id: number;
  category: string;
  title: string;
  summary: string;
  content: string;
  coverUrl: string;
  accessTier: AccessTier;
  isPublished: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Memo {
  id: number;
  title: string;
  category: string;
  content: string;
  accessTier: AccessTier;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface MonetizationProduct {
  id: number;
  title: string;
  productType: 'COURSE' | 'SUBSCRIPTION' | 'LIBRARY_ACCESS' | 'PROGRAM_PACK';
  description: string;
  priceRub: number;
  tierCode: AccessTier;
  isActive: boolean;
}
