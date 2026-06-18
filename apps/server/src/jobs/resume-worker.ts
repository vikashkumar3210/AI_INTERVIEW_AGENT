import fs from 'fs';
import { Worker, Job } from 'bullmq';
import { PDFParse } from 'pdf-parse';
import { getRedisClient } from '../config/redis';
import { envs } from '../config/envs';
import { Resume } from '../database/models/resume.model';
import { CandidateProfile } from '../database/models/candidate-profile.model';
import { logger } from '../config/logger';

const parseSafeDate = (val: any): Date | undefined => {
  if (!val) return undefined;
  const d = new Date(val);
  return isNaN(d.getTime()) ? undefined : d;
};

export const parseResumeWithOpenRouter = async (text: string): Promise<{
  skills: string[];
  experience: any[];
  education: any[];
  projects?: any[];
  certifications?: string[];
}> => {
  const apiKey = envs.OPENROUTER_API_KEY;
  if (!apiKey || apiKey === 'your_openrouter_api_key_here') {
    throw new Error('OPENROUTER_API_KEY is not configured in the environment.');
  }

  const model = 'openrouter/free';
  logger.info(`🤖 Sending resume text to OpenRouter using model ${model}...`);

  const prompt = `You are an expert resume parsing assistant. Analyze the resume text below and extract candidate information into structured JSON.
Return a single JSON object. Ensure the format matches the JSON schema:
{
  "skills": ["string"],
  "experience": [
    {
      "title": "string",
      "company": "string",
      "startDate": "YYYY-MM-DD",
      "endDate": "YYYY-MM-DD",
      "current": boolean,
      "description": "string"
    }
  ],
  "education": [
    {
      "degree": "string",
      "school": "string",
      "fieldOfStudy": "string",
      "startYear": number,
      "endYear": number
    }
  ],
  "projects": [
    {
      "name": "string",
      "description": "string",
      "technologies": ["string"],
      "url": "string"
    }
  ],
  "certifications": ["string"]
}

Rules:
1. Provide the JSON object ONLY.
2. Do not wrap the JSON object in markdown blocks or HTML tags (e.g. do not output \`\`\`json).
3. If some fields are missing in the resume text, omit them or provide empty arrays.
4. Ensure dates and years are parsed as accurately as possible. If startYear or endYear cannot be parsed as a number, omit the field.
5. All fields must be clean and not contain placeholder data.
6. Don't Hallucinate anything if not found in the resume text.

Resume text:
${text}`;

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://github.com/civilguruji/Ai-Interview-Agent',
      'X-Title': 'AI Interview Agent',
    },
    body: JSON.stringify({
      model: model,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenRouter API call failed: ${response.status} - ${errorText}`);
  }

  const data = (await response.json()) as any;
  const content = data?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('Empty response received from OpenRouter');
  }

  // Clean JSON response from potential markdown wrapping
  let cleanedContent = content.trim();
  if (cleanedContent.startsWith('```json')) {
    cleanedContent = cleanedContent.substring(7);
  } else if (cleanedContent.startsWith('```')) {
    cleanedContent = cleanedContent.substring(3);
  }
  if (cleanedContent.endsWith('```')) {
    cleanedContent = cleanedContent.substring(0, cleanedContent.length - 3);
  }
  cleanedContent = cleanedContent.trim();

  try {
    const parsed = JSON.parse(cleanedContent);
    // Sanitize structure to ensure arrays exist
    return {
      skills: Array.isArray(parsed.skills) ? parsed.skills : [],
      experience: Array.isArray(parsed.experience)
        ? parsed.experience.map((exp: any) => ({
          title: typeof exp.title === 'string' ? exp.title : 'Software Engineer',
          company: typeof exp.company === 'string' ? exp.company : 'Company',
          startDate: parseSafeDate(exp.startDate),
          endDate: parseSafeDate(exp.endDate),
          current: typeof exp.current === 'boolean' ? exp.current : false,
          description: typeof exp.description === 'string' ? exp.description : '',
        }))
        : [],
      education: Array.isArray(parsed.education)
        ? parsed.education.map((edu: any) => ({
          degree: typeof edu.degree === 'string' ? edu.degree : 'Degree',
          school: typeof edu.school === 'string' ? edu.school : 'School',
          fieldOfStudy: typeof edu.fieldOfStudy === 'string' ? edu.fieldOfStudy : undefined,
          startYear: typeof edu.startYear === 'number' ? edu.startYear : undefined,
          endYear: typeof edu.endYear === 'number' ? edu.endYear : undefined,
        }))
        : [],
      projects: Array.isArray(parsed.projects)
        ? parsed.projects.map((proj: any) => ({
          name: typeof proj.name === 'string' ? proj.name : 'Project',
          description: typeof proj.description === 'string' ? proj.description : undefined,
          technologies: Array.isArray(proj.technologies) ? proj.technologies : [],
          url: typeof proj.url === 'string' ? proj.url : undefined,
        }))
        : [],
      certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
    };
  } catch (err: any) {
    logger.error(`Failed to parse LLM response: ${content}`);
    throw new Error(`Invalid JSON returned from LLM: ${err.message}`);
  }
};

export const initResumeWorker = () => {
  const connection = getRedisClient() as any;

  const worker = new Worker(
    'resume-parser',
    async (job: Job) => {
      const { resumeId, fileKey, fileName } = job.data;
      logger.info(`📄 Parsing resume ${resumeId} (file: ${fileName})...`);

      const resume = await Resume.findById(resumeId);
      if (!resume) {
        throw new Error(`Resume ${resumeId} not found in DB`);
      }

      try {
        resume.status = 'processing';
        await resume.save();

        if (!fs.existsSync(fileKey)) {
          throw new Error(`Resume file not found locally: ${fileKey}`);
        }
        const fileBuffer = fs.readFileSync(fileKey);

        const parser = new PDFParse({ data: fileBuffer });
        const pdfData = await parser.getText();
        const rawText = pdfData.text;
        await parser.destroy();

        const parsedData = await parseResumeWithOpenRouter(rawText);

        resume.rawText = rawText;
        resume.parsedContent = parsedData;
        resume.status = 'parsed';
        await resume.save();

        const candidateProfile = await CandidateProfile.findOne({ userId: resume.candidateId });
        if (candidateProfile) {
          const existingSkills = new Set(candidateProfile.skills.map(s => s.toLowerCase()));
          parsedData.skills.forEach(s => existingSkills.add(s.toLowerCase()));
          candidateProfile.skills = Array.from(existingSkills);

          if (candidateProfile.experience.length === 0 && parsedData.experience.length > 0) {
            candidateProfile.experience = parsedData.experience;
          }
          if (candidateProfile.education.length === 0 && parsedData.education.length > 0) {
            candidateProfile.education = parsedData.education;
          }
          if (candidateProfile.projects && candidateProfile.projects.length === 0 && parsedData.projects && parsedData.projects.length > 0) {
            candidateProfile.projects = parsedData.projects;
          }
          if (candidateProfile.certifications && candidateProfile.certifications.length === 0 && parsedData.certifications && parsedData.certifications.length > 0) {
            candidateProfile.certifications = parsedData.certifications;
          }

          await candidateProfile.save();
        }

        logger.info(`✅ Successfully parsed resume ${resumeId}.`);
      } catch (err: any) {
        logger.error(err, `❌ Failed to parse resume ${resumeId}:`);
        resume.status = 'failed';
        await resume.save();
        throw err;
      } finally {
        try {
          if (fs.existsSync(fileKey)) {
            fs.unlinkSync(fileKey);
            logger.info(`🗑️ Deleted local resume file: ${fileKey}`);
          }
        } catch (unlinkErr) {
          logger.error(unlinkErr, `⚠️ Failed to delete local resume file during cleanup: ${fileKey}`);
        }
      }
    },
    { connection }
  );

  worker.on('failed', (job, err) => {
    logger.error(`❌ Job ${job?.id} failed with error: ${err.message}`);
  });

  return worker;
};
export default initResumeWorker;
