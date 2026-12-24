import { api, ApiError, readJson } from "@/lib/api";
import { checkCredentials, endSession, getSessionUser, startSession } from "@/lib/auth";
import { getUser } from "@/lib/data";

/** GET /api/oturum — giriş yapmış kullanıcı */
export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Oturum açık değil.");
  return Response.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

/** POST /api/oturum — giriş; oturum httpOnly çerezle taşınır */
export const POST = api(async (req: Request) => {
  const { email, password } = await readJson(req);
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    throw new ApiError(400, "email ve password alanları zorunludur.");
  }
  const check = await checkCredentials(email.trim(), password);
  if (!check.ok && check.reason === "locked") throw new ApiError(429, `Çok sayıda hatalı giriş yapıldı. ${check.minutes} dakika sonra tekrar deneyin.`);
  if (!check.ok) throw new ApiError(401, "E-posta veya parola hatalı.");
  const user = await getUser(check.userId);
  if (!user?.active) throw new ApiError(403, "Hesabınız pasif durumdadır.");
  await startSession(user);
  return Response.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

/** DELETE /api/oturum — çıkış */
export const DELETE = api(async () => {
  await endSession();
  return new Response(null, { status: 204 });
});
