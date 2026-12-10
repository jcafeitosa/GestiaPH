// Keyboard-wedge (USB/HID) reader buffer. A wedge reader types the barcode as fast key presses and ends with Enter.
// Human typing is slower. This buffer tells the two apart by the gap between key presses. Pure: the caller passes
// each key's timestamp (event.timeStamp in the browser), so the logic is tested with a simulated clock.

/** Largest gap (ms) between two key presses that still counts as one scanner burst. */
export const WEDGE_MAX_INTER_KEY_MS = 50;
/** A PDF417 cédula is hundreds of characters; anything shorter than this is not an ID barcode. */
export const WEDGE_MIN_LENGTH = 40;
/** Hard cap so a long run of fast typing cannot grow the buffer without limit. */
export const WEDGE_MAX_LENGTH = 4096;

export type WedgeOptions = {
  maxInterKeyMs?: number;
  minLength?: number;
  maxLength?: number;
};

export class KeyboardWedgeBuffer {
  private readonly maxInterKeyMs: number;
  private readonly minLength: number;
  private readonly maxLength: number;
  private chars = "";
  private lastAt: number | null = null;
  // Set when the run grew past maxLength. The rest of the run is discarded, so a truncated string is never emitted.
  private overflow = false;

  constructor(options: WedgeOptions = {}) {
    this.maxInterKeyMs = options.maxInterKeyMs ?? WEDGE_MAX_INTER_KEY_MS;
    this.minLength = options.minLength ?? WEDGE_MIN_LENGTH;
    this.maxLength = options.maxLength ?? WEDGE_MAX_LENGTH;
  }

  /**
   * Feeds one key press. Returns the scanned string when Enter closes a scanner-like burst, otherwise null.
   * Keys longer than one character (Shift, Tab, arrows) are ignored and do not change the timing.
   */
  push(key: string, timestamp: number): string | null {
    if (key === "Enter") {
      const value = this.chars;
      const fastEnough = this.lastAt !== null && timestamp - this.lastAt <= this.maxInterKeyMs;
      const valid = fastEnough && !this.overflow && value.length >= this.minLength;
      this.reset();
      return valid ? value : null;
    }
    if (key.length !== 1) return null;

    const gap = this.lastAt === null ? Number.POSITIVE_INFINITY : timestamp - this.lastAt;
    this.lastAt = timestamp;
    // A pause (or an out-of-order timestamp) starts a new candidate burst; a fast key extends the current one.
    if (gap > this.maxInterKeyMs || gap < 0) {
      this.chars = key;
      this.overflow = false;
      return null;
    }
    if (this.overflow) return null;
    this.chars += key;
    if (this.chars.length > this.maxLength) {
      this.chars = "";
      this.overflow = true;
    }
    return null;
  }

  reset(): void {
    this.chars = "";
    this.lastAt = null;
    this.overflow = false;
  }
}
