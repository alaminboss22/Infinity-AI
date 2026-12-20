# MCP integration

The MCP client is implemented in `../services/mcp.service.js` and is exposed through the protected MCP routes.

## Security controls
- Only HTTPS endpoints are accepted; embedded credentials, fragments, localhost and local/internal address ranges are rejected.
- DNS results are checked and the HTTPS request is pinned to the validated public address to reduce DNS-rebinding risk.
- Administrators manage the server registry and discover tools.
- Per-user tool grants are denied by default and checked again immediately before execution.
- Chat execution is restricted to tools explicitly marked read-only and non-destructive, with an approval record that expires after five minutes and can be used once.
- MCP request timeouts and bounded response sizes are enforced.

## Limitations
MCP OAuth and server credentials, rich JSON Schema validation, and independent verification of a server's read-only annotation are not implemented. A server-provided annotation is not a security guarantee. Only connect endpoints that the account owner trusts, and do not send sensitive data to third-party tools.
