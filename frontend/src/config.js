/**
 * Runtime feature flags.
 *
 * Production builds hide all "switch role" shortcuts — a real operator signs
 * in with the credentials for the portal they need. Set VITE_DEMO_MODE=true
 * at build time only for local/demo deployments that intentionally expose the
 * one-click role launcher on the public landing page.
 */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export const APP_NAME = 'Gold FX';
