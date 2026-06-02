// src/pages/auth/Login.jsx
import { useState, useContext } from "react"
import { AuthContext } from "../../auth/AuthContext"
import { useNavigate } from "react-router-dom"

export default function Login() {

  const navigate = useNavigate()

  const { login } = useContext(AuthContext)

  const [form, setForm] = useState({
    email: "",
    password: ""
  })

  const handleChange = (e) => {

    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {

    e.preventDefault()

    try {

      await login(form)

      navigate("/profile")

    } catch (error) {

      console.error(error)

      alert("Invalid login")
    }
  }

  return (

    <div className="max-w-md mx-auto mt-20 bg-white p-6 shadow">

      <h2 className="text-2xl mb-4">Login</h2>

      <form onSubmit={handleSubmit} className="space-y-4">

        <input
          name="email"
          placeholder="Email"
          onChange={handleChange}
          className="w-full border p-2"
        />

        <input
          name="password"
          type="password"
          placeholder="Password"
          onChange={handleChange}
          className="w-full border p-2"
        />

        <button className="bg-green-500 text-white px-4 py-2 w-full">
          Login
        </button>

      </form>

    </div>
  )
}
