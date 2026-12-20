# Middleware

The backend middleware includes:
- Authentication/session validation and role checks.
- Request rate limiting for selected authentication and AI endpoints.
- Helmet security headers and CORS origin checks.
- Route-level validation and ownership checks in controllers.

## Security notes
Cookie-based authentication uses an HttpOnly session cookie. Review CSRF protections before enabling cross-site cookie use or broadening CORS. Rate limits are currently process-local; multi-instance deployments should use a shared limiter. This project is still an early development build and requires a production security review, monitoring and backups before public launch.
