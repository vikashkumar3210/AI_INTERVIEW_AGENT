import { z } from 'zod';

export const updateRecruiterProfileSchema = {
  body: z.object({
    company: z.string().min(1, 'Company name is required'),
    position: z.string().min(1, 'Position is required'),
  }),
};
