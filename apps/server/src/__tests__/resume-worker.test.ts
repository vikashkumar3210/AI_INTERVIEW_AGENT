import { parseResumeWithOpenRouter } from '../jobs/resume-worker';
import { envs } from '../config/envs';

// Backup env variables
const originalApiKey = envs.OPENROUTER_API_KEY;
const originalModel = envs.OPENROUTER_MODEL;

describe('OpenRouter Resume Parser tests', () => {
  beforeEach(() => {
    // Reset global fetch mock before each test
    global.fetch = jest.fn();
    envs.OPENROUTER_API_KEY = 'test_key';
    envs.OPENROUTER_MODEL = 'test_model';
  });

  afterAll(() => {
    envs.OPENROUTER_API_KEY = originalApiKey;
    envs.OPENROUTER_MODEL = originalModel;
  });

  it('should throw an error if OPENROUTER_API_KEY is missing or key is dummy placeholder', async () => {
    envs.OPENROUTER_API_KEY = '';
    await expect(parseResumeWithOpenRouter('Resume text')).rejects.toThrow(
      'OPENROUTER_API_KEY is not configured in the environment.'
    );

    envs.OPENROUTER_API_KEY = 'your_openrouter_api_key_here';
    await expect(parseResumeWithOpenRouter('Resume text')).rejects.toThrow(
      'OPENROUTER_API_KEY is not configured in the environment.'
    );
  });

  it('should successfully parse valid JSON returned from OpenRouter API', async () => {
    const mockResponse = {
      skills: ['NodeJS', 'React', 'TypeScript'],
      experience: [
        {
          title: 'Senior Developer',
          company: 'Tech Solutions',
          startDate: '2021-01-01',
          endDate: '2023-05-01',
          current: false,
          description: 'Working on full-stack systems.'
        }
      ],
      education: [
        {
          degree: 'B.S. in Computer Science',
          school: 'State University',
          fieldOfStudy: 'Computer Science',
          startYear: 2017,
          endYear: 2021
        }
      ],
      projects: [
        {
          name: 'AI Chatbot',
          description: 'A chatbot powered by LLMs',
          technologies: ['Python', 'LangChain'],
          url: 'https://github.com/test/chatbot'
        }
      ],
      certifications: ['AWS Cloud Practitioner']
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify(mockResponse)
            }
          }
        ]
      })
    });

    const result = await parseResumeWithOpenRouter('Dummy resume text');

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(result.skills).toEqual(['NodeJS', 'React', 'TypeScript']);
    expect(result.experience).toHaveLength(1);
    expect(result.experience[0].title).toBe('Senior Developer');
    expect(result.experience[0].company).toBe('Tech Solutions');
    expect(result.experience[0].startDate).toBeInstanceOf(Date);
    expect(result.experience[0].current).toBe(false);
    expect(result.education).toHaveLength(1);
    expect(result.education[0].school).toBe('State University');
    expect(result.projects).toHaveLength(1);
    expect(result.projects![0].name).toBe('AI Chatbot');
    expect(result.certifications).toEqual(['AWS Cloud Practitioner']);
  });

  it('should successfully clean and parse JSON wrapped in markdown code blocks', async () => {
    const mockResponse = {
      skills: ['Vue', 'Express'],
      experience: [],
      education: [],
      projects: [],
      certifications: []
    };

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: `\`\`\`json
${JSON.stringify(mockResponse)}
\`\`\``
            }
          }
        ]
      })
    });

    const result = await parseResumeWithOpenRouter('Dummy resume text');

    expect(result.skills).toEqual(['Vue', 'Express']);
    expect(result.experience).toEqual([]);
  });

  it('should throw an error if OpenRouter API response is not ok', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error'
    });

    await expect(parseResumeWithOpenRouter('Resume text')).rejects.toThrow(
      'OpenRouter API call failed: 500 - Internal Server Error'
    );
  });

  it('should throw an error if the model returns malformed JSON', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: 'This is not JSON code'
            }
          }
        ]
      })
    });

    await expect(parseResumeWithOpenRouter('Resume text')).rejects.toThrow(
      /Invalid JSON returned from LLM/
    );
  });
});
