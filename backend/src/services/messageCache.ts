import * as crypto from "crypto";
import type { firestore } from "firebase-admin";
import { getFirestore } from "../firebase/firebaseAdmin";

export interface MessageCacheEntry {
  occasion: string;
  relationship: string;
  messages: string[];
}

export interface MessageCache {
  get(key: string): Promise<string[] | null>;
  set(key: string, entry: MessageCacheEntry): Promise<void>;
}

export function hashCacheKey(key: string): string {
  return crypto.createHash("sha256").update(key).digest("hex");
}

export const noopMessageCache: MessageCache = {
  async get(): Promise<string[] | null> {
    return null;
  },
  async set(): Promise<void> {
    // Intentionally no-op: used when no cache backend is configured/available.
  },
};

export function createFirestoreMessageCache(
  db: firestore.Firestore,
): MessageCache {
  const collection = db.collection("messageCache");

  return {
    async get(key: string): Promise<string[] | null> {
      const docRef = collection.doc(hashCacheKey(key));
      const snapshot = await docRef.get();
      if (!snapshot.exists) {
        return null;
      }

      const currentHitCount = (snapshot.get("hitCount") as number) ?? 0;
      docRef.update({ hitCount: currentHitCount + 1 }).catch((err) => {
        console.error("messageCache: failed to increment hitCount", {
          message: (err as Error).message,
        });
      });

      return (snapshot.get("messages") as string[] | undefined) ?? null;
    },

    async set(key: string, entry: MessageCacheEntry): Promise<void> {
      const docRef = collection.doc(hashCacheKey(key));
      await docRef.set({
        occasion: entry.occasion,
        relationship: entry.relationship,
        messages: entry.messages,
        createdAt: new Date(),
        hitCount: 0,
      });
    },
  };
}

let loggedInitFailure = false;
let defaultCacheInstance: MessageCache | null = null;

export function getDefaultMessageCache(): MessageCache {
  if (defaultCacheInstance) {
    return defaultCacheInstance;
  }

  try {
    const db = getFirestore();
    defaultCacheInstance = createFirestoreMessageCache(db);
  } catch (err) {
    if (!loggedInitFailure) {
      console.error(
        "messageCache: Firebase Admin unavailable, falling back to a no-op cache",
        { message: (err as Error).message },
      );
      loggedInitFailure = true;
    }
    defaultCacheInstance = noopMessageCache;
  }

  return defaultCacheInstance;
}
