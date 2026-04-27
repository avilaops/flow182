You are implementing the intelligence layer of an AI platform.

Goal:
Build RAG and MCP modules.

Instructions:

1. RAG Module:

* Use vector embeddings

* Store in a database (Postgres or similar)

* Implement:

  * ingestDocuments()
  * queryRelevantContext()

* Endpoint:
  POST /api/rag/query

2. MCP Module (tool execution):

* Define a tool registry:

  * create_github_repo
  * create_project
  * send_email (mock)

* Implement:
  runTool(toolName, input)

* Endpoint:
  POST /api/mcp/run

3. Ensure:

* Tools are isolated and reusable
* RAG returns structured context
* Logging of all operations

4. No UI, only services and APIs.

Output:

* RAG service
* MCP engine
* tool registry
* API handlers
