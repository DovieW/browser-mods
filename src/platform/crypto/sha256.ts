const encoder = new TextEncoder();
const bytesToHex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
export async function sha256(text: string) {
  return bytesToHex(
    await crypto.subtle.digest("SHA-256", encoder.encode(text)),
  );
}
