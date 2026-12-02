import { parseHls, type VideoStream } from "../domain/video";

const playlistLimit = 512 * 1024;

async function read(url: string, signal: AbortSignal) {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
    credentials: "omit",
    redirect: "error",
  });
  if (!response.ok || !response.body)
    throw Error("The video host refused access to part of this stream.");
  return response.body;
}

async function readPlaylist(address: URL, signal: AbortSignal) {
  const body = (await read(address.href, signal)).getReader();
  const decode = new TextDecoder();
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await body.read();
      if (done) break;
      size += value.byteLength;
      if (size > playlistLimit) throw Error("This playlist is too large.");
      text += decode.decode(value, { stream: true });
    }
    return parseHls(text + decode.decode(), address);
  } finally {
    await body.cancel().catch(() => {});
    body.releaseLock();
  }
}

export async function prepareStream(
  address: URL,
  signal: AbortSignal,
): Promise<VideoStream> {
  const plan = await readPlaylist(address, signal);
  if (plan.parts) return plan;
  if (!plan.variant) throw Error("This playlist has no supported stream.");
  const media = await readPlaylist(new URL(plan.variant), signal);
  if (!media.parts)
    throw Error("This playlist has more than one level of stream selection.");
  return media;
}

type Output = {
  write: (data: Uint8Array<ArrayBuffer>) => Promise<void>;
  close: () => Promise<void>;
  abort: () => Promise<void>;
};

export async function saveStream(
  plan: VideoStream,
  file: Output,
  signal: AbortSignal,
  progress: (complete: number) => void,
) {
  try {
    let count = 0;
    for (const address of plan.parts) {
      const reader = (await read(address, signal)).getReader();
      try {
        let header: Uint8Array<ArrayBuffer> | undefined;
        const minimum = plan.extension === "ts" ? 189 : 8;
        const prefix = new Uint8Array(minimum);
        let received = 0;
        for (;;) {
          signal.throwIfAborted();
          const { done, value } = await reader.read();
          if (done) break;
          if (!header) {
            const added = Math.min(minimum - received, value.length);
            prefix.set(value.subarray(0, added), received);
            received += added;
            if (received !== minimum) continue;
            const box = String.fromCharCode(...prefix.subarray(4, 8));
            const valid =
              plan.extension === "ts"
                ? prefix[0] === 0x47 && prefix[188] === 0x47
                : (count === 0
                    ? ["ftyp", "moov"]
                    : ["styp", "sidx", "moof"]
                  ).includes(box);
            if (!valid)
              throw Error(
                "One of the stream’s segments has an unexpected format.",
              );
            header = prefix;
            await file.write(prefix);
            if (value.length > added) await file.write(value.slice(added));
          } else {
            await file.write(value.slice());
          }
        }
        if (!header)
          throw Error("The server returned an incomplete media segment.");
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
      }
      progress(++count);
    }
    signal.throwIfAborted();
    await file.close();
  } catch (error) {
    await file.abort().catch(() => {});
    throw error;
  }
}
