export function isValidHostname(hostname: string): boolean {
  const hostPattern = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i;
  return hostPattern.test(hostname);
}
