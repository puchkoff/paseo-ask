import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

// files: daemon paths returned by ask.upload; Claude reads them with its tools.
export const file = z.object({ name: z.string().max(255), path: z.string().max(1000) });
// What Claude did on the way to an answer, shown like the main chat's timeline.
export const step = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("thinking"), text: z.string() }),
  z.object({ kind: z.literal("tool"), id: z.string(), name: z.string(), input: z.string(), output: z.string().optional(), error: z.boolean().optional() }),
  z.object({ kind: z.literal("text"), text: z.string() }),
  // A message the user sent while Claude was still working (steer).
  z.object({ kind: z.literal("steer"), text: z.string() }),
]);
export type Step = z.infer<typeof step>;
// steps are display-only: the client strips them before resending the thread.
// stopped: the user pressed Stop on this answer.
export const turn = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string(),
  files: z.array(file).max(20).optional(),
  steps: z.array(step).optional(),
  stopped: z.boolean().optional(),
});
export type AskFile = z.infer<typeof file>;
export type Turn = z.infer<typeof turn>;

// A Claude model id or alias (e.g. "claude-opus-5-5", "opus[1m]"); omitted means the user's default.
// No leading "-", so it can never be read as a CLI flag.
export const model = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]*$/).max(100);

export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
export type Effort = (typeof EFFORTS)[number];

// Start + poll: the app times plugin RPCs out after 60 s, and tool-using answers take minutes.
// threadId: lets the daemon keep one claude per thread (server/ask.ts createAsk).
export const askStart = defineRpc({
  name: "ask.start",
  input: z.object({ threadId: z.string().max(100).optional(), agentId: z.string().max(100).optional(), turns: z.array(turn).min(1).max(100), model: model.optional(), effort: z.enum(EFFORTS).optional() }),
  output: z.object({ jobId: z.string() }),
});

// The window opened: start a claude for this model/effort ahead of the first question.
export const askWarm = defineRpc({
  name: "ask.warm",
  input: z.object({ model: model.optional(), effort: z.enum(EFFORTS).optional() }),
  output: z.object({}),
});

// ~20 MB per file as base64; websocket messages cap at 100 MB.
export const MAX_FILE_BASE64 = 28_000_000;
export const askUpload = defineRpc({
  name: "ask.upload",
  input: z.object({ name: z.string().min(1).max(255), data: z.string().max(MAX_FILE_BASE64) }),
  output: file,
});

// accepted: false once the turn has ended; send it as a new question then.
export const askSteer = defineRpc({
  name: "ask.steer",
  input: z.object({ jobId: z.string(), text: z.string().max(100_000), files: z.array(file).max(20).optional() }),
  output: z.object({ accepted: z.boolean() }),
});

export const askStop = defineRpc({
  name: "ask.stop",
  input: z.object({ jobId: z.string() }),
  output: z.object({ stopped: z.boolean() }),
});

export const askPoll = defineRpc({
  name: "ask.poll",
  input: z.object({ jobId: z.string() }),
  // images: data: URIs for local image paths the answer embeds, keyed by path (Markdown in the app can't read daemon files).
  output: z.object({
    status: z.enum(["running", "done", "error"]),
    steps: z.array(step).optional(),
    answer: z.string().optional(),
    // The user pressed Stop: answer is whatever text came before it.
    stopped: z.boolean().optional(),
    images: z.record(z.string(), z.string()).optional(),
    error: z.string().optional(),
  }),
});

// The agent's Claude model: providers come as "claude" (+ model) or "claude/<model>". Non-Claude → undefined.
export function claudeModelOf(agent: { provider: string; model: string | null }): string | undefined {
  const [name, fromProvider] = agent.provider.split("/", 2);
  if (name !== "claude") return undefined;
  const id = agent.model ?? fromProvider;
  return id && model.safeParse(id).success ? id : undefined;
}

// The agent's thinking option, when it is a `claude --effort` level.
export function claudeEffortOf(agent: { provider: string; thinkingOptionId: string | null }): Effort | undefined {
  const id = agent.thinkingOptionId;
  return agent.provider.split("/")[0] === "claude" && (EFFORTS as readonly string[]).includes(id ?? "") ? (id as Effort) : undefined;
}

// A failed poll (lost connection, app in background) is retried until giveUpMs pass without one
// that works; the job keeps running on the daemon meanwhile.
export async function pollUntilDone<J extends { status: string }>(
  poll: () => Promise<J>,
  onPoll: (job: J) => void,
  { everyMs = 250, giveUpMs = 60_000, now = Date.now, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)) } = {},
): Promise<J> {
  let lastOk = now();
  for (;;) {
    await sleep(everyMs);
    let job: J;
    try {
      job = await poll();
    } catch (err) {
      if (now() - lastOk > giveUpMs) throw err;
      continue;
    }
    lastOk = now();
    onPoll(job);
    if (job.status !== "running") return job;
  }
}
