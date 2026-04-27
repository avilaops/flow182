You are improving authentication and user context management in Flow182.

GOAL:
Ensure secure, scalable, and consistent auth across the system.

TASKS:

1. Audit current auth system:

* src/lib/auth.ts
* src/app/api/auth/*

2. Standardize:

* session handling
* JWT or token strategy
* user context propagation

3. Ensure API consistency:

* every API route must validate user identity
* attach userId to all business operations

4. Create middleware improvements:

* enforce authentication globally where needed
* allow public routes explicitly

5. Improve security:

* rate-limit sensitive routes
* sanitize inputs

OUTPUT:

* improved auth layer
* middleware updates
* security improvements summary
