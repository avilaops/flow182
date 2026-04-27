You are preparing Flow182 for integration with an external AI Core platform.

GOAL:
Replace internal AI assumptions with abstraction layer.

TASKS:

1. Create abstraction layer:
   /src/lib/aiClient.ts

2. Define interface:

* runLLM(prompt)
* queryRAG(query)
* runMCP(tool, input)
* getTemplates()
* getTechnologies()

3. IMPORTANT:

* DO NOT implement platform calls yet
* Use mock implementations (in-memory or dummy responses)

4. Refactor system:

* Replace direct usage of:
  groq.ts
  ollama.ts
  llm-guard.ts

5. Ensure all AI usage now goes through aiClient abstraction

OUTPUT:

* aiClient abstraction layer
* mocked implementations
* refactored dependencies
