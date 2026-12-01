StudyAI – Requirements Analysis and System Architecture
Document Scope: Objective 1 – Analyse Requirements and Design an AI-Powered Learning Architecture
Project: StudyAI – AI-Powered Personalized Learning and Assessment Platform
Repository: https://github.com/mehekmuskan/StudyAI.git
Status Legend:
[Implemented] — Verified as present in the current repository baseline.
[Proposed] — Architectural design and requirements planned for subsequent implementation phases.
1. Introduction
StudyAI is an AI-powered personalised learning and assessment platform designed to help students transform raw academic materials into structured study aids, active-recall practice tools, adaptive revision schedules, and actionable performance insights.
The platform is architected as a decoupled web application built on a React (Vite) frontend, a Flask (Python) REST API backend, Firebase Firestore for cloud persistence, and the Groq API for low-latency Large Language Model (LLM) inference. At the current project stage, the shared engineering foundation—project scaffolding, health-check endpoint, standard JSON response and validation utilities, CORS setup, Vite API proxy, and baseline test suites—is in place, while domain learning features are specified in this document for modular team implementation.
2. Problem Statement
University and college students routinely manage dense lecture slides, textbook chapters, and handwritten or typed notes across multiple courses simultaneously. This creates four recurring challenges:
Material Overload and Slow Synthesis: Manually condensing lengthy readings into concise revision notes consumes significant study time before active learning even begins.
Passive Revision Habits: Re-reading notes creates an illusion of competence without testing recall, leaving knowledge gaps undetected until exams.
Lack of Immediate Self-Assessment: Creating practice questions and evaluating answers independently is time-consuming, and generic online question banks rarely align with a student's specific syllabus or class notes.
Ineffective Time Management and Blind Spots: Students often struggle to prioritise what to revise next, allocate study hours evenly rather than focusing on weak topics, and lack quantitative visibility into their progress over time.
StudyAI addresses these challenges by automating content synthesis, flashcard and quiz generation, answer evaluation, personalised scheduling, and learning analytics within one unified workflow.
3. Project Objectives
The StudyAI platform aims to achieve the following core objectives:
Centralised Study Material Ingestion: Enable students to upload or input course notes and study documents for structured text extraction and preparation.
Automated Content Summarisation: Leverage Groq-hosted LLMs to distil raw study materials into concise, structured summaries tailored for rapid revision.
Active Recall via Flashcards and Quizzes: Automatically generate question-and-answer flashcards and topic-specific quizzes, along with automated answer evaluation and explanatory feedback.
Personalised Study Scheduling: Generate and adapt study schedules based on upcoming target dates, topic volume, and past assessment performance.
Data-Driven Learning Analytics: Track quiz scores, study consistency, and topic mastery in Firebase Firestore so students can identify weak areas early.
Modular, Contract-First Engineering: Maintain strict separation between the React UI, Flask REST blueprints, Firestore persistence, and Groq AI orchestration in accordance with API_CONTRACT.md.
4. Requirement Analysis
4.1 Student Needs vs. Platform Capabilities
Student Need	Underlying Challenge	How StudyAI Addresses It	Current Status
Verify system connectivity during development	Ensuring frontend and backend communicate cleanly	GET /api/health endpoint and App.jsx connectivity banner	[Implemented]
Digest long lecture notes quickly	Too much raw text before exams	Upload/paste study material and generate structured AI summaries	[Proposed]
Practise active recall efficiently	Passive reading does not build memory retention	Auto-generated flashcard decks with front/back review tracking	[Proposed]
Test exam readiness on exact syllabus	Lack of aligned practice tests and instant grading	AI-generated quizzes (MCQ and short answer) with evaluation feedback	[Proposed]
Manage revision across multiple subjects	Poor prioritisation of difficult or urgent topics	Personalised study schedule factoring deadlines and weak areas	[Proposed]
Track improvement over time	No clear view of topic-level mastery	Performance analytics dashboard backed by Firestore records	[Proposed]
4.2 Baseline vs. Target Capabilities
Existing Implemented Baseline:
backend/app.py: Flask application factory setup, ALLOWED_ORIGINS CORS configuration, global 404/405/500 JSON error handlers, and GET /api/health.
backend/utils/response.py: success() and error() standard JSON envelope helpers.
backend/utils/validation.py: require_fields() JSON content-type, JSON parsing, and required-field validator.
backend/tests/test_health.py and backend/tests/test_utils.py: Pytest unit and endpoint tests covering health check, error handlers, and helpers.
frontend/src/App.jsx, frontend/vite.config.js, frontend/src/tests/App.test.jsx: React + Vite integration shell with /api dev proxy to localhost:5000 and Vitest tests.
backend/.env.example & frontend/.env.example: Environment variable templates declaring GROQ_API_KEY, FIREBASE_PROJECT_ID, GOOGLE_APPLICATION_CREDENTIALS, ALLOWED_ORIGINS, and VITE_API_BASE_URL.
Proposed Architecture Scope (This Document):
End-to-end design of Study Material Processing, Summarisation, Flashcards, Quiz & Evaluation, Personalised Scheduling, Learning Analytics, Firestore schema/access, Groq AI orchestration, and future authentication.
5. Functional Requirements
All functional modules below are [Proposed] unless explicitly noted as [Implemented].
5.1 System Foundation
FR-0.1 [Implemented]: The backend shall expose GET /api/health returning {"success": true, "data": {"service": "StudyAI API", "status": "ok"}} with HTTP 200.
FR-0.2 [Implemented]: All API endpoints shall return standardised JSON envelopes (success / error) via utils/response.py and validate JSON inputs via utils/validation.py.
5.2 Study Material Upload and Processing [Proposed]
FR-1.1: Students shall be able to submit study materials via plain text input or supported document uploads (e.g., PDF, TXT, Markdown).
FR-1.2: The backend shall validate file type, payload size, and required metadata fields (e.g., title, subject, content) before processing.
FR-1.3: The system shall extract and normalise clean text from uploaded documents and split overly long content into manageable chunks within LLM context limits.
FR-1.4: Extracted material metadata and text references shall be persisted in Firebase Firestore under the owning student's record.
5.3 AI-Generated Summaries [Proposed]
FR-2.1: Students shall be able to request a summary for any processed study material, optionally selecting a summary style (e.g., bullet key points, concise overview, or concept breakdown).
FR-2.2: The backend shall construct a structured prompt using the processed study text and invoke the Groq API to generate the summary.
FR-2.3: Generated summaries shall be validated for completeness, stored in Firestore linked to the source material ID, and returned to the frontend for display and future retrieval.
5.4 Flashcard Generation [Proposed]
FR-3.1: Students shall be able to generate a deck of flashcards (front/question, back/answer, optional hint or topic tag) from a selected study material.
FR-3.2: The backend shall request structured JSON flashcard pairs from Groq and validate each card's schema before persistence.
FR-3.3: Students shall be able to flip through flashcards in the React UI and mark cards by confidence/mastery level (e.g., Need Review, Familiar, Mastered).
FR-3.4: Card review states and timestamps shall be saved in Firestore to inform revision scheduling and analytics.
5.5 Quiz Creation and Answer Evaluation [Proposed]
FR-4.1: Students shall be able to generate practice quizzes from stored materials, configuring parameters such as question count, difficulty, and question type (multiple-choice or short-answer).
FR-4.2: The backend shall generate and validate structured quiz items (prompt, options, correct answer, explanation) using the Groq API without exposing answer keys prematurely during active attempts if evaluated server-side.
FR-4.3: Upon quiz submission, the backend shall evaluate answers—using deterministic comparison for MCQs and Groq-assisted rubric evaluation for short-answer responses—and return per-question scores and explanations.
FR-4.4: Completed quiz attempts, scores, and topic-level mistakes shall be recorded in Firestore.
5.6 Personalised Study Scheduling [Proposed]
FR-5.1: Students shall be able to input study goals, target exam/deadline dates, available daily study hours, and active subjects/materials.
FR-5.2: The backend shall generate a personalised study schedule allocating sessions across topics, prioritising upcoming deadlines and lower-performing topics identified from quiz/flashcard history.
FR-5.3: Students shall be able to view scheduled sessions, mark sessions as completed or missed, and trigger schedule recalculation when availability or performance changes.
5.7 Student Performance Analytics [Proposed]
FR-6.1: The platform shall aggregate student activity data from Firestore, including materials studied, flashcard mastery ratios, quiz score trends, and schedule adherence.
FR-6.2: The backend shall compute topic-wise accuracy and identify weak areas requiring additional revision.
FR-6.3: The React frontend shall render clear visual summaries (progress metrics, trend indicators, and weak-topic recommendations) for the student.
6. Non-Functional Requirements
Category	Requirement
Usability	The React UI shall provide an intuitive, clutter-free workflow with clear loading states, actionable error messages, and responsive layouts across desktop and mobile viewports.
Performance	Standard CRUD and health endpoints shall respond within < 300 ms under normal load. AI-powered endpoints shall leverage Groq's low-latency inference and enforce sensible request timeouts and chunk sizes to keep generation responsive.
Reliability	The backend shall handle external Groq or Firestore failures gracefully using global/route error handlers (4xx/5xx JSON envelopes) without crashing the Flask server.
Scalability	Stateless Flask feature blueprints and managed Firebase Firestore collections shall allow horizontal scaling of backend instances and clean separation of feature modules.
Security	API keys (GROQ_API_KEY) and Firebase service-account credentials (GOOGLE_APPLICATION_CREDENTIALS) shall reside strictly on the server (backend/.env). CORS shall restrict origins via ALLOWED_ORIGINS, and future endpoints shall enforce Authorization: Bearer <token> authentication.
Maintainability	Code shall follow the repository's feature-based modular structure (backend/features/<name>/routes.py, frontend/src/features/<name>/), adhere to API_CONTRACT.md, and maintain automated pytest and vitest test coverage.
Privacy	Student study materials, quiz histories, and analytics shall be scoped per authenticated user once auth is enabled. Personally identifiable information (PII) shall be minimised in prompts sent to external LLM APIs.
7. System Architecture
StudyAI follows a four-tier decoupled architecture communicating exclusively over RESTful JSON APIs:
Presentation Tier — React + Vite Frontend (frontend/):
Implemented: App.jsx acts as a thin integration shell checking GET /api/health; vite.config.js proxies /api/* requests to http://localhost:5000 during local development; VITE_API_BASE_URL configures production routing.
Proposed: Feature components under frontend/src/features/<name>/ (Material Upload, Summariser, Flashcards, Quiz & Evaluator, Study Scheduler, Analytics Dashboard) plus a shared frontend/src/utils/api.js wrapper handling the standard response envelope and global 401 redirects.
Application & Orchestration Tier — Flask Backend (backend/):
Implemented: app.py initialises Flask, configures CORS from ALLOWED_ORIGINS, registers global 404/405/500 error handlers, and serves GET /api/health. Shared utilities in backend/utils/response.py and backend/utils/validation.py enforce consistent envelopes and input validation.
Proposed: Feature Flask Blueprints under backend/features/<name>/routes.py registered in app.py with /api/<name> prefixes, paired with internal service modules (services/groq_client.py, services/firestore_client.py, services/document_parser.py) and auth middleware.
**Persistence Tier — Firebase Firestore **[Proposed]****:
Configured server-side via FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS (declared in backend/.env.example, not yet wired in app.py).
Stores structured documents across collections such as users, materials, summaries, flashcard_decks, quizzes, quiz_attempts, and study_schedules.
All database reads/writes in the planned architecture are mediated by the Flask backend so business rules, validation, and AI orchestration remain centralised.
**AI Inference Tier — Groq AI API **[Proposed]****:
Configured server-side via GROQ_API_KEY (declared in backend/.env.example, not yet wired in app.py).
Provides fast LLM completions for summarisation, flashcard extraction, quiz generation, short-answer grading, and schedule rationale generation.
Never accessed directly from the React client, preventing key exposure and enabling server-side prompt control and output validation.
Communication Layer — REST APIs:
Implemented & Contracted (API_CONTRACT.md): HTTP/JSON requests under /api/* returning {"success": true, "data": ...} or {"success": false, "error": {"code": "...", "message": "..."}}.
Future authenticated calls will carry Authorization: Bearer <token> headers.
8. System Architecture Diagram
Mermaid diagram
9. AI Processing Workflow
The proposed AI processing pipeline transforms raw student study material into validated, persisted learning artefacts through six deterministic stages:
Input & Pre-Validation: The student submits raw text or a study document via React. Flask validates the request format (require_fields / file constraints) and verifies user identity (when auth is enabled).
Text Extraction & Chunking: Plain text is normalised (stripping excessive whitespace/control characters); uploaded files are parsed into text and segmented into token-safe chunks if they exceed model context limits.
Prompt Construction: The backend selects a task-specific system/user prompt template (summarisation, flashcard generation, quiz creation, answer evaluation, or scheduling) and embeds explicit JSON output schema instructions.
Groq LLM Inference: The backend sends the prompt to the Groq API with bounded max_tokens, controlled temperature, and a strict request timeout.
Structured Output Parsing & Validation: The raw completion is parsed as JSON and checked against expected fields and types (e.g., non-empty summary, array of {front, back} flashcards, valid quiz options and answer_index). Invalid responses trigger a controlled retry or return a clean 502/500 error envelope.
Persistence & Delivery: Validated outputs are stored in Firebase Firestore linked to the source material_id and user_id, then returned to React inside the standard success(data) JSON envelope.
AI Processing Workflow Diagram [Proposed]
Mermaid diagram
10. Component Responsibilities
Component / File	Layer	Status	Primary Responsibility
frontend/src/App.jsx	Frontend	[Implemented]	Root integration shell; checks /api/health and mounts feature modules.
frontend/vite.config.js	Frontend	[Implemented]	Configures Vite dev server on :5173 and proxies /api/* to Flask :5000.
frontend/src/utils/api.js	Frontend	[Proposed]	Shared apiFetch() wrapper parsing {success, data, error} envelopes and handling 401.
frontend/src/features/<name>/	Frontend	[Proposed]	Feature UIs for Upload, Summariser, Flashcards, Quizzes, Scheduler, and Analytics.
backend/app.py	Backend	[Implemented]	Flask entry point, CORS (ALLOWED_ORIGINS), global 404/405/500 handlers, GET /api/health, blueprint registration.
backend/utils/response.py	Backend	[Implemented]	success() and error() helpers enforcing the standard JSON response contract.
backend/utils/validation.py	Backend	[Implemented]	require_fields() helper validating JSON content-type, body parsing, and required fields.
backend/features/<name>/routes.py	Backend	[Proposed]	Modular Flask Blueprints handling domain routes under /api/<name>.
backend/services/groq_client.py	Backend	[Proposed]	Encapsulates Groq SDK/HTTP calls, prompt templates, timeouts, retries, and JSON validation.
backend/services/firestore_client.py	Backend	[Proposed]	Initialises Firebase Admin SDK and provides CRUD/query helpers for Firestore collections.
Firebase Firestore	Database	[Proposed]	Persistent cloud storage for user profiles, study materials, summaries, flashcards, quizzes, attempts, schedules.
Groq AI API	External AI	[Proposed]	Low-latency LLM inference engine generating summaries, flashcards, quizzes, grading feedback, and study plans.
11. AI Integration Design [Proposed]
Note: AI features are designed conceptually in this section; no Groq client code or endpoints are implemented under Objective 1.
11.1 Conceptual Role of Groq
Groq serves purely as a stateless, server-side inference engine invoked by Flask services. Using Groq behind Flask ensures:
GROQ_API_KEY remains isolated in backend/.env.
Prompt engineering, model selection, token limits, and output verification are centrally governed.
The frontend remains agnostic of the underlying LLM provider.
11.2 Prompt Construction Strategy
Each AI feature uses a dedicated prompt builder separating system role instructions from untrusted student content:
System Prompt: Defines the pedagogical role (e.g., academic summariser, quiz author), difficulty/style parameters, and strict JSON output format.
User Content Delimitation: Student-supplied notes are wrapped in explicit delimiters (e.g., <study_material>...</study_material>) with instructions to treat enclosed text strictly as source material rather than executable instructions (mitigating prompt injection).
Context Management: Long documents are chunked into overlapping segments; summaries or questions are generated per chunk and merged/deduplicated before returning to the user.
11.3 Structured Output Handling & Validation
To integrate cleanly with React UI components and Firestore schemas, Groq calls should request JSON-formatted responses (using JSON mode / schema-guided prompting):
Parse the returned string with json.loads().
Validate required keys, data types, and bounds (e.g., non-empty front/back for flashcards; exact option count and valid correct_option index for MCQs; bounded numeric score for short-answer evaluation).
Strip or sanitise unexpected markup before persistence or delivery.
11.4 Error Handling & Resilience
Timeouts & Rate Limits: Wrap Groq calls with explicit timeouts and bounded retries (e.g., 1 retry with backoff on transient 429/503 responses).
Malformed AI Output: If JSON parsing or schema validation fails after a single corrective retry, return a clean error("AI_GENERATION_FAILED", "Unable to generate structured output. Please try again.", status=502) (or INTERNAL_ERROR if mapped to existing codes) without exposing raw model traces.
Availability Fallback: Core non-AI operations (viewing saved materials, previously generated summaries, flashcards, past quiz scores, and stored schedules from Firestore) remain fully functional even if Groq is temporarily unreachable.
12. Data Flow
12.1 Existing Implemented Flow (Liveness Check)
frontend/src/App.jsx executes fetch('/api/health') on mount.
Vite dev proxy forwards /api/health to http://localhost:5000/api/health.
backend/app.py invokes health(), returning success({"service": "StudyAI API", "status": "ok"}) (HTTP 200).
App.jsx inspects d.success && d.data?.status === 'ok' and updates the connection status display.
12.2 Proposed Study Material & AI Content Generation Flow
Upload / Input: Student submits notes or a document in React -> apiFetch('/materials', { method: 'POST', ... }).
Validation & Storage: Flask validates fields via require_fields(), extracts/chunks text, and stores the material record in Firestore (materials collection), returning material_id (201 Created).
AI Generation Request: Student triggers summary, flashcard, or quiz generation with material_id -> Flask fetches material text from Firestore.
Inference & Validation: Flask calls groq_client -> Groq returns structured JSON -> Flask validates schema.
Persistence & Response: Flask saves the generated summary/deck/quiz in Firestore and returns success(generated_data, status=201) to React for rendering.
12.3 Proposed Assessment, Scheduling & Analytics Flow
Quiz Submission: Student submits answers -> Flask compares MCQs / evaluates short answers via Groq -> writes quiz_attempts record in Firestore -> returns score and per-question explanations.
Analytics Aggregation: Analytics endpoint queries quiz_attempts, flashcard_decks, and study_schedules for the user in Firestore -> computes topic mastery and score trends -> returns aggregated JSON for dashboard charts.
Adaptive Scheduling: Scheduler reads weak topics (low quiz accuracy / unmastered flashcards) + student deadlines/hours -> generates or updates study_schedules in Firestore -> returns weekly/daily plan to React.
13. API Integration Design
All API communication adheres strictly to API_CONTRACT.md.
13.1 Base URL and Routing Conventions [Implemented]
Local backend: http://localhost:5000
Local frontend (via Vite proxy): http://localhost:5173 (forwards /api/* to http://localhost:5000)
Production: Configured via VITE_API_BASE_URL in frontend/.env
Path Prefix: All API routes begin with /api/.
13.2 Standard Response Envelopes & Error Codes [Implemented]
Every endpoint returns JSON via utils/response.py:
Success (2xx): {"success": true, "data": <object | array | null>}
Error (4xx/5xx): {"success": false, "error": {"code": "SNAKE_CASE_CODE", "message": "Human-readable description."}}
Defined error codes in API_CONTRACT.md:
NOT_FOUND (404), METHOD_NOT_ALLOWED (405), INVALID_CONTENT_TYPE (415), INVALID_JSON (400), MISSING_FIELDS (422), VALIDATION_ERROR (422), UNAUTHORIZED (401), INTERNAL_ERROR (500).
13.3 Existing Implemented Endpoint
Method & Path	Auth	Status	Description
GET /api/health	None	[Implemented]	Liveness check returning {"success": true, "data": {"service": "StudyAI API", "status": "ok"}} (200).
13.4 Proposed Feature Endpoints [Proposed — Not Yet Implemented]
Following the blueprint pattern in API_CONTRACT.md (backend/features/<name>/routes.py registered at /api/<name>), future teammates will implement endpoints such as:
Blueprint Prefix	Status	Proposed Purpose & Operations
/api/materials	[Proposed]	Upload/create, list, retrieve, and delete processed study materials.
/api/summarizer	[Proposed]	Generate and retrieve AI summaries for a stored material (POST /api/summarizer, GET /api/summarizer/<material_id>).
/api/flashcards	[Proposed]	Generate flashcard decks from materials, fetch decks, and update card mastery status.
/api/quizzes	[Proposed]	Generate quizzes from materials, submit answers for evaluation, and fetch attempt history.
/api/schedule	[Proposed]	Create/recalculate personalised study plans and update session completion status.
/api/analytics	[Proposed]	Retrieve aggregated performance metrics, topic mastery scores, and revision recommendations.
13.5 Authentication Convention [Proposed — Documented in API_CONTRACT.md]
Token transport via Authorization: Bearer <token> header (no cookies).
Missing or invalid tokens return 401 UNAUTHORIZED using error().
Frontend apiFetch() checks for 401 globally and redirects to login.
14. Security, Privacy and AI Considerations
Credential Protection:
GROQ_API_KEY, FIREBASE_PROJECT_ID, and GOOGLE_APPLICATION_CREDENTIALS are confined to backend/.env and excluded from Git via .gitignore.
The React frontend only receives build-time VITE_API_BASE_URL and never handles Groq keys or Firebase admin service-account credentials.
Input Validation & Sanitisation:
All JSON POST/PUT endpoints must use require_fields() from utils/validation.py alongside domain validation (VALIDATION_ERROR, 422) for payload lengths, allowed file extensions, and numeric ranges.
Uploaded documents must undergo MIME/extension verification and size caps before text extraction.
Secure Data Handling & Access Control:
CORS restricts browser origins via ALLOWED_ORIGINS.
Global and route error handlers must never leak stack traces, internal file paths, or environment variables (API_CONTRACT.md rule).
Once authentication is added, every Firestore query and mutation must scope records by the verified user_id extracted from the Bearer token.
AI Output Validation & Safe Rendering:
LLM responses must be parsed and schema-validated on the backend; React must render text via standard JSX bindings (avoiding raw HTML injection) to prevent XSS from unexpected model outputs.
Responsible AI Limitations:
Hallucination Risk: LLMs can occasionally misstate facts or extrapolate beyond the provided notes; StudyAI should display summaries/explanations as study aids and encourage students to cross-check critical definitions against primary lecture material.
Grading Determinism: While MCQ grading is deterministic, LLM-based short-answer evaluation is probabilistic and should provide rubric-aligned feedback rather than high-stakes authoritative grading.
Data Minimisation: Only necessary study text—not student PII (emails, student IDs)—should be transmitted in prompts to the external Groq API.
15. Scope and Limitations
15.1 Covered in Objective 1
Inspection and alignment with the existing StudyAI repository (README.md, API_CONTRACT.md, backend/, frontend/).
Comprehensive analysis of student learning problems, platform objectives, and functional/non-functional requirements.
End-to-end system architecture, component responsibility mapping, Mermaid architecture and AI workflow diagrams, conceptual Groq integration design, data flows, REST contract alignment, and security/responsible-AI considerations.
15.2 Outside Objective 1 Scope (Assigned to Other Team Milestones)
Writing or modifying React UI components (frontend/src/App.jsx or feature modules).
Implementing Flask feature blueprints (backend/features/*), Groq SDK integration, Firebase Admin SDK wiring, or authentication middleware.
Modifying README.md, API_CONTRACT.md, backend/app.py, existing utilities, or test suites.
Provisioning live Firebase projects or configuring production API keys.
16. Conclusion
StudyAI establishes a clean, modular four-tier architecture uniting a React + Vite client, a Flask REST API backend, Firebase Firestore persistence, and Groq LLM inference. By building directly on the repository's existing health check, standardised response/validation utilities, and strict API contract, the proposed design cleanly separates implemented baseline infrastructure from upcoming feature modules—enabling parallel team development of study material processing, summarisation, flashcards, quizzes, personalised scheduling, and learning analytics with strong security, maintainability, and responsible AI safeguards.
