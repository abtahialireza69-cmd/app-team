function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function normalizeStr(val) {
  if (val === undefined || val === null) return null;
  const trimmed = String(val).trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!env.DB) {
    return jsonResponse({ ok: false, error: "اتصال دیتابیس (DB) تنظیم نشده است." }, 500);
  }

  try {
    const stmt = env.DB.prepare(`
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
      ORDER BY m.id DESC
    `);

    const { results } = await stmt.all();
    return jsonResponse({ ok: true, members: results || [] });
  } catch (err) {
    return jsonResponse({ ok: false, error: "خطا در خواندن اطلاعات: " + err.message }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) {
    return jsonResponse({ ok: false, error: "اتصال دیتابیس (DB) تنظیم نشده است." }, 500);
  }

  try {
    const body = await request.json();
    const member_code = normalizeStr(body.member_code);
    const full_name = normalizeStr(body.full_name);
    const avatar_data = normalizeStr(body.avatar_data);
    const upline_id = body.upline_id ? Number(body.upline_id) : null;
    const upline_name = normalizeStr(body.upline_name);
    const mobile = normalizeStr(body.mobile);
    const email = normalizeStr(body.email);
    const notes = normalizeStr(body.notes);

    if (!member_code) {
      return jsonResponse({ ok: false, error: "وارد کردن کد عضویت الزامی است." }, 400);
    }
    if (!full_name) {
      return jsonResponse({ ok: false, error: "وارد کردن نام و نام خانوادگی الزامی است." }, 400);
    }

    const existing = await env.DB.prepare("SELECT id FROM members WHERE member_code = ?")
      .bind(member_code)
      .first();
    if (existing) {
      return jsonResponse({ ok: false, error: "این کد قبلاً برای فرد دیگری ثبت شده است." }, 409);
    }

    const res = await env.DB.prepare(`
      INSERT INTO members (member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
      .bind(member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes)
      .run();

    const insertedId = res.meta?.last_row_id;
    return jsonResponse({ ok: true, id: insertedId }, 201);
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return jsonResponse({ ok: false, error: "این کد قبلاً ثبت شده است." }, 409);
    }
    return jsonResponse({ ok: false, error: "خطا در ثبت فرد جدید: " + err.message }, 500);
  }
}
