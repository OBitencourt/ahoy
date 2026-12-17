import { z } from "zod";
import { fail, Problem, requireThat, sameOrigin } from "@/src/server/errors";
import { session, profiles } from "@/src/server/store";
import {
  saveArtifact,
  manageArtifact,
  requestArtifact,
  changeOperation,
} from "@/src/server/artifacts";
import {
  account,
  favorite,
  follow,
  manageGroup,
  groupData,
  openThread,
  sendMessage,
  readThread,
  inbox,
  notices,
  markSeen,
} from "@/src/server/community";
type Context = { params: Promise<{ resource: string }> };
export async function GET(req: Request, ctx: Context) {
  try {
    const viewer = await session();
    requireThat(viewer, "Inicia sessão.", 401);
    const user = viewer.user.id;
    switch ((await ctx.params).resource) {
      case "groups": {
        const id = z
          .string()
          .min(1)
          .parse(new URL(req.url).searchParams.get("id"));
        return Response.json(await groupData(user, id), {
          headers: { "Cache-Control": "private, no-store" },
        });
      }
      case "inbox":
        return Response.json(await inbox(user));
      case "notices":
        return Response.json(await notices(user));
      default:
        throw new Problem(404, "Recurso inexistente.");
    }
  } catch (e) {
    return fail(e);
  }
}
export async function POST(req: Request, ctx: Context) {
  try {
    sameOrigin(req);
    const viewer = await session();
    requireThat(viewer, "Inicia sessão.", 401);
    const { id: user, email, name } = viewer.user,
      body: unknown = await req.json();
    let result: unknown = {};
    switch ((await ctx.params).resource) {
      case "artifacts":
        result = await saveArtifact(user, body);
        break;
      case "manage":
        result = await manageArtifact(user, body);
        break;
      case "request":
        result = await requestArtifact(user, name, body);
        break;
      case "operation":
        result = await changeOperation(user, body);
        break;
      case "account":
        result = await account(user, email, body);
        break;
      case "favorite":
        result = await favorite(user, body);
        break;
      case "follow":
        result = await follow(user, body);
        break;
      case "groups":
        result = await manageGroup(user, body);
        break;
      case "thread":
        result = await openThread(user, body);
        break;
      case "send":
        result = await sendMessage(user, name, body);
        break;
      case "read": {
        const { id, lastId } = z
          .object({ id: z.string(), lastId: z.string().min(1).optional() })
          .parse(body);
        result = await readThread(user, id, lastId);
        break;
      }
      case "seen":
        result = await markSeen(user, body);
        break;
      case "preferences": {
        const preferences = z
          .object({ requests: z.boolean(), messages: z.boolean() })
          .parse(body);
        await profiles.updateOne(
          { _id: user },
          { $set: { preferences } },
          { upsert: true },
        );
        break;
      }
      default:
        throw new Problem(404, "Recurso inexistente.");
    }
    return Response.json(result);
  } catch (e) {
    return e instanceof z.ZodError || e instanceof SyntaxError
      ? Response.json({ error: "Revê os campos indicados." }, { status: 400 })
      : fail(e);
  }
}
