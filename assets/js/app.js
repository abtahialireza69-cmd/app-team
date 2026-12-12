document.addEventListener("DOMContentLoaded", () => {
  const ZAHRA_CODE = "HPH20220728000045";

  const views = document.querySelectorAll(".view");
  const toastEl = document.getElementById("toast");

  const enterTeamBtn = document.getElementById("enter-team-btn");
  const backToEntryBtn = document.getElementById("back-to-entry-btn");
  const btnOpenAddMember = document.getElementById("btn-open-add-member");
  const btnOpenAddBanner = document.getElementById("btn-open-add-banner");
  const btnOpenOutputs = document.getElementById("btn-open-outputs");

  const membersCountBadge = document.getElementById("members-count-badge");
  const searchInput = document.getElementById("member-search-input");
  const hierarchyListEl = document.getElementById("team-hierarchy-list");

  const memberForm = document.getElementById("member-form");
  const memberFormBackBtn = document.getElementById("member-form-back-btn");
  const formTitleEl = document.getElementById("member-form-title");
  const editMemberIdInput = document.getElementById("edit-member-id");
  const codeInput = document.getElementById("member-code");
  const fullNameInput = document.getElementById("member-fullname");
  const uplineSelect = document.getElementById("member-upline-select");
  const manualUplineGroup = document.getElementById("manual-upline-group");
  const uplineNameInput = document.getElementById("member-upline-name");
  const mobileInput = document.getElementById("member-mobile");
  const emailInput = document.getElementById("member-email");
  const notesInput = document.getElementById("member-notes");
  const submitBtn = document.getElementById("member-submit-btn");
  const editDeleteZone = document.getElementById("edit-delete-zone");
  const formDeleteMemberBtn = document.getElementById("form-delete-member-btn");

  const avatarInput = document.getElementById("member-avatar-input");
  const avatarPreviewImg = document.getElementById("avatar-preview-img");
  const avatarPlaceholder = document.getElementById("avatar-placeholder");
  const removeAvatarBtn = document.getElementById("remove-avatar-btn");

  const bannerBackBtn = document.getElementById("banner-back-btn");
  const bannerForm = document.getElementById("banner-form");
  const bannerTypeInput = document.getElementById("banner-type");
  const bannerTitleInput = document.getElementById("banner-title");
  const bannerDateInput = document.getElementById("banner-date");
  const bannerDescInput = document.getElementById("banner-desc");
  const bannerChecklistEl = document.getElementById("banner-members-checklist");
  const bannerSubmitBtn = document.getElementById("banner-submit-btn");
  const bannersListEl = document.getElementById("banners-list");

  const outputsBackBtn = document.getElementById("outputs-back-btn");
  const outputsListEl = document.getElementById("outputs-list");
  const copyOutputsBtn = document.getElementById("copy-outputs-btn");
  const downloadCsvBtn = document.getElementById("download-csv-btn");

  const memberModal = document.getElementById("member-modal");
  const memberModalContent = document.getElementById("member-modal-content");

  let cachedMembers = [];
  let cachedOutputs = [];
  let pendingAvatarBase64 = undefined;
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("show");
    }, 2800);
  }

  function escapeHtml(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toPersianDigits(num) {
    return String(num).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  }

  function showView(targetId, pushHistory = true) {
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    views.forEach((v) => v.classList.toggle("active", v.id === targetId));

    if (pushHistory && window.history && window.history.pushState) {
      window.history.pushState({ view: targetId }, "", `#${targetId}`);
    }

    if (targetId === "view-team") {
      loadTeamHierarchy();
    } else if (targetId === "view-member-form" && !editMemberIdInput.value) {
      resetMemberForm();
      populateUplineDropdown();
    } else if (targetId === "view-add-banner") {
      loadBannerScreenData();
    } else if (targetId === "view-outputs") {
      loadOutputs();
    }
  }

  enterTeamBtn.addEventListener("click", () => showView("view-team", true));
  backToEntryBtn.addEventListener("click", () => showView("view-entry", true));

  btnOpenAddMember.addEventListener("click", () => {
    resetMemberForm();
    showView("view-member-form", true);
  });

  btnOpenAddBanner.addEventListener("click", () => showView("view-add-banner", true));
  btnOpenOutputs.addEventListener("click", () => showView("view-outputs", true));

  memberFormBackBtn.addEventListener("click", () => showView("view-team", true));
  bannerBackBtn.addEventListener("click", () => showView("view-team", true));
  outputsBackBtn.addEventListener("click", () => showView("view-team", true));

  window.addEventListener("popstate", (event) => {
    if (!memberModal.classList.contains("hidden")) {
      closeModal();
      return;
    }
    const viewId = event.state?.view || "view-entry";
    showView(viewId, false);
  });

  if (window.history && window.history.replaceState) {
    window.history.replaceState({ view: "view-entry" }, "", "#view-entry");
  }

  function compressSquareImage(file, size = 280, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");

          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;

          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  avatarInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressSquareImage(file, 280, 0.82);
      pendingAvatarBase64 = compressed;
      avatarPreviewImg.src = compressed;
      avatarPreviewImg.classList.remove("hidden");
      avatarPlaceholder.classList.add("hidden");
      removeAvatarBtn.classList.remove("hidden");
    } catch (_) {
      showToast("خطا در پردازش عکس");
    }
  });

  removeAvatarBtn.addEventListener("click", () => {
    pendingAvatarBase64 = null;
    avatarInput.value = "";
    avatarPreviewImg.src = "";
    avatarPreviewImg.classList.add("hidden");
    avatarPlaceholder.classList.remove("hidden");
    removeAvatarBtn.classList.add("hidden");
  });

  uplineSelect.addEventListener("change", () => {
    if (uplineSelect.value === "__manual__") {
      manualUplineGroup.classList.remove("hidden");
    } else {
      manualUplineGroup.classList.add("hidden");
      uplineNameInput.value = "";
    }
  });

  async function ensureMembersLoaded() {
    if (!cachedMembers.length) {
      const data = await TeamAPI.getMembers();
      cachedMembers = data.members || [];
    }
    return cachedMembers;
  }

  async function populateUplineDropdown(excludeId = null, selectedId = null, manualName = "") {
    try {
      await ensureMembersLoaded();
    } catch (_) {}

    const defaultZahra = !excludeId && !selectedId && !manualName
      ? cachedMembers.find((m) => String(m.member_code).trim() === ZAHRA_CODE)
      : null;

    const currentVal = selectedId
      ? String(selectedId)
      : manualName
      ? "__manual__"
      : defaultZahra
      ? String(defaultZahra.id)
      : "";

    uplineSelect.innerHTML = `
      <option value="">بدون بالاسری (در رأس)</option>
      <option value="__manual__">وارد کردن نام بالاسری به صورت دستی</option>
    `;

    cachedMembers.forEach((m) => {
      if (excludeId && Number(m.id) === Number(excludeId)) return;
      const opt = document.createElement("option");
      opt.value = String(m.id);
      opt.textContent = `${m.full_name} (${m.member_code})`;
      uplineSelect.appendChild(opt);
    });

    uplineSelect.value = currentVal;
    if (currentVal === "__manual__") {
      manualUplineGroup.classList.remove("hidden");
      uplineNameInput.value = manualName || "";
    } else {
      manualUplineGroup.classList.add("hidden");
      uplineNameInput.value = "";
    }
  }

  function resetMemberForm() {
    memberForm.reset();
    editMemberIdInput.value = "";
    pendingAvatarBase64 = undefined;
    formTitleEl.textContent = "افزودن عضو جدید";
    submitBtn.textContent = "ثبت عضو در تیم";
    editDeleteZone.classList.add("hidden");

    avatarPreviewImg.src = "";
    avatarPreviewImg.classList.add("hidden");
    avatarPlaceholder.classList.remove("hidden");
    removeAvatarBtn.classList.add("hidden");
    manualUplineGroup.classList.add("hidden");
  }

  function openEditForm(member) {
    closeModal();
    resetMemberForm();

    editMemberIdInput.value = member.id;
    formTitleEl.textContent = "ویرایش اطلاعات عضو";
    submitBtn.textContent = "ذخیره تغییرات";
    editDeleteZone.classList.remove("hidden");

    codeInput.value = member.member_code || "";
    fullNameInput.value = member.full_name || "";
    mobileInput.value = member.mobile || "";
    emailInput.value = member.email || "";
    notesInput.value = member.notes || "";

    if (member.avatar_data) {
      avatarPreviewImg.src = member.avatar_data;
      avatarPreviewImg.classList.remove("hidden");
      avatarPlaceholder.classList.add("hidden");
      removeAvatarBtn.classList.remove("hidden");
    }

    populateUplineDropdown(
      member.id,
      member.upline_id,
      !member.upline_id ? member.resolved_upline_name || member.upline_name || "" : ""
    );

    showView("view-member-form", true);
  }

  formDeleteMemberBtn.addEventListener("click", async () => {
    const id = editMemberIdInput.value;
    const name = fullNameInput.value.trim() || "این عضو";
    if (!id) return;
    if (!confirm(`آیا از حذف «${name}» از تیم مطمئن هستید؟`)) return;

    formDeleteMemberBtn.disabled = true;
    try {
      await TeamAPI.deleteMember(id);
      cachedMembers = [];
      resetMemberForm();
      showToast("عضو با موفقیت حذف شد");
      showView("view-team", true);
    } catch (err) {
      showToast(err.message || "خطا در حذف عضو");
    } finally {
      formDeleteMemberBtn.disabled = false;
    }
  });

  memberForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = editMemberIdInput.value;
    const member_code = codeInput.value.trim();
    const full_name = fullNameInput.value.trim();

    if (!member_code || !full_name) {
      showToast("کد اختصاصی و نام و نام خانوادگی الزامی است");
      return;
    }

    const uplineChoice = uplineSelect.value;
    let upline_id = null;
    let upline_name = null;

    if (uplineChoice === "__manual__") {
      upline_name = uplineNameInput.value.trim() || null;
    } else if (uplineChoice) {
      upline_id = Number(uplineChoice);
      const foundUpline = cachedMembers.find((m) => Number(m.id) === upline_id);
      upline_name = foundUpline ? foundUpline.full_name : null;
    }

    const payload = {
      member_code,
      full_name,
      upline_id,
      upline_name,
      mobile: mobileInput.value.trim() || null,
      email: emailInput.value.trim() || null,
      notes: notesInput.value.trim() || null
    };

    if (editId) {
      if (pendingAvatarBase64 === null) {
        payload.remove_avatar = true;
      } else if (typeof pendingAvatarBase64 === "string") {
        payload.avatar_data = pendingAvatarBase64;
      }
    } else {
      payload.avatar_data = typeof pendingAvatarBase64 === "string" ? pendingAvatarBase64 : null;
    }

    submitBtn.disabled = true;
    const prevText = submitBtn.textContent;
    submitBtn.textContent = "در حال ذخیره...";

    try {
      if (editId) {
        await TeamAPI.updateMember(editId, payload);
        showToast("تغییرات با موفقیت ذخیره شد");
      } else {
        await TeamAPI.createMember(payload);
        showToast("عضو جدید به تیم اضافه شد");
      }
      cachedMembers = [];
      resetMemberForm();
      showView("view-team", true);
    } catch (err) {
      showToast(err.message || "خطا در ذخیره‌سازی");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevText;
    }
  });

  function isZahraRoot(member) {
    return String(member.member_code || "").trim() === ZAHRA_CODE;
  }

  function renderMemberCard(member, level, parentMember = null, isFiltered = false) {
    const initials = escapeHtml((member.full_name || "؟").trim().charAt(0));
    const avatarHtml = member.avatar_data
      ? `<img src="${member.avatar_data}" alt="${escapeHtml(member.full_name)}" loading="lazy" />`
      : initials;

    const isRootZahra = isZahraRoot(member);
    const levelBadge = isRootZahra
      ? `<span class="level-tag root-tag">رأس تیم</span>`
      : level === 1
      ? `<span class="level-tag l1-tag">لول ۱</span>`
      : level === 2
      ? `<span class="level-tag l2-tag">لول ۲</span>`
      : `<span class="level-tag ln-tag">لول ${toPersianDigits(level)}</span>`;

    const relationText = isRootZahra
      ? "نفر اول کل مجموعه"
      : parentMember
      ? `بالاسری: ${escapeHtml(parentMember.full_name)} (لول ${toPersianDigits(Math.max(0, level - 1))})`
      : member.upline_name
      ? `بالاسری: ${escapeHtml(member.upline_name)}`
      : "بدون بالاسری ثبت‌شده";

    const extraSub = member.notes ? ` • ${escapeHtml(member.notes)}` : "";

    return `
      <div class="tree-node level-${Math.min(level, 3)}">
        <article class="member-card ${isRootZahra ? "is-root" : ""}" data-member-id="${member.id}">
          <div class="member-avatar">${avatarHtml}</div>
          <div class="member-info">
            <div class="member-top-row">
              <span class="member-name">${escapeHtml(member.full_name)}</span>
              ${levelBadge}
              <span class="member-code-tag">${escapeHtml(member.member_code)}</span>
            </div>
            <div class="member-sub">${relationText}${extraSub}</div>
          </div>
          <svg class="member-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 18l-6-6 6-6"></path>
          </svg>
        </article>
      </div>
    `;
  }

  function renderHierarchy(members, query = "") {
    membersCountBadge.textContent = toPersianDigits(members.length);

    if (!members.length) {
      hierarchyListEl.innerHTML = `<div class="state-box">هنوز عضوی ثبت نشده است.<br>از دکمه <strong>افزودن اعضا</strong> بالا برای ثبت نفر اول یا اعضای تیم استفاده کنید.</div>`;
      return;
    }

    const q = query.trim().toLowerCase();
    const byId = new Map();
    const childrenByParentId = new Map();

    members.forEach((m) => {
      byId.set(Number(m.id), m);
      if (m.upline_id) {
        const pid = Number(m.upline_id);
        if (!childrenByParentId.has(pid)) childrenByParentId.set(pid, []);
        childrenByParentId.get(pid).push(m);
      }
    });

    if (q) {
      const matched = members.filter((m) => {
        const parent = m.upline_id ? byId.get(Number(m.upline_id)) : null;
        const upName = parent?.full_name || m.upline_name || "";
        return (
          (m.full_name && m.full_name.toLowerCase().includes(q)) ||
          (m.member_code && m.member_code.toLowerCase().includes(q)) ||
          upName.toLowerCase().includes(q) ||
          (m.notes && m.notes.toLowerCase().includes(q))
        );
      });

      if (!matched.length) {
        hierarchyListEl.innerHTML = `<div class="state-box">نتیجه‌ای با این عبارت پیدا نشد.</div>`;
        return;
      }

      hierarchyListEl.innerHTML = matched
        .map((m) => {
          const parent = m.upline_id ? byId.get(Number(m.upline_id)) : null;
          const lvl = isZahraRoot(m) ? 0 : parent && isZahraRoot(parent) ? 1 : parent ? 2 : 1;
          return renderMemberCard(m, lvl, parent, true);
        })
        .join("");

      bindMemberCardClicks();
      return;
    }

    const visited = new Set();
    let html = "";

    const zahraNode = members.find((m) => isZahraRoot(m));

    function renderBranch(member, level, parentMember = null) {
      if (visited.has(Number(member.id))) return "";
      visited.add(Number(member.id));

      const kids = childrenByParentId.get(Number(member.id)) || [];
      let branchHtml = renderMemberCard(member, level, parentMember, false);

      if (kids.length) {
        branchHtml += `<div class="tree-children">`;
        kids.forEach((child) => {
          branchHtml += renderBranch(child, level + 1, member);
        });
        branchHtml += `</div>`;
      }

      return branchHtml;
    }

    if (zahraNode) {
      html += renderBranch(zahraNode, 0, null);
    }

    const remainingRoots = members.filter(
      (m) => !visited.has(Number(m.id)) && (!m.upline_id || !byId.has(Number(m.upline_id)))
    );

    remainingRoots.forEach((root) => {
      html += renderBranch(root, zahraNode ? 1 : 0, zahraNode || null);
    });

    const anyLeft = members.filter((m) => !visited.has(Number(m.id)));
    anyLeft.forEach((rem) => {
      const parent = rem.upline_id ? byId.get(Number(rem.upline_id)) : null;
      html += renderBranch(rem, 2, parent || null);
    });

    hierarchyListEl.innerHTML = html;
    bindMemberCardClicks();
  }

  function bindMemberCardClicks() {
    hierarchyListEl.querySelectorAll(".member-card").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.getAttribute("data-member-id");
        openMemberProfile(id);
      });
    });
  }

  async function loadTeamHierarchy() {
    hierarchyListEl.innerHTML = `<div class="state-box">در حال بارگذاری ساختار تیم...</div>`;
    try {
      const data = await TeamAPI.getMembers();
      cachedMembers = data.members || [];
      renderHierarchy(cachedMembers, searchInput.value);
    } catch (err) {
      hierarchyListEl.innerHTML = `<div class="state-box">${escapeHtml(err.message)}</div>`;
    }
  }

  searchInput.addEventListener("input", () => {
    renderHierarchy(cachedMembers, searchInput.value);
  });

  function closeModal() {
    memberModal.classList.add("hidden");
    memberModalContent.innerHTML = "";
  }

  memberModal.addEventListener("click", (e) => {
    if (e.target === memberModal) {
      closeModal();
    }
  });

  async function openMemberProfile(id) {
    memberModal.classList.remove("hidden");
    memberModalContent.innerHTML = `<div class="state-box">در حال بارگذاری پروفایل...</div>`;

    try {
      const data = await TeamAPI.getMemberDetail(id);
      const m = data.member;
      const achievements = data.achievements || [];

      const avatarHtml = m.avatar_data
        ? `<img src="${m.avatar_data}" alt="${escapeHtml(m.full_name)}" />`
        : escapeHtml((m.full_name || "؟").trim().charAt(0));

      const uplineDisplay = m.resolved_upline_name
        ? m.upline_code
          ? `${escapeHtml(m.resolved_upline_name)} (${escapeHtml(m.upline_code)})`
          : escapeHtml(m.resolved_upline_name)
        : isZahraRoot(m)
        ? "رأس تیم"
        : "—";

      const historyHtml = achievements.length
        ? `<div class="resume-list">${achievements
            .map((a) => {
              const isMedal = a.item_type === "medal";
              const typeLabel = isMedal ? "مدال" : "بنر";
              const dateText = a.achieved_date ? toPersianDigits(escapeHtml(a.achieved_date)) : "—";
              const titleText = escapeHtml(a.item_title || "مورد ثبت‌شده");
              const noteText = a.output_note ? `<div class="resume-note">${escapeHtml(a.output_note)}</div>` : "";

              return `
                <div class="resume-item">
                  <div class="resume-main">
                    <div class="resume-top">
                      <span class="resume-badge ${isMedal ? "is-medal" : "is-banner"}">${typeLabel}</span>
                      <span class="resume-title">${titleText}</span>
                    </div>
                    ${noteText}
                  </div>
                  <span class="resume-date">${dateText}</span>
                </div>
              `;
            })
            .join("")}</div>`
        : `<div class="resume-empty">هنوز مدال یا بنری برای این عضو ثبت نشده است.</div>`;

      memberModalContent.innerHTML = `
        <div class="profile-header">
          <div class="profile-avatar-lg">${avatarHtml}</div>
          <div style="flex:1;min-width:0;">
            <h2 style="font-size:1.12rem;font-weight:700;margin-bottom:4px;">${escapeHtml(m.full_name)}</h2>
            <span class="member-code-tag">${escapeHtml(m.member_code)}</span>
          </div>
          <button type="button" class="btn-edit-profile" id="modal-edit-btn">ویرایش</button>
        </div>

        <div class="profile-meta-list">
          <div class="meta-row">
            <span class="meta-label">بالاسری:</span>
            <span class="meta-val">${uplineDisplay}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">موبایل:</span>
            <span class="meta-val" dir="ltr">${escapeHtml(m.mobile || "—")}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">ایمیل:</span>
            <span class="meta-val" dir="ltr">${escapeHtml(m.email || "—")}</span>
          </div>
          <div class="meta-row">
            <span class="meta-label">توضیحات:</span>
            <span class="meta-val">${escapeHtml(m.notes || "—")}</span>
          </div>
        </div>

        <div class="resume-section-title">تاریخچه مدال‌ها و بنرها (${toPersianDigits(achievements.length)})</div>
        ${historyHtml}
      `;

      document.getElementById("modal-edit-btn").addEventListener("click", () => {
        openEditForm(m);
      });
    } catch (err) {
      memberModalContent.innerHTML = `<div class="state-box">${escapeHtml(err.message)}</div>`;
    }
  }

  async function loadBannerScreenData() {
    if (!bannerDateInput.value) {
      bannerDateInput.value = new Date().toISOString().slice(0, 10);
    }

    try {
      await ensureMembersLoaded();
    } catch (_) {}

    if (!cachedMembers.length) {
      bannerChecklistEl.innerHTML = `<div class="state-box" style="padding:16px;">ابتدا عضوی ثبت کنید.</div>`;
    } else {
      bannerChecklistEl.innerHTML = cachedMembers
        .map(
          (m) => `
          <label class="check-row">
            <input type="checkbox" class="banner-member-cb" value="${m.id}" />
            <span>${escapeHtml(m.full_name)} <small>(${escapeHtml(m.member_code)})</small></span>
          </label>
        `
        )
        .join("");
    }

    bannersListEl.innerHTML = `<div class="state-box" style="padding:16px;">در حال بارگذاری...</div>`;
    try {
      const data = await TeamAPI.getBanners();
      const banners = data.banners || [];
      if (!banners.length) {
        bannersListEl.innerHTML = `<div class="state-box" style="padding:16px;">هنوز بنر یا مدالی ثبت نشده است.</div>`;
        return;
      }

      bannersListEl.innerHTML = banners
        .map((b) => {
          const isMedal = b.item_type === "medal";
          return `
            <div class="banner-card">
              <div>
                <div class="resume-top">
                  <span class="resume-badge ${isMedal ? "is-medal" : "is-banner"}">${isMedal ? "مدال" : "بنر"}</span>
                  <span class="resume-title">${escapeHtml(b.title)}</span>
                </div>
                ${b.description ? `<div class="resume-note">${escapeHtml(b.description)}</div>` : ""}
              </div>
              <div class="banner-card-meta">
                <span>${toPersianDigits(b.recipients_count || 0)} نفر</span>
                <span>${toPersianDigits(escapeHtml(b.banner_date || ""))}</span>
              </div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      bannersListEl.innerHTML = `<div class="state-box" style="padding:16px;">${escapeHtml(err.message)}</div>`;
    }
  }

  bannerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = bannerTitleInput.value.trim();
    if (!title) {
      showToast("عنوان بنر یا مدال الزامی است");
      return;
    }

    const member_ids = Array.from(document.querySelectorAll(".banner-member-cb:checked")).map((cb) =>
      Number(cb.value)
    );

    bannerSubmitBtn.disabled = true;
    const prev = bannerSubmitBtn.textContent;
    bannerSubmitBtn.textContent = "در حال ثبت...";

    try {
      await TeamAPI.createBanner({
        item_type: bannerTypeInput.value,
        title,
        banner_date: bannerDateInput.value || null,
        description: bannerDescInput.value.trim() || null,
        member_ids
      });

      bannerTitleInput.value = "";
      bannerDescInput.value = "";
      document.querySelectorAll(".banner-member-cb").forEach((cb) => {
        cb.checked = false;
      });

      showToast("بنر ثبت شد و به پروفایل‌ها اضافه گردید");
      loadBannerScreenData();
    } catch (err) {
      showToast(err.message || "خطا در ثبت بنر");
    } finally {
      bannerSubmitBtn.disabled = false;
      bannerSubmitBtn.textContent = prev;
    }
  });

  async function loadOutputs() {
    outputsListEl.innerHTML = `<div class="state-box">در حال دریافت خروجی‌ها...</div>`;
    try {
      const data = await TeamAPI.getOutputs();
      cachedOutputs = data.outputs || [];

      if (!cachedOutputs.length) {
        outputsListEl.innerHTML = `<div class="state-box">هنوز خروجی یا دستاوردی ثبت نشده است.</div>`;
        return;
      }

      outputsListEl.innerHTML = cachedOutputs
        .map((o) => {
          const isMedal = o.item_type === "medal";
          return `
            <div class="output-card">
              <div class="output-top">
                <span class="member-name">${escapeHtml(o.member_name || "عضو")}</span>
                <span class="member-code-tag">${escapeHtml(o.member_code || "")}</span>
                <span class="resume-badge ${isMedal ? "is-medal" : "is-banner"}">${isMedal ? "مدال" : "بنر"}</span>
              </div>
              <div class="output-title">${escapeHtml(o.item_title || "")}</div>
              ${o.output_note ? `<div class="resume-note">${escapeHtml(o.output_note)}</div>` : ""}
              <div class="output-date">${toPersianDigits(escapeHtml(o.achieved_date || ""))}</div>
            </div>
          `;
        })
        .join("");
    } catch (err) {
      outputsListEl.innerHTML = `<div class="state-box">${escapeHtml(err.message)}</div>`;
    }
  }

  copyOutputsBtn.addEventListener("click", async () => {
    if (!cachedOutputs.length) {
      showToast("خروجی‌ای برای کپی وجود ندارد");
      return;
    }
    const text = cachedOutputs
      .map(
        (o) =>
          `${o.member_name || ""} (${o.member_code || ""}) | ${o.item_type === "medal" ? "مدال" : "بنر"}: ${
            o.item_title || ""
          } | تاریخ: ${o.achieved_date || ""}`
      )
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      showToast("گزارش متنی کپی شد");
    } catch (_) {
      showToast("امکان کپی خودکار در این مرورگر نیست");
    }
  });

  downloadCsvBtn.addEventListener("click", () => {
    if (!cachedOutputs.length) {
      showToast("خروجی‌ای برای دانلود وجود ندارد");
      return;
    }
    const header = ["نام", "کد", "نوع", "عنوان", "توضیحات", "تاریخ"];
    const rows = cachedOutputs.map((o) => [
      o.member_name || "",
      o.member_code || "",
      o.item_type === "medal" ? "مدال" : "بنر",
      o.item_title || "",
      o.output_note || "",
      o.achieved_date || ""
    ]);

    const csvContent =
      "\uFEFF" +
      [header, ...rows]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "team-zahra-outputs.csv";
    a.click();
    URL.revokeObjectURL(url);
    showToast("فایل CSV دانلود شد");
  });
});
