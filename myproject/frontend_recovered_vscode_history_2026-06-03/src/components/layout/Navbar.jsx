// src/components/layout/Navbar.jsx
import { Link } from "react-router-dom"

export default function Navbar() {

  return (
    <nav className="bg-white shadow p-4 flex justify-between">

      <Link to="/" className="font-bold text-xl">
        Car Earth
      </Link>

      <div className="space-x-4">

        <Link to="/login">Login</Link>

        <Link to="/register">Register</Link>

        <Link to="/profile">Profile</Link>

      </div>

    </nav>
  )
}
