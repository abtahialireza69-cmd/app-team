const TeamAPI = {
  async request(url, options = {}) {
    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });

    let data = null;
    try {
      data = await res.json();
    } catch (_) {
      throw new Error("پاسخ نامعتبر از سرور دریافت شد.");
    }

    if (!res.ok || !data.ok) {
      throw new Error(data?.error || "خطا در ارتباط با سرور");
    }
    return data;
  },

  getMembers() {
    return this.request("/api/members");
  },

  getMemberDetail(id) {
    return this.request(`/api/members/${id}`);
  },

  createMember(payload) {
    return this.request("/api/members", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  updateMember(id, payload) {
    return this.request(`/api/members/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload)
    });
  },

  deleteMember(id) {
    return this.request(`/api/members/${id}`, {
      method: "DELETE"
    });
  },

  getBanners() {
    return this.request("/api/banners");
  },

  createBanner(payload) {
    return this.request("/api/banners", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },

  getOutputs() {
    return this.request("/api/outputs");
  }
};
