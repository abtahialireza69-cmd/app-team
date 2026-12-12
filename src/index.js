import { onRequestGet as getMembers, onRequestPost as postMembers } from "../functions/api/members.js";
import {
  onRequestGet as getMemberById,
  onRequestPut as updateMemberById,
  onRequestDelete as deleteMemberById
} from "../functions/api/members/[id].js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/members") {
      if (request.method === "GET") return getMembers({ request, env, ctx });
      if (request.method === "POST") return postMembers({ request, env, ctx });
      return new Response(JSON.stringify({ ok: false, error: "متد مجاز نیست" }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    const idMatch = path.match(/^\/api\/members\/(\d+)$/);
    if (idMatch) {
      const id = idMatch[1];
      if (request.method === "GET") return getMemberById({ request, env, ctx, params: { id } });
      if (request.method === "PUT") return updateMemberById({ request, env, ctx, params: { id } });
      if (request.method === "DELETE") return deleteMemberById({ request, env, ctx, params: { id } });
      return new Response(JSON.stringify({ ok: false, error: "متد مجاز نیست" }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=utf-8" }
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
