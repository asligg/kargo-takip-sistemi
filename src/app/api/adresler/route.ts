import { revalidatePath } from "next/cache";
import { api, assertValid, readJson, requireApiRole } from "@/lib/api";
import { addAddress, listAddresses } from "@/lib/data";
import { validateAddress } from "@/lib/validation";

/** GET /api/adresler — giriş yapan müşterinin adres defteri */
export const GET = api(async () => {
  const user = await requireApiRole("musteri");
  return Response.json(await listAddresses(user.id));
});

/** POST /api/adresler — yeni adres (müşteri) */
export const POST = api(async (req: Request) => {
  const user = await requireApiRole("musteri");
  const { value, errors } = validateAddress(await readJson(req));
  assertValid(errors);
  const address = await addAddress(user.id, value);
  revalidatePath("/", "layout");
  return Response.json(address, { status: 201, headers: { Location: `/api/adresler/${address.id}` } });
});
