/**
 * En production (S3 + CloudFront), laisser VITE_API_BASE_URL vide :
 * les appels partent vers la même origine (ex. https://xxx.cloudfront.net/api/...).
 * En dev local, Vite proxy redirige /api/* vers les services Spring Boot.
 */
const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

export const AUTH_API_URL = `${API_BASE}/api/auth`;
export const TASKS_API_URL = `${API_BASE}/api/tasks`;
