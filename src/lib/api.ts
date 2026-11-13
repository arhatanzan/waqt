import { z } from "zod";
import { fetchWithEnvelope } from "./fetch-client";
import { surahSchema, verseSchema } from "./models";

const UMMAH_API_BASE = "/api/ummah";

export const getSurahs = (signal?: AbortSignal) =>
  fetchWithEnvelope("quran/surahs", z.object({ surahs: z.array(surahSchema) }), { signal, baseUrl: UMMAH_API_BASE });

export const getReading = (kind: "surah" | "juz", number: number, signal?: AbortSignal) =>
  fetchWithEnvelope(`quran/${kind}/${number}`, z.object({ verses: z.array(verseSchema) }), { signal, baseUrl: UMMAH_API_BASE });

export const getTafsir = (key: string, signal?: AbortSignal) => {
  const [surah, ayah] = key.split(":");
  return fetchWithEnvelope(`tafsir/ibn_kathir/surah/${surah}/ayah/${ayah}`,
    z.object({ tafsir: z.object({ name: z.string(), text: z.string() }) }),
    { signal, baseUrl: UMMAH_API_BASE }
  );
};

export const getAyahAudio = (key: string, signal?: AbortSignal) => {
  const [surah, ayah] = key.split(":");
  return fetchWithEnvelope(`quran/surah/${surah}/ayah/${ayah}`, z.object({
    audio: z.array(z.object({ reciter_id: z.number(), ayah_audio: z.url().nullable().optional() })),
  }), { signal, baseUrl: UMMAH_API_BASE }).then((data) => data.audio.find((reciter) => reciter.reciter_id === 1)?.ayah_audio);
};
