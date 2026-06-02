// 📁 frontend/src/api/automobile.js
import axios from "axios";
import api from "./axios";

const BASE = "http://127.0.0.1:8000/api/automobile";

export const fetchGroupPackage = async (id) => {
  const res = await api.get(`${BASE}/${id}/group-package/`);
  return res.data;
};