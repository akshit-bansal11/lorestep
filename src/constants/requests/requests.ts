export const REQUEST_KINDS = ["watch-order", "change", "feature", "other"] as const;

export const REQUEST_STATUSES = ["open", "done"] as const;

export const REQUEST_LIMITS = {
  messageMin: 10,
  messageMax: 2000,
  pathMax: 200,
  emailMax: 320,
  /** Request body cap in bytes: 2000 characters of up to 4 bytes, escaped, plus the other fields. */
  bodyBytes: 16_384,
  /** Requests per inbox page. */
  pageSize: 20,
} as const;

/** A path on this site: one leading slash, no host, query, fragment or backslash. */
export const REQUEST_PATH_PATTERN = /^\/(?!\/)[A-Za-z0-9._~%/-]*$/;
