/**
 * REST API ortak yardımcıları: hata yanıtları, yetki kontrolü ve JSON gövdesi okuma.
 * Hatalar her zaman { error, fieldErrors? } biçiminde JSON olarak döner.
 */
import "server-only";
import { getSessionUser } from "./auth";
import type { Role, User } from "./types";
import type { FieldErrors } from "./validation";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fieldErrors?: FieldErrors,
  ) {
    super(message);
  }
}

/** Uç noktayı sarar: ApiError ilgili durum koduna, beklenmeyen hata 500'e dönüşür (ayrıntı istemciye verilmez) */
export function api<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message, fieldErrors: e.fieldErrors }, { status: e.status });
      console.error("API hatası:", e);
      return Response.json({ error: "Beklenmeyen bir hata oluştu." }, { status: 500 });
    }
  };
}

/** 401: oturum yok · 403: oturum var ama rol yetkisiz */
export async function requireApiRole(role: Role): Promise<User> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Bu işlem için giriş yapmalısınız.");
  if (user.role !== role) throw new ApiError(403, "Bu işlem için yetkiniz yok.");
  return user;
}

/** 415: gövde JSON olarak gönderilmemiş · 400: JSON bozuk ya da nesne değil */
export async function readJson(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "İstek gövdesi application/json olmalıdır.");
  }
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Geçerli bir JSON nesnesi gönderin.");
  return body as Record<string, unknown>;
}

export function assertValid(errors: FieldErrors | null) {
  if (errors) throw new ApiError(400, "Bazı alanlar geçersiz.", errors);
}
