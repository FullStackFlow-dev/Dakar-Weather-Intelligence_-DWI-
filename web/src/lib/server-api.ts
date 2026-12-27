const configuredUrl = (
  process.env.DWI_API_URL ?? process.env.NEXT_PUBLIC_DWI_API_URL ?? ""
).trim().replace(/\/$/, "");

export const EXTERNAL_DWI_API_URL: string | null = configuredUrl || null;
export const DWI_API_URL = EXTERNAL_DWI_API_URL ?? "http://127.0.0.1:8000";
