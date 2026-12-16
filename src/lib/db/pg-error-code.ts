/**
 * The first string `field` on a failed query's error or a few `cause` links down: Drizzle wraps the
 * driver's error.
 */
function pgErrorField(error: unknown, field: "code" | "constraint"): string | undefined {
  let current = error;
  for (let depth = 0; depth < 4; depth += 1) {
    if (typeof current !== "object" || current === null) return undefined;
    const value: unknown = Reflect.get(current, field);
    if (typeof value === "string") return value;
    current = "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

/** The Postgres SQLSTATE behind a failed query, or undefined. */
export function pgErrorCode(error: unknown): string | undefined {
  return pgErrorField(error, "code");
}

/** The name of the constraint a failed query violated, or undefined. */
export function pgConstraint(error: unknown): string | undefined {
  return pgErrorField(error, "constraint");
}
