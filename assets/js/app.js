document.addEventListener("DOMContentLoaded", () => {
  const views = document.querySelectorAll(".view");
  const navButtons = document.querySelectorAll("[data-target]");
  const toastEl = document.getElementById("toast");

  const membersListEl = document.getElementById("members-list");
  const membersCountBadge = document.getElementById("members-count-badge");
  const searchInput = document.getElementById("member-search-input");

  const memberForm = document.getElementById("member-form");
  const formTitleEl = document.getElementById("member-form-title");
  const formBackBtn = document.getElementById("form-back-btn");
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

  const avatarInput = document.getElementById("member-avatar-input");
  const avatarPreviewImg = document.getElementById("avatar-preview-img");
  const avatarPlaceholder = document.getElementById("avatar-placeholder");
  const removeAvatarBtn = document.getElementById("remove-avatar-btn");

  const memberModal = document.getElementById("member-modal");
  const memberModalContent = document.getElementById("member-modal-content");

  let cachedMembers = [];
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
    if (!targetId) return;
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    views.forEach((view) => {
      view.classList.toggle("active", view.id === targetId);
    });

    if (pushHistory && window.history && window.history.pushState) {
      window.history.pushState({ view: targetId }, "", `#${targetId}`);
    }

    if (targetId === "view-names") {
      loadMembers();
    } else if (targetId === "view-add-person" && !editMemberIdInput.value) {
      resetMemberForm();
      populateUplineDropdown();
    }
  }

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      if (targetId === "view-add-person" && btn.id !== "form-back-btn") {
        resetMemberForm();
      }
      showView(targetId, true);
    });
  });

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

  async function populateUplineDropdown(excludeId = null, selectedId = null, manualName = "") {
    if (cachedMembers.length === 0) {
      try {
        const data = await TeamAPI.getMembers();
        cachedMembers = data.members || [];
      } catch (_) {}
    }

    const currentVal = selectedId ? String(selectedId) : manualName ? "__manual__" : "";
    uplineSelect.innerHTML = `
      <option value="">بدون بالاسری / انتخاب از لیست...</option>
      <option value="__manual__">وارد کردن نام بالاسری به صورت دستی</option>
    `;

    cachedMembers.forEach((m) => {
      if (excludeId && Number(m.id) === Number(excludeId)) return;
      const opt = document.createElement("option");
      opt.value = String(m.id);
      opt.textContent = `${m.full_name} (کد ${m.member_code})`;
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
    formTitleEl.textContent = "افزودن فرد جدید";
    submitBtn.textContent = "ثبت فرد در تیم";
    formBackBtn.setAttribute("data-target", "view-dashboard");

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
    formTitleEl.textContent = "ویرایش اطلاعات فرد";
    submitBtn.textContent = "ذخیره تغییرات";
    formBackBtn.setAttribute("data-target", "view-names");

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

    showView("view-add-person", true);
  }

  memberForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const editId = editMemberIdInput.value;
    const member_code = codeInput.value.trim();
    const full_name = fullNameInput.value.trim();

    if (!member_code || !full_name) {
      showToast("کد و نام و نام خانوادگی الزامی است");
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
    const prevBtnText = submitBtn.textContent;
    submitBtn.textContent = "در حال ذخیره...";

    try {
      if (editId) {
        await TeamAPI.updateMember(editId, payload);
        showToast("اطلاعات با موفقیت ویرایش شد");
      } else {
        await TeamAPI.createMember(payload);
        showToast("فرد جدید به تیم اضافه شد");
      }
      resetMemberForm();
      showView("view-names", true);
    } catch (err) {
      showToast(err.message || "خطا در ذخیره‌سازی");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevBtnText;
    }
  });

  function renderMembers(list) {
    membersCountBadge.textContent = toPersianDigits(list.length);

    if (!list.length) {
      membersListEl.innerHTML = `<div class="state-box">هنوز فردی ثبت نشده است.<br>از دکمه <strong>+</strong> بالا برای افزودن اولین عضو استفاده کنید.</div>`;
      return;
    }

    membersListEl.innerHTML = list
      .map((m) => {
        const initials = escapeHtml((m.full_name || "؟").trim().charAt(0));
        const avatarHtml = m.avatar_data
          ? `<img src="${m.avatar_data}" alt="${escapeHtml(m.full_name)}" loading="lazy" />`
          : initials;

        const subParts = [];
        if (m.upline_name) subParts.push(`بالاسری: ${escapeHtml(m.upline_name)}`);
        if (m.notes) subParts.push(escapeHtml(m.notes));
        else if (m.mobile) subParts.push(escapeHtml(m.mobile));
        const subText = subParts.length ? subParts.join(" • ") : "بدون توضیحات";

        return `
          <article class="member-card" data-member-id="${m.id}">
            <div class="member-avatar">${avatarHtml}</div>
            <div class="member-info">
              <div class="member-top-row">
                <span class="member-name">${escapeHtml(m.full_name)}</span>
                <span class="member-code-tag">کد ${escapeHtml(m.member_code)}</span>
              </div>
              <div class="member-sub">${subText}</div>
            </div>
            <svg class="member-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M15 18l-6-6 6-6"></path>
            </svg>
          </article>
        `;
      })
      .join("");

    membersListEl.querySelectorAll(".member-card").forEach((card) => {
      card.addEventListener("click", () => {
        const id = card.getAttribute("data-member-id");
        openMemberProfile(id);
      });
    });
  }

  async function loadMembers() {
    membersListEl.innerHTML = `<div class="state-box">در حال دریافت لیست اسامی...</div>`;
    try {
      const data = await TeamAPI.getMembers();
      cachedMembers = data.members || [];
      filterAndRender();
    } catch (err) {
      membersListEl.innerHTML = `<div class="state-box">${escapeHtml(err.message)}</div>`;
    }
  }

  function filterAndRender() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      renderMembers(cachedMembers);
      return;
    }
    const filtered = cachedMembers.filter((m) => {
      return (
        (m.full_name && m.full_name.toLowerCase().includes(q)) ||
        (m.member_code && m.member_code.toLowerCase().includes(q)) ||
        (m.mobile && m.mobile.toLowerCase().includes(q)) ||
        (m.upline_name && m.upline_name.toLowerCase().includes(q)) ||
        (m.notes && m.notes.toLowerCase().includes(q))
      );
    });
    renderMembers(filtered);
  }

  searchInput.addEventListener("input", filterAndRender);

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
          ? `${escapeHtml(m.resolved_upline_name)} (کد ${escapeHtml(m.upline_code)})`
          : escapeHtml(m.resolved_upline_name)
        : "—";

      const resumeHtml = achievements.length
        ? `<div class="resume-list">${achievements
            .map(
              (a) => `
              <div class="resume-item">
                <span>${escapeHtml(a.banner_title || "جریان")}</span>
                <span class="meta-label">${escapeHtml(a.output_note || "")}</span>
              </div>`
            )
            .join("")}</div>`
        : `<div class="resume-empty">هنوز دستاوردی در جریان‌ها ثبت نشده است.</div>`;

      memberModalContent.innerHTML = `
        <div class="profile-header">
          <div class="profile-avatar-lg">${avatarHtml}</div>
          <div>
            <h2 style="font-size:1.15rem;font-weight:700;margin-bottom:4px;">${escapeHtml(m.full_name)}</h2>
            <span class="member-code-tag">کد اختصاصی: ${escapeHtml(m.member_code)}</span>
          </div>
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

        <div class="resume-section-title">رزومه و دستاوردها (${toPersianDigits(achievements.length)})</div>
        ${resumeHtml}

        <div class="sheet-actions">
          <button type="button" class="btn-secondary" id="modal-edit-btn">ویرایش اطلاعات</button>
          <button type="button" class="btn-danger-outline" id="modal-delete-btn">حذف فرد</button>
        </div>
      `;

      document.getElementById("modal-edit-btn").addEventListener("click", () => {
        openEditForm(m);
      });

      document.getElementById("modal-delete-btn").addEventListener("click", async () => {
        if (!confirm(`آیا از حذف «${m.full_name}» مطمئن هستید؟`)) return;
        try {
          await TeamAPI.deleteMember(m.id);
          closeModal();
          showToast("فرد با موفقیت حذف شد");
          loadMembers();
        } catch (err) {
          showToast(err.message);
        }
      });
    } catch (err) {
      memberModalContent.innerHTML = `<div class="state-box">${escapeHtml(err.message)}</div>`;
    }
  }

  if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
});
