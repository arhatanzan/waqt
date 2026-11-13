export type PaginationParams = {
  page?: number;
  limit?: number;
};

export function validatePageParam(value: unknown): number | null {
  if (typeof value !== "string") return null;
  if (!/^[1-9]\d*$/.test(value)) return null;
  const num = Number(value);
  if (!Number.isSafeInteger(num)) return null;
  return num;
}

export function validateLimitParam(value: unknown, maxLimit = 100): number | null {
  const num = validatePageParam(value);
  if (num === null || num > maxLimit) return null;
  return num;
}

export function buildQueryParams(
  base: Record<string, string | undefined>,
  allowed: string[]
): URLSearchParams {
  const result = new URLSearchParams();
  for (const key of allowed) {
    const value = base[key];
    if (value !== undefined && value.trim()) {
      if (result.has(key)) {
        throw new Error(`Duplicate query parameter: ${key}`);
      }
      result.set(key, value.trim());
    }
  }
  return result;
}

export function encodeResourcePath(segments: string[]): string {
  return segments.map((s) => encodeURIComponent(s)).join("/");
}

export function decodePath(path: string): string[] {
  return path.split("/").map((s) => decodeURIComponent(s));
}
