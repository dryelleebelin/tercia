/** Quem é a pessoa e de onde ela vem, sem guardar nenhum dos dois como chegaram. */
import { createHash, createHmac, randomBytes } from "node:crypto";

const COOKIE = "tercia_visitante";
const TOKEN = /^[\w-]{43}$/;
const MAX_AGE = 30 * 24 * 60 * 60;

export function visitorToken(request: Request): string | undefined {
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((pair) => pair.trim());
  const value = pairs.find((pair) => pair.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return value !== undefined && TOKEN.test(value) ? value : undefined;
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** `Secure` só com HTTPS: o Safari recusa o cookie seguro em localhost. */
export function visitorCookie(token: string, url: URL): string {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; SameSite=Lax${secure}`;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function addressHmac(address: string, key: string): string {
  return createHmac("sha256", key).update(address).digest("hex");
}

/** Código público da reserva: 72 bits sorteados, sem relação com a peça. */
export function newCode(): string {
  return randomBytes(9).toString("base64url");
}
