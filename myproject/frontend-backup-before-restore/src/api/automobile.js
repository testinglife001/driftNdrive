// 📁 frontend/src/api/automobile.js
import api from "./axios";

const BASE = "/automobile";

export const fetchGroupPackage = async (id) => {
  const res = await api.get(`${BASE}/${id}/group-package/`);
  return res.data;
};

export const fetchGroupPackageCopy = async (id) => {
  const res = await api.get(`${BASE}/${id}/group-package-copy/`);
  return res.data;
};

export const listAutomobiles = async () => {
  const res = await api.get(`${BASE}/`);
  return res.data;
};

export const fetchAutomobile = async (id) => {
  const res = await api.get(`${BASE}/${id}/`);
  return res.data;
};

export const createAutomobile = async (payload) => {
  const isFormData = payload instanceof FormData;
  const res = await api.post(`${BASE}/create/`, payload, isFormData
    ? { headers: { "Content-Type": "multipart/form-data" } }
    : undefined
  );
  return res.data;
};

export const updateAutomobile = async (id, payload) => {
  const isFormData = payload instanceof FormData;
  const res = await api.put(`${BASE}/${id}/`, payload, isFormData
    ? { headers: { "Content-Type": "multipart/form-data" } }
    : undefined
  );
  return res.data;
};

export const deleteAutomobile = async (id) => {
  const res = await api.delete(`${BASE}/${id}/`);
  return res.data;
};

export const fetchAutomobileContents = async (id) => {
  const res = await api.get(`${BASE}/${id}/contents/`);
  return res.data;
};

export const fetchLatestContent = async (id) => {
  const res = await api.get(`${BASE}/${id}/content/latest/`);
  return res.data;
};

export const fetchLatestContentOrdered = async (id) => {
  const res = await api.get(`${BASE}/${id}/content/latest-ordered/`);
  return res.data;
};

export const generateContent = async (id) => {
  const res = await api.post(`${BASE}/${id}/generate/`);
  return res.data;
};

export const regenerateContent = async (id) => {
  const res = await api.post(`${BASE}/${id}/regenerate/`);
  return res.data;
};

export const generateVideo = async (id) => {
  const res = await api.post(`${BASE}/${id}/generate-video/`);
  return res.data;
};

export const generateSlideshow = async (id) => {
  const res = await api.post(`${BASE}/${id}/generate-slideshow/`);
  return res.data;
};

export const fullAuto = async (id) => {
  const res = await api.post(`${BASE}/${id}/full-auto/`);
  return res.data;
};

export const groupsByAccount = async (acc) => {
  const res = await api.get(`${BASE}/api/groups/${acc}/`);
  return res.data;
};

export const publishContent = async (contentId) => {
  const res = await api.post(`${BASE}/content/${contentId}/publish/`);
  return res.data;
};
