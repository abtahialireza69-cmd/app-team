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

async function ensureTables(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      avatar_data TEXT,
      upline_id INTEGER,
      upline_name TEXT,
      mobile TEXT,
      email TEXT,
      notes TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      item_type TEXT NOT NULL DEFAULT 'banner',
      banner_date TEXT,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS achievements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL,
      banner_id INTEGER,
      item_type TEXT NOT NULL DEFAULT 'banner',
      title TEXT,
      output_note TEXT,
      achieved_date TEXT,
      achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (!env.DB) {
      if (path.startsWith("/api/")) {
        return json({ ok: false, error: "اتصال دیتابیس (DB) در Worker تنظیم نشده است." }, 500);
      }
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    }

    try {
      await ensureTables(env.DB);

      if (path === "/api/members") {
        if (request.method === "GET") {
          const { results } = await env.DB.prepare(`
            SELECT
              m.id,
              m.member_code,
              m.full_name,
              m.avatar_data,
              m.upline_id,
              COALESCE(u.full_name, m.upline_name) AS upline_name,
              u.member_code AS upline_code,
              m.mobile,
              m.email,
              m.notes,
              m.is_active,
              m.created_at,
              m.updated_at,
              (SELECT COUNT(*) FROM achievements a WHERE a.member_id = m.id) AS achievements_count
            FROM members m
            LEFT JOIN members u ON m.upline_id = u.id
            WHERE m.is_active = 1
            ORDER BY m.id ASC
          `).all();

          return json({ ok: true, members: results || [] });
        }

        if (request.method === "POST") {
          const body = await request.json();
          const member_code = norm(body.member_code);
          const full_name = norm(body.full_name);
          const avatar_data = norm(body.avatar_data);
          const upline_id = body.upline_id ? Number(body.upline_id) : null;
          let upline_name = norm(body.upline_name);
          const mobile = norm(body.mobile);
          const email = norm(body.email);
          const notes = norm(body.notes);

          if (!member_code) return json({ ok: false, error: "کد اختصاصی الزامی است." }, 400);
          if (!full_name) return json({ ok: false, error: "نام و نام خانوادگی الزامی است." }, 400);

          const dup = await env.DB.prepare("SELECT id FROM members WHERE member_code = ?")
            .bind(member_code)
            .first();
          if (dup) return json({ ok: false, error: "این کد اختصاصی قبلاً ثبت شده است." }, 409);

          if (upline_id && !upline_name) {
            const up = await env.DB.prepare("SELECT full_name FROM members WHERE id = ?").bind(upline_id).first();
            if (up) upline_name = up.full_name;
          }

          const res = await env.DB.prepare(`
            INSERT INTO members (member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes).run();

          return json({ ok: true, id: res.meta?.last_row_id }, 201);
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      }

      const memberMatch = path.match(/^\/api\/members\/(\d+)$/);
      if (memberMatch) {
        const id = Number(memberMatch[1]);

        if (request.method === "GET") {
          const member = await env.DB.prepare(`
            SELECT
              m.*,
              COALESCE(u.full_name, m.upline_name) AS resolved_upline_name,
              u.member_code AS upline_code
            FROM members m
            LEFT JOIN members u ON m.upline_id = u.id
            WHERE m.id = ?
          `).bind(id).first();

          if (!member) return json({ ok: false, error: "عضو موردنظر پیدا نشد." }, 404);

          const { results: achievements } = await env.DB.prepare(`
            SELECT
              a.id,
              a.banner_id,
              COALESCE(a.item_type, b.item_type, 'banner') AS item_type,
              COALESCE(a.title, b.title, 'مورد ثبت‌شده') AS item_title,
              a.output_note,
              COALESCE(a.achieved_date, b.banner_date, substr(a.achieved_at, 1, 10)) AS achieved_date,
              a.achieved_at
            FROM achievements a
            LEFT JOIN banners b ON a.banner_id = b.id
            WHERE a.member_id = ?
            ORDER BY COALESCE(a.achieved_date, b.banner_date, a.achieved_at) DESC, a.id DESC
          `).bind(id).all();

          return json({ ok: true, member, achievements: achievements || [] });
        }

        if (request.method === "PUT") {
          const body = await request.json();
          const existing = await env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
          if (!existing) return json({ ok: false, error: "عضو موردنظر پیدا نشد." }, 404);

          const member_code = norm(body.member_code);
          const full_name = norm(body.full_name);
          const upline_id = body.upline_id ? Number(body.upline_id) : null;
          let upline_name = norm(body.upline_name);
          const mobile = norm(body.mobile);
          const email = norm(body.email);
          const notes = norm(body.notes);

          if (!member_code || !full_name) {
            return json({ ok: false, error: "کد اختصاصی و نام و نام خانوادگی الزامی هستند." }, 400);
          }

          const dup = await env.DB.prepare("SELECT id FROM members WHERE member_code = ? AND id != ?")
            .bind(member_code, id)
            .first();
          if (dup) return json({ ok: false, error: "این کد اختصاصی برای عضو دیگری ثبت شده است." }, 409);

          if (upline_id && !upline_name) {
            const up = await env.DB.prepare("SELECT full_name FROM members WHERE id = ?").bind(upline_id).first();
            if (up) upline_name = up.full_name;
          }

          let avatar_data = existing.avatar_data;
          if (body.remove_avatar === true) {
            avatar_data = null;
          } else if (typeof body.avatar_data === "string" && body.avatar_data.trim()) {
            avatar_data = body.avatar_data.trim();
          }

          await env.DB.prepare(`
            UPDATE members
            SET
              member_code = ?,
              full_name = ?,
              avatar_data = ?,
              upline_id = ?,
              upline_name = ?,
              mobile = ?,
              email = ?,
              notes = ?,
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).bind(member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes, id).run();

          return json({ ok: true });
        }

        if (request.method === "DELETE") {
          await env.DB.prepare("UPDATE members SET upline_id = NULL WHERE upline_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM achievements WHERE member_id = ?").bind(id).run();
          await env.DB.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
          return json({ ok: true });
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      }

      if (path === "/api/banners") {
        if (request.method === "GET") {
          const { results } = await env.DB.prepare(`
            SELECT
              b.id,
              b.title,
              COALESCE(b.item_type, 'banner') AS item_type,
              b.banner_date,
              b.description,
              b.created_at,
              COUNT(a.id) AS recipients_count
            FROM banners b
            LEFT JOIN achievements a ON a.banner_id = b.id
            GROUP BY b.id
            ORDER BY COALESCE(b.banner_date, b.created_at) DESC, b.id DESC
          `).all();

          return json({ ok: true, banners: results || [] });
        }

        if (request.method === "POST") {
          const body = await request.json();
          const title = norm(body.title);
          const item_type = body.item_type === "medal" ? "medal" : "banner";
          const banner_date = norm(body.banner_date) || new Date().toISOString().slice(0, 10);
          const description = norm(body.description);
          const member_ids = Array.isArray(body.member_ids)
            ? body.member_ids.map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0)
            : [];

          if (!title) {
            return json({ ok: false, error: "عنوان بنر یا مدال الزامی است." }, 400);
          }

          const bannerRes = await env.DB.prepare(`
            INSERT INTO banners (title, item_type, banner_date, description)
            VALUES (?, ?, ?, ?)
          `).bind(title, item_type, banner_date, description).run();

          const bannerId = bannerRes.meta?.last_row_id;

          for (const memberId of member_ids) {
            await env.DB.prepare(`
              INSERT INTO achievements (member_id, banner_id, item_type, title, output_note, achieved_date)
              VALUES (?, ?, ?, ?, ?, ?)
            `).bind(memberId, bannerId, item_type, title, description, banner_date).run();
          }

          return json({ ok: true, id: bannerId, assigned_count: member_ids.length }, 201);
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      }

      if (path === "/api/outputs") {
        if (request.method === "GET") {
          const { results } = await env.DB.prepare(`
            SELECT
              a.id,
              a.member_id,
              m.full_name AS member_name,
              m.member_code,
              COALESCE(a.item_type, b.item_type, 'banner') AS item_type,
              COALESCE(a.title, b.title, 'مورد ثبت‌شده') AS item_title,
              COALESCE(a.output_note, b.description) AS output_note,
              COALESCE(a.achieved_date, b.banner_date, substr(a.achieved_at, 1, 10)) AS achieved_date,
              a.achieved_at
            FROM achievements a
            LEFT JOIN members m ON a.member_id = m.id
            LEFT JOIN banners b ON a.banner_id = b.id
            ORDER BY COALESCE(a.achieved_date, b.banner_date, a.achieved_at) DESC, a.id DESC
          `).all();

          return json({ ok: true, outputs: results || [] });
        }

        return json({ ok: false, error: "متد مجاز نیست." }, 405);
      }

      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response("Not found", { status: 404 });
    } catch (err) {
      return json({ ok: false, error: "خطای سرور: " + (err?.message || String(err)) }, 500);
    }
  }
};
