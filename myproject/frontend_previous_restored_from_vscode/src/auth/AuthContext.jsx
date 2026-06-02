// src/auth/AuthContext.jsx
import { createContext, useState, useEffect } from "react"
import axiosInstance from "../axios/axiosInstance"
import { jwtDecode } from "jwt-decode"

export const AuthContext = createContext()

export const AuthProvider = ({ children }) => {

  const [user, setUser] = useState(null)

  useEffect(() => {

    const token = localStorage.getItem("access")

    if (token) {
      const decoded = jwtDecode(token)
      setUser(decoded)
    }

  }, [])

  const login = async (data) => {

    const res = await axiosInstance.post("accounts/login/", data)

    localStorage.setItem("access", res.data.access)
    localStorage.setItem("refresh", res.data.refresh)

    setUser(res.data.user)
  }

  const logout = () => {

    localStorage.removeItem("access")
    localStorage.removeItem("refresh")
    localStorage.clear()

    setUser(null)
  }

  return (

    <AuthContext.Provider value={{ user, login, logout }}>

      {children}

    </AuthContext.Provider>
    
  )
}
