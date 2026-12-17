import { upload } from "@/src/server/media";
import { fail, sameOrigin } from "@/src/server/errors";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    return await upload(req);
  } catch (error) {
    return fail(error);
  }
}
