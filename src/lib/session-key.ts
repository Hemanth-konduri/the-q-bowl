// Read at request time so builds do not require production credentials.
export function sessionKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) throw new Error("JWT_SECRET is required");
  return new TextEncoder().encode(secret);
}
