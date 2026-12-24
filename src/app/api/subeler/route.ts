import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { api, assertValid, readJson, requireApiRole } from "@/lib/api";
import { addBranch, listBranches } from "@/lib/data";
import { validateBranch } from "@/lib/validation";

/** GET /api/subeler?sehir=Sivas&tur=sube — şube ve transfer merkezleri (herkese açık) */
export const GET = api(async (req: NextRequest) => {
  const city = req.nextUrl.searchParams.get("sehir")?.toLocaleLowerCase("tr");
  const type = req.nextUrl.searchParams.get("tur");
  const branches = await listBranches();
  return Response.json(branches.filter((b) => (!city || b.city.toLocaleLowerCase("tr") === city) && (!type || b.type === type)));
});

/** POST /api/subeler — yeni şube (yönetici) */
export const POST = api(async (req: NextRequest) => {
  await requireApiRole("yonetici");
  const { value, errors } = validateBranch(await readJson(req));
  assertValid(errors);
  const branch = await addBranch(value);
  revalidatePath("/", "layout");
  return Response.json(branch, { status: 201, headers: { Location: `/api/subeler/${branch.id}` } });
});
