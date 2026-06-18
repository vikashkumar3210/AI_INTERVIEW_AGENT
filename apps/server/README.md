# AI Interview Agent Server Backend

This documentation outlines the architecture, data flows, components, and API schema for the AI Interview Agent backend service. The server is built with Node.js, TypeScript, Express.js, MongoDB (via Mongoose), Redis (via ioredis), and Socket.IO.

---

## 1. System Architecture

The server adopts a layered clean architecture pattern ensuring a unidirectional dependency flow:
**Routes $\rightarrow$ Controllers $\rightarrow$ Services $\rightarrow$ Repositories $\rightarrow$ Database models**.

```mermaid
graph TD
    %% Clients
    Client[Candidate / Recruiter Web App] <-->|HTTP/REST| API[Express API Gateway]
    Client <-->|WebSocket / WebRTC| SocketIO[Socket.IO Server]

    %% Middleware & Gateway layer
    API -->|Auth / Rate Limit| Redis[Redis Cache & Rate Limiting]
    API -->|Routing| Controllers[Controllers]

    %% Application Layer
    Controllers --> Services[Service Layer]
    SocketIO --> SocketHandlers[Socket Event Handlers]
    SocketHandlers --> Services

    %% Services Orchestration
    Services --> Repositories[Repository Layer]
    Services --> JobQueue[BullMQ Queues]

    %% Integrations & Workers
    JobQueue --> Workers[BullMQ Workers]
    Workers --> FileStorage[Local Uploads / Cloudflare R2]
    Workers --> Services

    %% Storage Layer
    Repositories --> MongoDB[(MongoDB Database)]
    Services --> RedisSession[(Redis Session / Token Storage)]
```

### Architectural Pillars
1. **Clean Layered Design**: Controllers handle client transport request/response cycles. Services house core business logic. Repositories abstract Mongoose queries, isolating the database engine from business operations.
2. **Background Task Processing (BullMQ & Redis)**: Asynchronous and intensive computations, such as file reads, PDF transcript scraping, and scorecard generation, are delegated to Redis-backed BullMQ workers to prevent API request thread blockages.
3. **State & Security Control**: Access tokens are stateless, short-lived JWTs. Refresh tokens are tracked in MongoDB. Blacklisted access tokens (created during logout) are stored in Redis with an automated Time-To-Live (TTL) expiration matching the token's remaining lifespan.

---

## 2. Directory Structure

```
apps/server/src/
├── config/                  # Server environment and service clients configuration
├── database/                # Database entry connections and repository layers
│   └── models/              # Mongoose collection models & schemas
├── jobs/                    # BullMQ job scheduling & background processing workers
├── middleware/              # Authentication, schema validation, and logging middleware
├── modules/                 # Modular business features
│   ├── auth/                # Sign-up, login, refresh, logout, email verifications
│   ├── candidates/          # Candidate profile dashboard integrations
│   ├── recruiters/          # Recruiter dashboards and candidate list querying
│   ├── resumes/             # File uploads and background parsing workflows
│   ├── interviews/          # Room scheduling, sessions, and question lists
│   └── reports/             # Score breakdowns, qualitative reviews, and evaluation metrics
├── sockets/                 # Live socket connections and WebRTC communication handlers
├── utils/                   # Shared types, custom errors, and token helpers
├── app.ts                   # Express server config and API modules mounting
└── server.ts                # Server bootstrap entry point and shutdown hooks
```

### Key Core Files
* **[server.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/server.ts)**: Handles MongoDB/Redis connections, WebSockets attachment, worker scheduling, and `SIGTERM`/`SIGINT` graceful exit routines.
* **[app.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/app.ts)**: Express configuration registering CORS, Helmet, cookie-parsers, standard loggers, local upload routes, and health-check loops.
* **[sockets/socket.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/sockets/socket.ts)**: Decodes connection tokens, verifies user credentials, maintains room joins, broadcasts conversation events, relays WebRTC signaling streams, and finishes sessions.
* **[jobs/resume-worker.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/jobs/resume-worker.ts)**: Background job that reads PDF buffers and updates skills/experiences.
* **[jobs/report-worker.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/jobs/report-worker.ts)**: Evaluates complete transcripts and creates category scores.
* **[config/envs.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/config/envs.ts)**: Central Zod schemas verifying environment config variables.
* **[config/db.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/config/db.ts)**: Connects and closes Mongoose connections.
* **[config/redis.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/config/redis.ts)**: Connection lifecycle handlers for BullMQ and rate limits.
* **[config/r2.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/config/r2.ts)**: Cloudflare S3 SDK instance for asset storage.
* **[config/logger.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/config/logger.ts)**: Structured Pino logging setup.
* **[utils/api-error.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/utils/api-error.ts)**: Operational standard error formatting subclasses.
* **[utils/token.ts](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/utils/token.ts)**: Sign/verify routines for JWT tokens.

---

## 3. Database Schema

Mongoose indexes are structured to speed up candidate listings, query by credentials, and clean up expired refresh tokens.

```mermaid
erDiagram
    User ||--o| CandidateProfile : "has"
    User ||--o| RecruiterProfile : "has"
    User ||--o{ RefreshToken : "issues"
    CandidateProfile ||--o{ Resume : "uploads"
    Interview ||--|| User : "candidate"
    Interview ||--|| User : "recruiter"
    Interview ||--o{ Question : "contains"
    Interview ||--o{ InterviewSession : "tracks"
    InterviewSession ||--o{ Transcript : "records"
    Interview ||--o| Report : "generates"
    Report ||--o{ Evaluation : "contains"
```

### Models & Index Architecture
1. **[User](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/user.model.ts)**: Houses credentials. Indexes: `{ email: 1 }` (unique), `{ verificationToken: 1 }`, `{ resetPasswordToken: 1 }`.
2. **[CandidateProfile](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/candidate-profile.model.ts)**: Candidate skills, education, and experience. Indexes: `{ userId: 1 }` (unique), `{ skills: 1 }` (multikey index for quick skills matching).
3. **[RecruiterProfile](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/recruiter-profile.model.ts)**: Company data. Indexes: `{ userId: 1 }` (unique).
4. **[Resume](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/resume.model.ts)**: Upload metadata and raw/parsed strings. Indexes: `{ candidateId: 1 }`, `{ status: 1 }`.
5. **[Interview](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/interview.model.ts)**: Interview session metadata. Indexes: `{ recruiterId: 1, status: 1 }`, `{ candidateId: 1, status: 1 }`, `{ scheduledAt: 1 }`.
6. **[Question](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/question.model.ts)**: Category and difficulty scoring items. Indexes: `{ interviewId: 1 }`.
7. **[InterviewSession](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/interview-session.model.ts)**: Tracks live room web socket associations. Indexes: `{ interviewId: 1 }`, `{ socketId: 1 }`.
8. **[Transcript](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/transcript.model.ts)**: Records speech messages. Indexes: `{ sessionId: 1, timestamp: 1 }`.
9. **[Evaluation](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/evaluation.model.ts)**: Individual competency scorecards. Indexes: `{ interviewId: 1 }`.
10. **[Report](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/report.model.ts)**: Overall scores and strengths/weaknesses. Indexes: `{ interviewId: 1 }` (unique).
11. **[RefreshToken](file:///c:/Users/Vikash/Desktop/assignment_civilguruji/Ai_Interview_Agent/apps/server/src/database/models/refresh-token.model.ts)**: Keeps users logged in. Indexes: `{ token: 1 }` (unique), `{ expiresAt: 1 }` (Mongoose TTL index automatically removes expired tokens).

---

## 4. API Endpoint Blueprint

All endpoints are prefix-routed behind `/api/v1` and verified via Zod validation middleware.

### Authentication (`/auth`)
* `POST /register`: Registers new credentials (auto-verifies the account immediately).
* `POST /login`: Authenticates candidate/recruiter, issues short-lived JWT, sets secure HTTP-only refresh cookie.
* `POST /refresh`: Rotates cookies and provides fresh access tokens.
* `POST /logout`: Destroys active HTTP-only cookies and records blacklist markers in Redis.
* `GET /verify-email` (Deprecated): Previously verified a candidate or recruiter account via query token. Accounts are now auto-verified on creation.
* `POST /forgot-password`: Generates reset token and triggers support notifications.
* `POST /reset-password`: Commits new credentials to the verified token user.

### Candidate Profiles (`/candidates`)
* `GET /profile`: Retrieves the active logged-in candidate profile.
* `PUT /profile`: Modifies skill tags, work experience object lists, and school paths.

### Recruiter Profiles (`/recruiters`)
* `GET /profile`: Retrieves company details for the logged-in recruiter.
* `PUT /profile`: Modifies recruiter profile information.
* `GET /candidates`: Searches database candidate profiles and resumes by skills.

### Resume Repository (`/resumes`)
* `POST /upload`: Uploads a PDF resume (Multer memory buffer), saves it locally or to R2, and adds a `resume-parser` BullMQ job.
* `GET /`: Lists all resumes belonging to the candidate.
* `GET /:id`: Retrieves specific resume metadata and parsed JSON details.

### Interviews Console (`/interviews`)
* `POST /`: Creates an interview room, schedules date/time, and registers expectations.
* `GET /`: Lists scheduled and completed interviews for the user.
* `GET /:id`: Fetches detailed interview information (including question lists).
* `POST /:id/start`: Instantiates a new `InterviewSession` with status set to `active`.

### Reports & Evaluators (`/reports`)
* `GET /:interviewId`: Returns the generated report along with sub-evaluations and full transcripts. Returns 404 (with "not generated yet" body) if the background worker is still processing the report.

---

## 5. Background Jobs (BullMQ & Redis)

### Resume Parsing Flow
Asynchronously reads resume buffers, parses text, and synchronizes profile schemas.

```mermaid
flowchart TD
    Candidate[Candidate Web App] -->|POST /resumes/upload| Route[Express Upload Endpoint]
    Route -->|Write Buffer| Storage[Local FS / R2 Bucket]
    Route -->|Add job to queue| BullMQ[BullMQ: resume-parser]
    
    subgraph Worker Process
        Worker[BullMQ Workers] -->|Pulls job| PDF[pdf-parse Extraction]
        PDF -->|Extract Text| Parser[Mock Skill Extractor]
        Parser -->|Update Resume| MongoDB1[(MongoDB: Resume Model)]
        Parser -->|Sync Profiles| MongoDB2[(MongoDB: CandidateProfile)]
    end
```

### Report Generation Flow
Evaluates transcripts and outputs score breakdown cards.

```mermaid
flowchart TD
    Socket[Socket.io Server] -->|Client finish-interview| SocketHandler[Socket Handler]
    SocketHandler -->|Set session completed| MongoDB1[(MongoDB: InterviewSession)]
    SocketHandler -->|Add Job| Queue[BullMQ: report-generator]
    
    subgraph BullMQ Workers
        QueueWorker[Report Worker] -->|Fetch session transcripts| MongoDB2[(MongoDB: Transcripts)]
        MongoDB2 -->|Format text logs| NLP[Evaluation Parser]
        NLP -->|Calculate scores| MongoDB3[(MongoDB: Evaluations)]
        NLP -->|Generate summary & recommendation| MongoDB4[(MongoDB: Report)]
        NLP -->|Set status: completed| MongoDB5[(MongoDB: Interview)]
    end
```

---

## 6. Real-Time Socket.IO & WebRTC Flow

Interactive mock interview sessions communicate via WebSockets (Socket.IO client/server). The server acts as a message broker and WebRTC peer signaling coordinator.

### Event Protocol
* `join-interview` (Client $\rightarrow$ Server): Asserts auth parameters and joins room groups (`interview:ID` and `session:ID`).
* `joined` (Server $\rightarrow$ Client): Acknowledges successful room registration.
* `candidate-message` (Client $\rightarrow$ Server): Submits speech transcripts. The server writes the message to transcripts, broadcasts updates to recruiters, and schedules a simulated dynamic response.
* `interviewer-message` (Server $\rightarrow$ Client): Emits AI agent responses after a simulated thinking delay.
* `rtc-offer` / `rtc-answer` / `rtc-ice-candidate` (Relayed): Bidirectional WebRTC signaling packets forwarded to targeted user socket links.
* `finish-interview` (Client $\rightarrow$ Server): Flags active interview session status as `finished` and enqueues BullMQ report generation tasks.
* `interview-finished` (Server $\rightarrow$ Client): Redirects candidate interfaces.

### Interview Loop Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Candidate
    participant Server as Socket.IO Server
    participant DB as MongoDB Database
    participant Queue as BullMQ Queue
    actor Recruiter

    Candidate->>Server: Emit "join-interview" { interviewId, sessionId }
    Server->>DB: Fetch Interview & Session details
    Server->>Server: Authenticate user & Join room "session:sessionId"
    Server-->>Candidate: Emit "joined" confirmation

    rect rgb(20, 20, 40)
        Note over Candidate, Server: Live Speech/Chat Loop
        Candidate->>Server: Emit "candidate-message" { text }
        Server->>DB: Save transcript (speaker: candidate)
        Server-->>Recruiter: Broadcast "transcript-update"
        Note over Server: 1 second delay (Simulate Agent thought)
        Server->>DB: Save transcript (speaker: interviewer)
        Server-->>Candidate: Emit "interviewer-message" { text }
        Server-->>Recruiter: Broadcast "transcript-update"
    end

    rect rgb(40, 20, 20)
        Note over Candidate, Server: WebRTC P2P Signaling Relay
        Candidate->>Server: Emit "rtc-offer" / "rtc-ice-candidate"
        Server-->>Recruiter: Relay WebRTC offer / ICE Candidate to viewer
    end

    Candidate->>Server: Emit "finish-interview"
    Server->>DB: Update Session status to finished
    Server->>Queue: Enqueue report job (interviewId)
    Server-->>Candidate: Emit "interview-finished"
```

---

## 7. Local Development Guide

### Prerequisites
* **Node.js**: v18+ 
* **MongoDB**: Running instance locally or via Atlas.
* **Redis**: Running instance on port 6379.

### Environment Setup
Create a `.env` file in `apps/server/` copying variables from `.env.example`:
```env
PORT=5000
NODE_ENV=development
API_PREFIX=/api/v1
MONGODB_URI=mongodb://localhost:27017/ai-interview-platform
REDIS_URI=redis://localhost:6379
JWT_ACCESS_SECRET=your_super_secret_access_key
JWT_REFRESH_SECRET=your_super_secret_refresh_key
# Local Mock paths
UPLOADS_DIR=./uploads
```

### Installation & Run
Run the commands from the root workspace directory:
```bash
# Install root and workspace dependencies
npm install

# Start the Express and WebSockets server in hot-reload mode
npm run dev --workspace=apps/server
```
