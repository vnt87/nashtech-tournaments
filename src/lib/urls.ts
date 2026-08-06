const configuredBaseUrl = (import.meta.env.PUBLIC_APP_URL as string | undefined)?.trim();

export function getPublicAppUrl(path: string): string {
  const baseUrl = configuredBaseUrl || window.location.origin;
  return new URL(path, `${baseUrl.replace(/\/$/, '')}/`).toString();
}
