/** Cloudflare Pages: everything under /api. The rest of the site is static files. Setup: docs/DEPLOY.md */
import { createApi } from '../../server/api.ts';
import { Auth } from '../../server/auth.ts';
import { Budget } from '../../server/budget.ts';
import { readConfig } from '../../server/config.ts';
import { guestList, KvLedger, KvRecords, type KV } from '../../server/kv.ts';

export interface Env { KOREAN?: KV; [setting: string]: string | KV | undefined }
type Google = NonNullable<ConstructorParameters<typeof Auth>[0]['google']>;

/** Fails closed: without Google and KV there is no sign-in, and without sign-in there is nothing to spend. */
export function createHosted(env: Env, google?: Google) {
  const { KOREAN: kv, ...rest } = env, vars = rest as NodeJS.ProcessEnv, cfg = readConfig(vars, true);
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, SESSION_SECRET: secret } = vars;
  const auth = kv && clientId && clientSecret && secret ? new Auth({ clientId, clientSecret, secret, allowed: guestList(vars.ALLOWED_EMAILS, kv), home: cfg.home, google }) : undefined;
  return createApi({ cfg: { ...cfg, accessCode: '' }, budget: new Budget(kv && new KvLedger(kv), cfg.budget), records: auth && new KvRecords(kv!), auth });
}

let app: ReturnType<typeof createHosted> | undefined;
export const onRequest = ({ request, env }: { request: Request; env: Env }) => (app ??= createHosted(env))(request);
