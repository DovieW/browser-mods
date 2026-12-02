import * as z from "zod/mini";

export const meetingKey = "mods.meeting.current";
export const maxMeetingTranscript = 180_000;

const textList = z
  .array(z.string().check(z.maxLength(4000)))
  .check(z.maxLength(60));
export const meetingNotes = z.object({
  summary: z.string().check(z.maxLength(8000)),
  decisions: textList,
  actions: textList,
});

export const meetingState = z.object({
  id: z.uuid(),
  source: z.literal(["tab", "desktop"]),
  phase: z.literal(["starting", "recording", "finishing", "complete"]),
  started: z.number(),
  transcript: z.string().check(z.maxLength(maxMeetingTranscript)),
  notes: z.optional(meetingNotes),
  failure: z.optional(z.string().check(z.maxLength(400))),
  owner: z.optional(
    z.object({ id: z.int(), url: z.string().check(z.maxLength(16000)) }),
  ),
});
export type MeetingState = z.infer<typeof meetingState>;
