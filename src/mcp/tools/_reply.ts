// Shared reply helpers. MCP tools return `content` arrays.
// We stringify JSON payloads so agents get consistent, parseable output.

export function ok(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

export function err(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: "text" as const, text: `error: ${msg}` }],
  };
}
