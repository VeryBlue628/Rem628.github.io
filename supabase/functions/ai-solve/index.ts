import { createHandler } from './handler.mjs';

const env = (name: string) => Deno.env.get(name)?.trim() || '';
function limit(name: string, fallback: number, max: number) {
  const n = env(name) ? Number(env(name)) : fallback;
  if (!Number.isInteger(n) || n < 1 || n > max) throw Error('Invalid ' + name);
  return n;
}

const base = new URL(env('DEEPSEEK_BASE_URL') || 'https://api.deepseek.com');
if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) {
  throw Error('Invalid DeepSeek base URL');
}
const model = env('DEEPSEEK_MODEL') || 'deepseek-flash';
Deno.serve(createHandler({config:{
  supabase:env('SUPABASE_URL'),
  publishable:env('SUPABASE_ANON_KEY') || JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}').default,
  service:env('SUPABASE_SERVICE_ROLE_KEY') || JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}').default,
  apiKey:env('DEEPSEEK_API_KEY'),
  endpoint:base.href.replace(/\/+$/,'')+'/chat/completions',
  model,
  vision:env('DEEPSEEK_VISION') ? env('DEEPSEEK_VISION') === 'true' : model === 'deepseek-flash',
  unlimited:env('AI_LIMIT_MODE').toLowerCase() === 'unlimited',
  userLimit:limit('AI_USER_DAILY_LIMIT',20,100),
  questionLimit:limit('AI_QUESTION_DAILY_LIMIT',6,20),
  globalLimit:limit('AI_SITE_DAILY_LIMIT',300,5000),
}}));
