import { createContext, useState, useEffect, useContext } from "react";
import api from "../api/axios";
import { ENDPOINTS } from "../api/endpoints";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Check for token on mount and fetch user profile
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("access_token");
      if (token) {
        try {
          // Set default header manually for this request since api interceptor handles it too
          // but we want to confirm validity by fetching profile
          const response = await api.get(ENDPOINTS.PROFILE);
          setUser(response.data);
          setIsAuthenticated(true);
        } catch (error) {
          console.error("Auth check failed:", error);
          logout();
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (email, password) => {
    try {
      const response = await api.post(ENDPOINTS.LOGIN, { email, password });
      const { access, refresh } = response.data;
      
      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);
      
      setIsAuthenticated(true);
      
      // Fetch user profile immediately after login
      const profileRes = await api.get(ENDPOINTS.PROFILE);
      setUser(profileRes.data);
      
      return true;
    } catch (error) {
      console.error("Login failed:", error);
      throw error;
    }
  };

  const facebookLogin = async (accessToken) => {
    try {
      const response = await api.post(ENDPOINTS.FACEBOOK_LOGIN, { access_token: accessToken });
      const { access, refresh } = response.data;
      
      localStorage.setItem("access_token", access);
      localStorage.setItem("refresh_token", refresh);
      
      setIsAuthenticated(true);
      
      // Fetch user profile immediately after login
      const profileRes = await api.get(ENDPOINTS.PROFILE);
      setUser(profileRes.data);
      
      return true;
    } catch (error) {
      console.error("Facebook login failed:", error);
      throw error;
    }
  };

  const register = async (userData) => {
    try {
      await api.post(ENDPOINTS.REGISTER, userData);
      return true; // Registration successful
    } catch (error) {
      console.error("Registration failed:", error);
      throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setUser(null);
    setIsAuthenticated(false);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, facebookLogin, register, logout, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
