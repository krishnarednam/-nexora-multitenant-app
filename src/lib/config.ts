// API base URL comes from EXPO_PUBLIC_API_URL (see .env.example). No rebuild is needed
// to change company look and features: those come from the API at runtime.
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://nexora-api-0o7e.onrender.com').replace(/\/$/, '');

export const APP_NAME = 'Nexora';
