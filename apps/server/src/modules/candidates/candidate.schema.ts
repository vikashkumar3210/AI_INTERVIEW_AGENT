import { z } from 'zod';

export const updateCandidateProfileSchema = {
  body: z.object({
    skills: z.array(z.string()).optional(),
    experience: z.array(
      z.object({
        title: z.string().min(1, 'Title is required'),
        company: z.string().min(1, 'Company is required'),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional(),
        current: z.boolean().default(false),
        description: z.string().optional(),
      })
    ).optional(),
    education: z.array(
      z.object({
        degree: z.string().min(1, 'Degree is required'),
        school: z.string().min(1, 'School is required'),
        fieldOfStudy: z.string().optional(),
        startYear: z.number().optional(),
        endYear: z.number().optional(),
      })
    ).optional(),
    projects: z.array(
      z.object({
        name: z.string().min(1, 'Project name is required'),
        description: z.string().optional(),
        technologies: z.array(z.string()).default([]),
        url: z.string().url().optional().or(z.literal('')),
      })
    ).optional(),
    certifications: z.array(z.string()).optional(),
  }),
};
