import "server-only";

import {z} from "zod";

const deploymentModes = z.object({
  APP_ENV: z.enum(["local", "qa", "production"]).default("local"),
  DATA_MODE: z.enum(["demo", "supabase"]).default("demo"),
});
const emailMode = z.enum(["capture", "test-sink", "live"]).default("capture");

type AppEnvironment = z.infer<typeof deploymentModes>["APP_ENV"];

export type EmailTransport =
  | {mode: "capture" | "test-sink"; sink: string; receiptKey?: string}
  | {mode: "live"; apiKey: string; from: string; to: string};

type Deployment = {
  appEnv: AppEnvironment;
  dataMode: "demo";
  vercelHosted: boolean;
};

export type ServerEnvironment = Deployment & {email: EmailTransport};

function matchesDeployment(env: NodeJS.ProcessEnv, appEnv: AppEnvironment) {
  const {VERCEL, VERCEL_ENV, VERCEL_TARGET_ENV, VERCEL_GIT_COMMIT_REF} = env;
  if ([VERCEL, VERCEL_ENV, VERCEL_TARGET_ENV, VERCEL_GIT_COMMIT_REF].every(value => value === undefined)) {
    // Local servers and verification processes may only use offline transports.
    return appEnv !== "production";
  }
  if (VERCEL !== "1" || (VERCEL_TARGET_ENV !== undefined && VERCEL_TARGET_ENV !== VERCEL_ENV)) return false;
  switch (VERCEL_ENV) {
    case "development": return appEnv === "local";
    case "preview": return appEnv === "qa" && VERCEL_GIT_COMMIT_REF === "qa";
    case "production": return appEnv === "production" && VERCEL_GIT_COMMIT_REF === "main" && env.NODE_ENV === "production";
    default: return false;
  }
}

// Validates the deployment alone. Bookings use this, so email settings cannot stop them.
export function getDeployment(env: NodeJS.ProcessEnv = process.env): Deployment | null {
  const parsed = deploymentModes.safeParse(env);
  if (!parsed.success) return null;
  const {APP_ENV: appEnv, DATA_MODE: dataMode} = parsed.data;
  if (dataMode !== "demo" || !matchesDeployment(env, appEnv)) return null;

  const vercelHosted = env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "production";
  if (vercelHosted && (!env.APP_ENV || !env.DATA_MODE)) return null;
  return {appEnv, dataMode, vercelHosted};
}

// Resolve on the server for each email. Invalid configurations never yield a transport.
export function getServerEnvironment(env: NodeJS.ProcessEnv = process.env): ServerEnvironment | null {
  const base = getDeployment(env);
  const parsed = emailMode.safeParse(env.EMAIL_MODE);
  if (!base || !parsed.success || (base.vercelHosted && !env.EMAIL_MODE)) return null;
  const {appEnv} = base;
  const mode = parsed.data;

  if (appEnv === "production") {
    const apiKey = env.RESEND_API_KEY?.trim();
    const from = env.EMAIL_FROM?.trim();
    const to = env.ADMIN_EMAIL?.trim();
    if (mode !== "live" || !apiKey || !from || !to || env.QA_EMAIL_SINK || env.QA_CAPTURE_KEY) return null;
    return {...base, email: {mode, apiKey, from, to}};
  }

  if (mode === "live" || (mode === "test-sink" && appEnv !== "qa")) return null;
  const sink = mode === "test-sink" ? env.QA_EMAIL_SINK?.trim() : "contact@capture.invalid";
  if (!sink || !z.email().safeParse(sink).success || !sink.toLowerCase().endsWith(".invalid")) return null;
  const receiptKey = env.QA_CAPTURE_KEY;
  if (receiptKey && receiptKey.trim().length < 32) return null;
  return {...base, email: {mode, sink, receiptKey}};
}
