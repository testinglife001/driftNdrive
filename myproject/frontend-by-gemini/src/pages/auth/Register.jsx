// src/pages/auth/Register.jsx
import { useState } from "react"
import axiosInstance from "../../axios/axiosInstance"
import { useNavigate } from "react-router-dom"

export default function Register() {

  const navigate = useNavigate()

  const [form, setForm] = useState({
    email: "",
    first_name: "",
    last_name: "",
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

      await axiosInstance.post("accounts/register/", form)

      alert("Registration successful")

      navigate("/login")

    } catch (error) {

      console.error(error)

      alert("Registration failed")
    }
  }

  return (

    <div className="max-w-md mx-auto mt-20 bg-white p-6 shadow">

      <h2 className="text-2xl mb-4">Register</h2>

      <form onSubmit={handleSubmit} className="space-y-4">

        <input
          name="email"
          placeholder="Email"
          onChange={handleChange}
          className="w-full border p-2"
        />

        <input
          name="first_name"
          placeholder="First Name"
          onChange={handleChange}
          className="w-full border p-2"
        />

        <input
          name="last_name"
          placeholder="Last Name"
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

        <button className="bg-blue-500 text-white px-4 py-2 w-full">
          Register
        </button>

      </form>

    </div>
  )
}
