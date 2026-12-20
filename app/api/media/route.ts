import { upload } from "@/src/server/media";
import { fail, Problem, sameOrigin } from "@/src/server/errors";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    return await upload(req);
  } catch (error) {
    console.error("Ahoy POST /api/media", {
      status: error instanceof Problem ? error.status : 500,
    });
    return fail(error);
  }
}
