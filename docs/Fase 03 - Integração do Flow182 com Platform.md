You are integrating a Next.js SaaS app (Flow182) with an external AI Core platform.

Goal:
Replace internal AI logic with API calls to the platform.

Instructions:

1. Create a new client:
   /src/lib/platformClient.ts

2. Implement functions:

* runLLM(prompt)
* queryRAG(query)
* runMCP(tool, input)
* getTemplates()
* getTechnologies()

3. Each function must:

* Call the platform API
* Send headers:
  x-api-key
  x-app-id
* Handle errors and retries

4. Refactor existing code:

* Replace usage of:
  groq.ts
  ollama.ts
  llm-guard.ts

With:
platformClient

5. Keep business logic in Flow182:

* project creation
* user flows
* UI logic

6. Do NOT move:

* auth
* projects.ts
* github integration

Output:

* platformClient implementation
* refactored services
* diff of replaced logic
