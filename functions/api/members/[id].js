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
  const { env, params } = context;
  const id = Number(params.id);
  if (!env.DB || !id) {
    return jsonResponse({ ok: false, error: "شناسه نامعتبر است." }, 400);
  }

  try {
    const member = await env.DB.prepare(`
      SELECT
        m.*,
        COALESCE(u.full_name, m.upline_name) AS resolved_upline_name,
        u.member_code AS upline_code
      FROM members m
      LEFT JOIN members u ON m.upline_id = u.id
      WHERE m.id = ?
    `)
      .bind(id)
      .first();

    if (!member) {
      return jsonResponse({ ok: false, error: "فرد مورد نظر پیدا نشد." }, 404);
    }

    const { results: achievements } = await env.DB.prepare(`
      SELECT
        a.id,
        a.banner_id,
        b.title AS banner_title,
        a.output_note,
        a.achieved_at
      FROM achievements a
      LEFT JOIN banners b ON a.banner_id = b.id
      WHERE a.member_id = ?
      ORDER BY a.achieved_at DESC
    `)
      .bind(id)
      .all();

    return jsonResponse({
      ok: true,
      member,
      achievements: achievements || []
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: "خطا در دریافت پروفایل: " + err.message }, 500);
  }
}

export async function onRequestPut(context) {
  const { request, env, params } = context;
  const id = Number(params.id);
  if (!env.DB || !id) {
    return jsonResponse({ ok: false, error: "شناسه نامعتبر است." }, 400);
  }

  try {
    const body = await request.json();
    const member_code = normalizeStr(body.member_code);
    const full_name = normalizeStr(body.full_name);
    const upline_id = body.upline_id ? Number(body.upline_id) : null;
    const upline_name = normalizeStr(body.upline_name);
    const mobile = normalizeStr(body.mobile);
    const email = normalizeStr(body.email);
    const notes = normalizeStr(body.notes);

    if (!member_code || !full_name) {
      return jsonResponse({ ok: false, error: "کد و نام و نام خانوادگی الزامی هستند." }, 400);
    }

    if (upline_id === id) {
      return jsonResponse({ ok: false, error: "فرد نمی‌تواند بالاسریِ خودش باشد." }, 400);
    }

    const duplicate = await env.DB.prepare("SELECT id FROM members WHERE member_code = ? AND id != ?")
      .bind(member_code, id)
      .first();
    if (duplicate) {
      return jsonResponse({ ok: false, error: "این کد متعلق به فرد دیگری است." }, 409);
    }

    if (body.remove_avatar) {
      await env.DB.prepare(`
        UPDATE members
        SET member_code = ?, full_name = ?, avatar_data = NULL, upline_id = ?, upline_name = ?,
            mobile = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
        .bind(member_code, full_name, upline_id, upline_name, mobile, email, notes, id)
        .run();
    } else if (body.avatar_data !== undefined) {
      const avatar_data = normalizeStr(body.avatar_data);
      await env.DB.prepare(`
        UPDATE members
        SET member_code = ?, full_name = ?, avatar_data = ?, upline_id = ?, upline_name = ?,
            mobile = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
        .bind(member_code, full_name, avatar_data, upline_id, upline_name, mobile, email, notes, id)
        .run();
    } else {
      await env.DB.prepare(`
        UPDATE members
        SET member_code = ?, full_name = ?, upline_id = ?, upline_name = ?,
            mobile = ?, email = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
        .bind(member_code, full_name, upline_id, upline_name, mobile, email, notes, id)
        .run();
    }

    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: "خطا در ویرایش: " + err.message }, 500);
  }
}

export async function onRequestDelete(context) {
  const { env, params } = context;
  const id = Number(params.id);
  if (!env.DB || !id) {
    return jsonResponse({ ok: false, error: "شناسه نامعتبر است." }, 400);
  }

  try {
    await env.DB.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
    return jsonResponse({ ok: true });
  } catch (err) {
    return jsonResponse({ ok: false, error: "خطا در حذف فرد: " + err.message }, 500);
  }
}
