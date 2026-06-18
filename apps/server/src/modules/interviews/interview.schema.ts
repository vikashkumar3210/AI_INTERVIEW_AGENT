import { z } from 'zod';

export const createInterviewSchema = {
  body: z.object({
    candidateId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid Candidate ID format'),
    title: z.string().min(1, 'Title is required'),
    roleType: z.enum(['hr', 'technical', 'system_design', 'coding']),
    experienceLevel: z.enum(['junior', 'mid', 'senior', 'lead']),
    scheduledAt: z.coerce.date(),
    questions: z.array(
      z.object({
        text: z.string().min(1, 'Question text is required'),
        expectedAnswer: z.string().min(1, 'Expected answer is required'),
        category: z.enum(['technical', 'hr', 'system_design', 'behavioral']),
        difficulty: z.enum(['easy', 'medium', 'hard']),
      })
    ).min(1, 'At least one question is required'),
  }),
};
