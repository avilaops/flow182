You are optimizing Flow182 for production scale.

GOAL:
Improve performance, observability, and readiness for multi-service architecture.

TASKS:

1. Add observability:

* log all API requests
* track latency per endpoint
* track errors centrally

2. Improve performance:

* add caching layer (in-memory or Redis-ready structure)
* optimize heavy DB queries
* reduce redundant API calls

3. Strengthen rate limiting:

* per user
* per endpoint
* prepare for external API quotas (future platform integration)

4. Improve structure:

* ensure stateless API design
* ensure horizontal scaling compatibility

5. Prepare for future:

* multi-tenant readiness
* external AI provider swapping via aiClient

OUTPUT:

* performance improvements
* observability system
* scaling readiness report
