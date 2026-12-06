import { redis } from "./redis";

const FEED_VERSION_KEY = "listings:feed:v";

export async function getFeedVersion(): Promise<string> {
  const version = await redis.get(FEED_VERSION_KEY);
  if (version) return version;
  await redis.set(FEED_VERSION_KEY, "1");
  return "1";
}

export async function invalidateListingCache(listingId?: string | string[]): Promise<void> {
  const pipeline = redis.pipeline();
  pipeline.incr(FEED_VERSION_KEY); // Invalidates all paginated/filtered feed caches in O(1)
  const listingIds = typeof listingId === "string" ? [listingId] : listingId ?? [];
  for (const id of listingIds) {
    pipeline.del(`listing:${id}`, `listing:v2:${id}`); // Invalidates legacy and current detail cache entries
  }
  const results = await pipeline.exec();
  const failure = results?.find(([error]) => error)?.[0];
  if (failure) throw failure;
}

export async function getCached<T>(key: string): Promise<T | null> {
  const raw = await redis.get(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

export async function setCached(key: string, data: unknown, ttlSeconds: number): Promise<void> {
  await redis.set(key, JSON.stringify(data), "EX", ttlSeconds);
}
