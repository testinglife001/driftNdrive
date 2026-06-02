// src/pages/user/Profile.jsx
// Includes view + edit profile.
import { useEffect, useState } from "react"
import axiosInstance from "../../axios/axiosInstance"

export default function Profile() {

  const [profile, setProfile] = useState(null)

  const [editMode, setEditMode] = useState(false)

  const [form, setForm] = useState({
    phone: "",
    address: "",
    bio: "",
    website: "",
    facebook: ""
  })

  useEffect(() => {

    axiosInstance.get("accounts/profile/")
      .then(res => {

        setProfile(res.data)

        setForm(res.data)

      })

  }, [])

  const handleChange = (e) => {

    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  const handleSubmit = async (e) => {

    e.preventDefault()

    const res = await axiosInstance.put("accounts/profile/", form)

    setProfile(res.data)

    setEditMode(false)
  }

  if (!profile) return <p className="text-center mt-20">Loading...</p>

  return (

    <div className="max-w-xl mx-auto mt-10 bg-white p-6 shadow">

      <h2 className="text-xl mb-6">Profile</h2>

      {!editMode ? (

        <div className="space-y-3">

          <p><b>Email:</b> {profile.user}</p>
          <p><b>Phone:</b> {profile.phone}</p>
          <p><b>Address:</b> {profile.address}</p>
          <p><b>Bio:</b> {profile.bio}</p>
          <p><b>Website:</b> {profile.website}</p>
          <p><b>Facebook:</b> {profile.facebook}</p>

          <button
            onClick={() => setEditMode(true)}
            className="bg-blue-500 text-white px-4 py-2 mt-4"
          >
            Edit Profile
          </button>

        </div>

      ) : (

        <form onSubmit={handleSubmit} className="space-y-4">

          <input
            name="phone"
            value={form.phone || ""}
            onChange={handleChange}
            placeholder="Phone"
            className="w-full border p-2"
          />

          <input
            name="address"
            value={form.address || ""}
            onChange={handleChange}
            placeholder="Address"
            className="w-full border p-2"
          />

          <textarea
            name="bio"
            value={form.bio || ""}
            onChange={handleChange}
            placeholder="Bio"
            className="w-full border p-2"
          />

          <input
            name="website"
            value={form.website || ""}
            onChange={handleChange}
            placeholder="Website"
            className="w-full border p-2"
          />

          <input
            name="facebook"
            value={form.facebook || ""}
            onChange={handleChange}
            placeholder="Facebook"
            className="w-full border p-2"
          />

          <div className="flex gap-3">

            <button className="bg-green-500 text-white px-4 py-2">
              Save
            </button>

            <button
              type="button"
              onClick={() => setEditMode(false)}
              className="bg-gray-400 text-white px-4 py-2"
            >
              Cancel
            </button>

          </div>

        </form>

      )}

    </div>
  )
}
