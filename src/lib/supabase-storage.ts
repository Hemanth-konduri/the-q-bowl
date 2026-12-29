import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
let client: ReturnType<typeof createClient> | undefined;

export function getStorage() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !key) throw new Error("Configure Supabase storage");
  client ??= createClient(SUPABASE_URL, key, { auth: { persistSession: false } });
  return client.storage;
}

export const BUCKET_NAME = "qbowl-assets";

let isBucketVerified = false;

/**
 * Ensures that the storage bucket exists and is public.
 */
export async function ensureBucketExists(): Promise<boolean> {
  if (isBucketVerified) return true;
  try {
    const { data: buckets, error: listError } = await getStorage().listBuckets();
    if (!listError && buckets && buckets.some((b) => b.name === BUCKET_NAME)) {
      isBucketVerified = true;
      return true;
    }

    const { error: createError } = await getStorage().createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: 10485760, // 10MB
    });

    if (!createError || createError.message?.includes("already exists")) {
      await getStorage().updateBucket(BUCKET_NAME, { public: true });
      isBucketVerified = true;
      return true;
    }

    console.warn("Supabase Storage bucket creation warning:", createError.message);
    return false;
  } catch (err) {
    console.warn("Failed to ensure storage bucket exists:", err);
    return false;
  }
}

/**
 * Get the direct public URL for a file stored in Supabase Storage.
 */
export function getStoragePublicUrl(filePath: string): string {
  if (!filePath) return "";
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }
  const cleanPath = filePath.replace(/^\/+/, "");
  if (!SUPABASE_URL) return "";
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${cleanPath}`;
}

/**
 * Get the safe internal document viewer URL that handles fallback gracefully.
 */
export function getDocumentViewUrl(filePath: string): string {
  if (!filePath) return "";
  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }
  const cleanPath = filePath.replace(/^\/+/, "");
  return `/api/admin/documents/view?path=${encodeURIComponent(cleanPath)}`;
}

/**
 * Permanently delete a file from Supabase Storage given its URL or relative path.
 */
export async function deleteStorageFile(urlOrPath: string): Promise<boolean> {
  if (!urlOrPath) return false;
  try {
    let filePath = urlOrPath;
    if (urlOrPath.includes(`/storage/v1/object/public/${BUCKET_NAME}/`)) {
      filePath = urlOrPath.split(`/storage/v1/object/public/${BUCKET_NAME}/`)[1];
    } else if (urlOrPath.includes(`${BUCKET_NAME}/`)) {
      filePath = urlOrPath.split(`${BUCKET_NAME}/`)[1];
    }
    const cleanPath = filePath.replace(/^\/+/, "");
    if (cleanPath) {
      const { error } = await getStorage().from(BUCKET_NAME).remove([cleanPath]);
      if (error) {
        console.warn("Supabase file removal warning:", error.message);
        return false;
      }
      return true;
    }
  } catch (err) {
    console.warn("Failed to delete file from Supabase storage:", err);
  }
  return false;
}

