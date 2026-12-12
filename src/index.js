function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function norm(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length ? s : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/members") {
      if (!env.DB) {
        return json({ ok: false, error: "اتصال دیتابیس (DB) در Worker تنظیم نشده است." }, 500);
      }

      try {
        if (request.method === "GET") {
          const { results } = await env.DB.prepare(`
            SELECT
              m.id, m.member_code, m.full_name, m.avatar_data,
              m.upline_id, COALESCE(u.full_name, m.upline_name) AS upline_name,
              u.member_code AS upline_code, m.mobile, m.email, m.notes,
              m.is_active, m.created_at, m.updated_at,
              (SELECT COUNT(*) FROM achievements a WHERE a.member_id = m.id) AS achievements_count
            FROM members m
            LEFT JOIN members u ON m.upline_id = u.id
            WHERE m.is_active = 1
            ORDER BY m.id DESC
          `).all();
          return json({ ok: true, members: results || [] });
        }

        if (request.method === "POST") {
          const body = await request.json();
          const member_code = norm(body.member_code);
          const full_name = norm(body.full_name);
          const avatar_data = norm(body.avatar_data);
          const upline_id = body.upline_id ? Number(body.upline_id) : null;
          const upline_name = norm(body.upline_name);
          const mobile = norm(body.mobile);
          const email = norm(body.email);
          const notes = norm(body.notes);

          if (!member_code) return json({ ok: false, error: "کد اختصاصی الزامی است." }, 400);
          if (!full_name) return json({ ok: false, error: "نام و نام خانوادگی الزامی است." }, 400);

          const dup = await env.DB.prepare("SELECT id FROM members WHERE member_code = ?")
            .bind(member_code).first();
          if (dup) return json({ ok: false, error: "این کد قبلاً ثبت شده است." }, 409);

          const res = await env.DB.prepare(`
            INSERT INTO members (member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes).run();

          return json({ ok: true, id: res.meta?.last_row_id }, 201);
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      } catch (err) {
        return json({ ok: false, error: "خطای سرور: " + (err?.message || String(err)) }, 500);
      }
    }

    const match = path.match(/^\/api\/members\/(\d+)$/);
    if (match) {
      const id = Number(match[1]);
      if (!env.DB) return json({ ok: false, error: "اتصال دیتابیس (DB) تنظیم نشده است." }, 500);

      try {
        if (request.method === "GET") {
          const member = await env.DB.prepare(`
            SELECT m.*, COALESCE(u.full_name, m.upline_name) AS resolved_upline_name, u.member_code AS upline_code
            FROM members m LEFT JOIN members u ON m.upline_id = u.id WHERE m.id = ?
          `).bind(id).first();
          if (!member) return json({ ok: false, error: "فرد پیدا نشد." }, 404);

          const { results: achievements } = await env.DB.prepare(`
            SELECT a.id, a.banner_id, b.title AS banner_title, a.output_note, a.achieved_at
            FROM achievements a LEFT JOIN banners b ON a.banner_id = b.id
            WHERE a.member_id = ? ORDER BY a.achieved_at DESC
          `).bind(id).all();

          return json({ ok: true, member, achievements: achievements || [] });
        }

        if (request.method === "PUT") {
          const body = await request.json();
          const member_code = norm(body.member_code);
          const full_name = norm(body.full_name);
          const upline_id = body.upline_id ? Number(body.upline_id) : null;
          const upline_name = norm(body.upline_name);
          const mobile = norm(body.mobile);
          const email = norm(body.email);
          const notes = norm(body.notes);

          if (!member_code || !full_name) {
            return json({ ok: false, error: "کد و نام و نام خانوادگی الزامی هستند." }, 400);
          }

          await env.DB.prepare(`
            UPDATE members
            SET member_code = ?, full_name = ?, upline_id = ?, upline_name = ?,
                mobile = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(member_code, full_name, upline_id, upline_name, mobile, email, notes, id).run();

          return json({ ok: true });
        }

        if (request.method === "DELETE") {
          await env.DB.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
          return json({ ok: true });
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      } catch (err) {
        return json({ ok: false, error: "خطای سرور: " + (err?.message || String(err)) }, 500);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not found", { status: 404 });
  }
};
