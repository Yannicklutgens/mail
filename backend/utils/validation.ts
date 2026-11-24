import {isUUID} from "./uuid";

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

// looser than isValidEmail: recipients can be on any server, so allow things like john_doe or me+tag
export function isValidAddress(value: string): boolean {
  const parts = value.toLowerCase().split("@");
  return parts.length === 2 && parts[0].length > 0 && !/\s/.test(parts[0]) && isValidDomain(parts[1]);
}

export type Rule = "string" | "password" | "text" | "number" | "uint" | "number[]" | "email" | "username" | "domain" | "uuid"
  | ((value: any) => boolean) | {optional: Rule};

// the key may be left out; when it is present it has to pass the inner rule
export const optional = (rule: Rule): Rule => ({optional: rule});

// ?q=...&filter=... of the message list routes: search text (no control characters, they'd break the IMAP command)
// and the filter dropdown
export const messageFilterRules: Record<string, Rule> = {
  q: optional((v: any) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= 200 && !/[\x00-\x1f\x7f]/.test(v)),
  filter: optional((v: any) => v === "unread" || v === "starred"),
};

export function toMessageFilter(data: {q?: string, filter?: "unread" | "starred"}) {
  return {q: data.q?.trim(), filter: data.filter};
}

const stringChecks: Record<string, (value: string) => boolean> = {
  email: isValidEmail,
  username: isValidUsername,
  domain: isValidDomain,
  uuid: isUUID,
};

export function validateRequest<T = Record<string, any>>(shape: Record<string, Rule>, input: Record<string, any> | undefined):
  {data: T; error?: undefined} | {data?: undefined; error: string} {
  const data: Record<string, any> = {};

  for (const key in shape) {
    let rule = shape[key];
    let value = input?.[key];   // req.body is undefined when no body was sent

    if (typeof rule === "object") {
      if (value === undefined) continue;
      rule = rule.optional;
    }

    if (typeof rule === "function") {
      if (!rule(value)) return {error: key};
    }

    if (rule === "string" || (typeof rule === "string" && rule in stringChecks)) {
      if (typeof value !== "string" || value.trim() === "") return {error: key};
      value = value.trim();
      if (rule !== "string") {
        value = value.toLowerCase();
        if (!stringChecks[rule](value)) return {error: key};
      }
    }

    if (rule === "password") {
      if (typeof value !== "string" || value.trim() === "") return {error: key};   // check only, don't trim
    }

    if (rule === "text") {
      if (typeof value !== "string") return {error: key};   // may be empty, don't trim (message bodies)
    }

    if (rule === "number") {
      if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return {error: key};
      value = Number(value);   // "12" from the URL and 12 from JSON both work
      if (!Number.isInteger(value) || value <= 0) return {error: key};
    }

    if (rule === "uint") {
      if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return {error: key};
      value = Number(value);   // like "number", but 0 is allowed
      if (!Number.isInteger(value) || value < 0) return {error: key};
    }

    if (rule === "number[]") {
      if (!Array.isArray(value) || value.length === 0 || !value.every(n => Number.isInteger(n) && n > 0)) return {error: key};
    }

    data[key] = value;
  }

  return {data: data as T};
}
