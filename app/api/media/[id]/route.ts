import { download } from "@/src/server/media";
import { fail } from "@/src/server/errors";
export async function GET(
  _: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    return await download((await ctx.params).id);
  } catch (error) {
    return fail(error);
  }
}
