import { z } from "zod";

export type ApiOptions = {
  signal?: AbortSignal;
  baseUrl: string;
  responseSchema?: (response: unknown) => unknown;
};

async function parseResponse<T>(
  response: Response,
  schema: z.ZodType<T>,
  errorPrefix: string
): Promise<T> {
  const body: unknown = await response.json();

  if (!response.ok) {
    if (typeof body === "object" && body !== null && "error" in body) {
      const error = z.object({ error: z.string() }).safeParse(body);
      throw new Error(error.success ? error.data.error : `${errorPrefix} (${response.status}). Please try again.`);
    }
    throw new Error(`${errorPrefix} (${response.status}). Please try again.`);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    console.error(`Unexpected ${errorPrefix} response:`, body, parsed.error);
    throw new Error("The data provider returned an unexpected response. Please retry shortly.");
  }

  return parsed.data;
}

export async function fetchApi<T>(
  path: string,
  schema: z.ZodType<T>,
  options: ApiOptions
): Promise<T> {
  const response = await fetch(`${options.baseUrl}/${path}`, { signal: options.signal });
  return parseResponse(response, schema, "API request");
}

export async function fetchWithEnvelope<T>(
  path: string,
  schema: z.ZodType<T>,
  options: ApiOptions
): Promise<T> {
  const response = await fetch(`${options.baseUrl}/${path}`, { signal: options.signal });
  const envelopeSchema = z.object({ success: z.literal(true), data: schema });
  return parseResponse(response, envelopeSchema, "API request").then((data) => data.data);
}
