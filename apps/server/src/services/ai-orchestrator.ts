import { StateGraph, StateSchema, MessagesValue } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { BaseMessage, SystemMessage } from "@langchain/core/messages";
import { envs } from "../config/envs";
import { z } from "zod";

// Define the StateGraph structure and reducers using Zod via StateSchema
export const InterviewStateSchema = new StateSchema({
  messages: MessagesValue,
  roleType: z.string(),
  experienceLevel: z.string(),
  profileText: z.string(),
  customQuestions: z.string(),
  response: z.string().default(""),
});

export type InterviewState = typeof InterviewStateSchema.State;

export class AiOrchestrator {
  private graph: any;

  constructor() {
    const apiKey = envs.OPENROUTER_API_KEY;
    const hasValidKey = apiKey && apiKey !== 'your_openrouter_api_key_here';

    // If key is unconfigured, we will bypass the actual graph compilation to avoid validation errors
    if (!hasValidKey) {
      this.graph = null;
      return;
    }

    const chat = new ChatOpenAI({
      openAIApiKey: apiKey,
      configuration: {
        baseURL: "https://openrouter.ai/api/v1",
        defaultHeaders: {
          "HTTP-Referer": "https://github.com/civilguruji/Ai-Interview-Agent",
          "X-Title": "AI Interview Agent",
        }
      },
      modelName: envs.OPENROUTER_MODEL || "google/gemini-2.5-flash:free",
      temperature: 0.7,
    });

    // Node: Call LLM to respond to candidate and prepare next question
    const interviewerNode = async (state: InterviewState) => {
      const systemPrompt = `You are a professional and encouraging AI Technical Interviewer.
You are conducting a job interview with the candidate.

Interview Context:
- Role Type: ${state.roleType}
- Experience Level: ${state.experienceLevel}

Candidate Profile:
${state.profileText}

Scheduled Custom Questions (Use these as guidelines, adapting based on the conversation):
${state.customQuestions}

Conversation Guidelines:
1. Conduct a natural, interactive, back-and-forth professional conversation.
2. Ask only ONE question at a time.
3. Validate candidate answers, follow up on missing details or technical trade-offs, and guide them through the interview naturally.
4. Adapt your questions based on the candidate's answers and their profile.
5. Provide your response directly. Do not prefix with labels like 'Interviewer:' or 'AI:':`;

      const messages = [
        new SystemMessage(systemPrompt),
        ...state.messages
      ];

      const res = await chat.invoke(messages);
      
      return {
        response: res.content as string,
        messages: [res],
      };
    };

    // Construct the StateGraph
    const workflow = new StateGraph(InterviewStateSchema)
      .addNode("interviewer", interviewerNode)
      .addEdge("__start__", "interviewer")
      .addEdge("interviewer", "__end__");

    this.graph = workflow.compile();
  }

  /**
   * Orchestrates the state graph to determine the next interviewer question
   */
  public async getNextResponse(params: {
    messages: BaseMessage[];
    roleType: string;
    experienceLevel: string;
    profileText: string;
    customQuestions: string;
  }): Promise<string> {
    if (!this.graph) {
      throw new Error("LangGraph AI Orchestrator is not initialized due to missing OpenRouter credentials.");
    }

    const inputs = {
      messages: params.messages,
      roleType: params.roleType,
      experienceLevel: params.experienceLevel,
      profileText: params.profileText,
      customQuestions: params.customQuestions,
      response: "",
    };

    const result = await this.graph.invoke(inputs);
    return result.response;
  }
}

export default AiOrchestrator;
