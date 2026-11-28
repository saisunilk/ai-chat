import axios from "axios";

const API_BASE_URL =  import.meta.env.VITE_API_URL;;

const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.removeItem("conversationId");

      if (!window.location.pathname.startsWith("/login") &&
          !window.location.pathname.startsWith("/signup")) {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  },
);

export default api;
