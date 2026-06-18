# AI Interview Agent

The **AI Interview Agent** is an end-to-end, real-time AI-powered interview platform. It conducts automated technical and behavioral interviews by conversing with candidates using real-time voice capture, transcribing speech in real-time, executing intelligent follow-up questioning using a LangGraph-orchestrated LLM engine, and generating detailed structured evaluation reports.

---

## 🚀 Key Features

* **Real-Time Audio Capture**: Candidates record their answers directly in the browser. The system packages WebM audio blobs, encodes them, and sends them to the backend server via WebSockets.
* **Instant Speech-to-Text**: Utilizes the **Deepgram Nova-2 API** to transcribe candidate answers with high speed and precision.
* **Dynamic AI Interviewer (LangGraph Orchestrated)**: Rather than asking a static list of questions, the interviewer uses a custom-defined **LangGraph state workflow** and **OpenRouter (Gemini 2.5 Flash)** to adapt questions dynamically based on the candidate's resume profile, targeted role, experience level, and past conversation history.
* **Asynchronous Evaluation (BullMQ & Redis)**: Once an interview session concludes, a Redis-backed **BullMQ worker** automatically generates a structured scorecard grading the candidate's technical skills, communication, problem-solving, and confidence.
* **Recruiter Dashboard**: Shows candidate performance ratings, detailed feedback, strengths/weaknesses, and hiring recommendations in a clean, structured JSON format.

---

## 🛠️ Technology Stack

### Frontend (`apps/frontend`)
* **Framework**: Next.js 16 (App Router) & React 19
* **Styling**: TailwindCSS 4 (Utility-first) & Lucide Icons
* **Communication**: Socket.IO Client for real-time bi-directional streaming

### Backend (`apps/server`)
* **Runtime & Language**: Node.js, TypeScript, Express.js
* **Real-time Gateway**: Socket.IO Server
* **AI Orchestration**: LangChain & LangGraph (Zod state schema definition)
* **Databases**: MongoDB (via Mongoose) & Redis (token blacklists & queues)
* **Background Tasks**: BullMQ (Redis-backed job processor)

---

## 📁 Repository Structure

```text
Ai_Interview_Agent/
├── apps/
│   ├── frontend/        # Next.js web application (Candidate & Recruiter UI)
│   ├── server/          # Express & Socket.IO server, database models, BullMQ workers
│   └── uploads/         # Local folder for temporary uploads (e.g. resumes)
├── package.json         # Workspace root package configuration
└── package-lock.json
```

---

## ⚡ Getting Started

### 1. Prerequisites
* **Node.js** (v18 or higher recommended)
* **MongoDB** instance
* **Redis** server running (required for BullMQ jobs)
* **Deepgram API Key** (for speech-to-text transcription)
* **OpenRouter API Key** (or custom LLM credentials for LangGraph orchestrator)

### 2. Installation
Install all workspace dependencies from the root directory:
```bash
npm install
```

### 3. Environment Setup
Configure your environment variables inside both the frontend and server directories:
* In `apps/server/`, create a `.env` file (see `apps/server/.env.example` as a reference).
* In `apps/frontend/`, create a `.env` file.

### 4. Running the Application
To run the services concurrently in development mode:

* **Start the Server**:
  ```bash
  npm run dev --workspace=apps/server
  ```
* **Start the Frontend**:
  ```bash
  npm run dev --workspace=apps/frontend
  ```

---

## 📝 Detailed Architecture & Workflow

For a deep-dive technical description of the audio capturing, streaming websocket pipeline, LangGraph logic, and evaluation scoring, refer to the [ai_interview_process.md](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/ai_interview_process.md) document.
