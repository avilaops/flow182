You are refactoring API and service layers in Flow182.

GOAL:
Create a clean separation between API routes and business logic.

TASKS:

1. Refactor all API routes in:

* src/app/api/**

2. Move business logic to:

* src/lib/services/*

3. Ensure:

* API routes ONLY handle:

  * request validation
  * calling services
  * returning responses

4. Standardize service layer:

* projectService
* userService
* integrationService
* llmService (currently internal, will later be replaced)

5. Enforce response format:
   {
   success: boolean,
   data?: any,
   error?: string
   }

OUTPUT:

* refactored API structure
* new service layer
* dependency map
