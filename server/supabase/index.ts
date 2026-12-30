// Kjører på Supabase som funksjonen «spill». Koden hentes fra ett bestemt lag i GitHub, så den aldri endrer seg av seg selv.
import { createHandler } from 'https://raw.githubusercontent.com/dekkord-imposter/dekkord-imposter.github.io/46e2fc5b917bbc432f4485e59613a2691189a4d5/server/supabase/lager.js';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
Deno.serve(createHandler((navn: string) => Deno.env.get(navn) ?? '', { wait: (p: Promise<unknown>) => EdgeRuntime.waitUntil(p) }));
