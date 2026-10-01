const USERNAME_RE = /^[a-z](?:[.-]?[a-z0-9])*$/;
const DOMAIN_RE = /^[^\s@.]+(\.[^\s@.]+)+$/;

export function isValidUsername(value: string): boolean {
  return USERNAME_RE.test(value.toLowerCase());
}

export function isValidDomain(value: string): boolean {
  return DOMAIN_RE.test(value.toLowerCase());
}

export function isValidEmail(value: string): boolean {
  const parts = value.toLowerCase().split("@");
  return parts.length === 2 && isValidUsername(parts[0]) && isValidDomain(parts[1]);
}
