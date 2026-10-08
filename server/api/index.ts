import { createApp } from '../src/app';

/**
 * Vercel serverless entry point. Vercel invokes the exported Express app per
 * request, so there is no app.listen() here — src/index.ts stays the entry for
 * running the API as a normal long-lived server locally.
 */
export default createApp();
