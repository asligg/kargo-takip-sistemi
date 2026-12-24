import { revalidatePath } from "next/cache";
import { api, ApiError, assertValid, readJson, requireApiRole } from "@/lib/api";
import { getAddress, removeAddress, updateAddress } from "@/lib/data";
import { validateAddress } from "@/lib/validation";

type Ctx = RouteContext<"/api/adresler/[id]">;
// Başka müşterinin adresi için de 404 döner: kaydın var olduğu belli edilmez
const notFound = () => new ApiError(404, "Adres bulunamadı.");

/** GET /api/adresler/:id — müşterinin kendi adresi */
export const GET = api(async (_req: Request, ctx: Ctx) => {
  const user = await requireApiRole("musteri");
  const address = await getAddress(user.id, (await ctx.params).id);
  if (!address) throw notFound();
  return Response.json(address);
});

/** PUT /api/adresler/:id — adresi günceller */
export const PUT = api(async (req: Request, ctx: Ctx) => {
  const user = await requireApiRole("musteri");
  const { value, errors } = validateAddress(await readJson(req));
  assertValid(errors);
  const address = await updateAddress(user.id, (await ctx.params).id, value);
  if (!address) throw notFound();
  revalidatePath("/", "layout");
  return Response.json(address);
});

/** DELETE /api/adresler/:id */
export const DELETE = api(async (_req: Request, ctx: Ctx) => {
  const user = await requireApiRole("musteri");
  if (!(await removeAddress(user.id, (await ctx.params).id))) throw notFound();
  revalidatePath("/", "layout");
  return new Response(null, { status: 204 });
});
