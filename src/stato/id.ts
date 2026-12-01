// Ids of the boards in the device's archive. crypto.randomUUID exists only in secure contexts
// (https or localhost): on a phone opening the preview over plain http on the LAN it is missing,
// so the id is built from getRandomValues, which is always there.
export function nuovoIdLavagna(): string {
  const byte = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(byte, (b) => b.toString(16).padStart(2, '0')).join('');
}
