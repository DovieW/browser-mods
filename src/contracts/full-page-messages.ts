import * as z from "zod/mini";

export const captureId = z.uuid();
const cropBox = z.object({
  x: z.number().check(z.int(), z.nonnegative()),
  y: z.number().check(z.int(), z.nonnegative()),
  width: z.number().check(z.int(), z.positive()),
  height: z.number().check(z.int(), z.positive()),
});
export const fullPageRequest = z.object({
  type: z.literal("mods.full-page"),
  id: captureId,
  action: z.enum([
    "cancel",
    "retry",
    "editor",
    "screenshot-pdf",
    "print-pdf",
    "print-dialog",
    "copy-path",
    "copy-crop",
    "save-crop",
  ]),
  crop: z.optional(cropBox),
});
