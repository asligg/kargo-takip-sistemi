import { revalidatePath } from "next/cache";
import { api, ApiError, assertValid, readJson, requireApiRole } from "@/lib/api";
import { getBranch, removeBranch, updateBranch } from "@/lib/data";
import { validateBranch } from "@/lib/validation";

type Ctx = RouteContext<"/api/subeler/[id]">;
const notFound = () => new ApiError(404, "Şube bulunamadı.");

/** GET /api/subeler/:id (herkese açık) */
export const GET = api(async (_req: Request, ctx: Ctx) => {
  const branch = await getBranch((await ctx.params).id);
  if (!branch) throw notFound();
  return Response.json(branch);
});

/** PUT /api/subeler/:id — bilgileri günceller (yönetici); tür değiştirilemez */
export const PUT = api(async (req: Request, ctx: Ctx) => {
  await requireApiRole("yonetici");
  const { id } = await ctx.params;
  const body = await readJson(req);
  const current = await getBranch(id);
  if (!current) throw notFound();
  const { value, errors } = validateBranch(body);
  assertValid(errors);
  if (body.type !== undefined && body.type !== current.type) assertValid({ type: "Şube türü sonradan değiştirilemez." });
  if (!(await updateBranch(id, value))) throw notFound();
  revalidatePath("/", "layout");
  return Response.json({ ...current, ...value, type: current.type });
});

/** DELETE /api/subeler/:id — yalnızca hiç kullanılmamış şube silinir (yönetici) */
export const DELETE = api(async (_req: Request, ctx: Ctx) => {
  await requireApiRole("yonetici");
  const { id } = await ctx.params;
  if (!(await removeBranch(id))) {
    if (!(await getBranch(id))) throw notFound();
    throw new ApiError(409, "Personeli veya gönderi kaydı olan şube silinemez.");
  }
  revalidatePath("/", "layout");
  return new Response(null, { status: 204 });
});
