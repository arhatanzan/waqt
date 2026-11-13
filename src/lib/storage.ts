import { z } from "zod";

export class StorageError extends Error {
  constructor(operation: string, message: string) {
    super(`${operation}: ${message}`);
    this.name = "StorageError";
  }
}

export function readStorage<T>(
  key: string,
  schema: z.ZodType<T>,
  fallback: T
): T {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const value = JSON.parse(saved);
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      throw new Error(`Invalid stored data: ${parsed.error.message}`);
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof StorageError) throw error;
    throw new StorageError("Read", error instanceof Error ? error.message : "Unknown error");
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    throw new StorageError("Write", error instanceof Error ? error.message : "Storage quota exceeded or disabled");
  }
}

export function removeStorage(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    throw new StorageError("Remove", error instanceof Error ? error.message : "Unknown error");
  }
}

export function clearStorage(): void {
  try {
    localStorage.clear();
  } catch (error) {
    throw new StorageError("Clear", error instanceof Error ? error.message : "Unknown error");
  }
}

export function storageSize(): number {
  let size = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key) {
      const item = localStorage.getItem(key);
      if (item) size += key.length + item.length;
    }
  }
  return size;
}
