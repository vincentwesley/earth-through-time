// Downloads with a progress callback, so the loading screen can show how much of the plate model has arrived.

/** Reads a response body to the end, calling `onBytes` with each chunk's size. */
export async function readWithProgress(res: Response, onBytes: (n: number) => void): Promise<ArrayBuffer> {
  if (!res.body) {
    const buf = await res.arrayBuffer();
    onBytes(buf.byteLength);
    return buf;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.byteLength;
    onBytes(value.byteLength);
  }
  const out = new Uint8Array(length);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out.buffer;
}

/** "4.2 of 9.5 MB" and a 0-100 percentage; `loaded` past `total` (e.g. a different encoding) is capped. */
export function progressOf(loaded: number, total: number): { text: string; percent: number } {
  const shown = Math.min(loaded, total);
  const mb = (n: number) => (n / 1e6).toFixed(1);
  return {
    text: `${mb(shown)} of ${mb(total)} MB`,
    percent: total > 0 ? Math.round((shown / total) * 100) : 0,
  };
}
