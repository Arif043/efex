// Sound as a provider's voice takes and gives it: 16-bit numbers, as text in base64. The browser works with
// numbers between -1 and 1.

// What the microphone heard, as the text a line sends.
export function packed(samples) {
  const whole = Int16Array.from(samples, (sample) => Math.max(-1, Math.min(1, sample)) * 0x7fff);
  let bytes = "";
  for (const byte of new Uint8Array(whole.buffer)) bytes += String.fromCharCode(byte);
  return btoa(bytes);
}

// What a line received, as the numbers a speaker plays.
export function unpacked(text) {
  const bytes = Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));
  return Float32Array.from(new Int16Array(bytes.buffer, 0, bytes.length >> 1), (whole) => whole / 0x8000);
}
