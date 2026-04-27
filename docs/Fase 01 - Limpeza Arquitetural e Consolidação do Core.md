You are working on a production SaaS called Flow182 (Next.js fullstack app).

GOAL:
Stabilize and clean the architecture before adding new features.

TASKS:

1. Analyze the project structure:

* src/app
* src/lib
* src/app/api
* src/components

2. Identify and clean:

* duplicated logic
* unused files
* experimental scripts (rl_test.*, test_*.ps1, etc.)
* deprecated or orphan code

3. Normalize architecture:

* Ensure all business logic is in /src/lib
* Ensure API routes are thin controllers only
* Ensure UI logic stays in /src/app and /components

4. Standardize:

* naming conventions
* error handling patterns
* API response format (always { success, data, error })

OUTPUT:

* cleaned structure
* list of removed/archived files
* architecture notes
