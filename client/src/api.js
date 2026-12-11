const API_BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? "" : "http://localhost:5000");

export function getToken() {
  return localStorage.getItem("token");
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveAuth(token, user) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}

async function request(path, options = {}) {
  const token = getToken();
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const headers = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) {
      clearAuth();
      window.location.href = "/login";
    }
    throw new Error(data.error || "Request failed");
  }
  return data;
}

export const api = {
  signup: (body) => request("/api/auth/signup", { method: "POST", body: JSON.stringify(body) }),
  login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  getProfile: () => request("/api/auth/profile"),
  updateProfile: (profile) =>
    request("/api/auth/profile", { method: "PATCH", body: JSON.stringify({ profile }) }),
  listChats: () => request("/api/chat/list"),
  newChat: () => request("/api/chat/new", { method: "POST" }),
  getChat: (id) => request(`/api/chat/${id}`),
  sendMessage: (id, message, language, answer) =>
    request(`/api/chat/${id}/message`, {
      method: "POST",
      body: JSON.stringify({ message, language, answer }),
    }),
  skipField: (id, field, language) =>
    request(`/api/chat/${id}/skip`, {
      method: "POST",
      body: JSON.stringify({ field, language }),
    }),
  uploadPhoto: (id, file) => {
    const form = new FormData();
    form.append("photo", file);
    return request(`/api/chat/${id}/photo`, { method: "POST", body: form });
  },
  confirmPhoto: (id, candidates, language) =>
    request(`/api/chat/${id}/photo/confirm`, {
      method: "POST",
      body: JSON.stringify({ candidates, language }),
    }),
  whatIf: (id, field, value) =>
    request(`/api/chat/${id}/whatif`, {
      method: "POST",
      body: JSON.stringify({ field, value }),
    }),
  createPass: (id) => request(`/api/chat/${id}/pass`, { method: "POST" }),
  getPass: (passId) => request(`/api/pass/${encodeURIComponent(passId)}`),
};
