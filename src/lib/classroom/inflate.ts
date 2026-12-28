function asBuffer(data: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  return copy;
}

export async function inflateRaw(data: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream !== "undefined") {
    const ds = new DecompressionStream("deflate-raw");
    const stream = new Blob([asBuffer(data)]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  const zlib = await import("node:zlib");
  return asBuffer(zlib.inflateRawSync(data));
}

export async function inflateZlib(data: Uint8Array): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof DecompressionStream !== "undefined") {
    try {
      const ds = new DecompressionStream("deflate");
      const stream = new Blob([asBuffer(data)]).stream().pipeThrough(ds);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch {
      return inflateRaw(data);
    }
  }
  const zlib = await import("node:zlib");
  try {
    return asBuffer(zlib.inflateSync(data));
  } catch {
    return asBuffer(zlib.inflateRawSync(data));
  }
}
