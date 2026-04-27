You are refactoring a SaaS architecture into a multi-service system.

Context:

* Current project (Flow182) is a fullstack Next.js app with API routes and business logic.
* It contains modules like:

  * llm (groq.ts, ollama.ts, llm-guard.ts, llm-log.ts)
  * github integration
  * projects logic
  * validation, rate-limit, etc.

Goal:
Extract ALL reusable AI-related logic into a new standalone service called "platform".

Instructions:

1. Identify which modules belong to a shared AI Core:

   * LLM providers (groq, ollama)
   * LLM guardrails and logging
   * any reusable AI orchestration logic

2. Create a new folder structure for the platform service:
   /platform
   /src/modules/llm
   /src/modules/rag (empty for now)
   /src/modules/mcp (empty for now)
   /src/modules/templates (empty)
   /src/modules/technologies (empty)
   /src/api

3. Move and refactor code:

   * Make all modules stateless and API-driven
   * Remove any dependency on Next.js request objects
   * Convert logic into service functions

4. Prepare the platform to expose REST APIs (no UI)

Output:

* New folder structure
* Refactored modules
* Clear separation of concerns
