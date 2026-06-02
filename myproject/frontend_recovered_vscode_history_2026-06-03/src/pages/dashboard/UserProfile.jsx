import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const UserProfile = () => {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    bio: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Sync formData with user data when it's available
  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone: user.phone || '',
        bio: user.bio || ''
      });
    }
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      await api.put(ENDPOINTS.PROFILE, formData);
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
    } catch (error) {
      console.error("Error updating profile:", error);
      setMessage({ type: 'error', text: 'Failed to update profile. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Account Settings</h1>
        <p className="text-gray-600">Update your personal information and profile details.</p>
      </header>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {message.text && (
            <div className={`p-4 rounded-xl text-sm font-medium ${message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {message.text}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">First Name</label>
              <input 
                type="text" 
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="John"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Last Name</label>
              <input 
                type="text" 
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                placeholder="Doe"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Email Address</label>
            <input 
              type="email" 
              name="email"
              value={formData.email}
              disabled
              className="w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-50 text-gray-500 cursor-not-allowed outline-none"
            />
            <p className="text-[10px] text-gray-400 mt-2 uppercase tracking-wider">Email cannot be changed</p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number</label>
            <input 
              type="tel" 
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
              placeholder="+880 1XXX XXXXXX"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">Bio / Description</label>
            <textarea 
              name="bio"
              value={formData.bio}
              onChange={handleChange}
              rows="4"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none"
              placeholder="Tell us a bit about yourself..."
            ></textarea>
          </div>

          <div className="pt-4">
            <button 
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-blue-600/20 transition-all disabled:opacity-50 flex justify-center items-center"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              ) : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Your Activity</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-gray-50">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Favorites</p>
              <p className="text-2xl font-bold text-gray-900">{user?.favorites_count ?? 0}</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Compare List</p>
              <p className="text-2xl font-bold text-gray-900">{user?.compare_count ?? 0}</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Comparison History</p>
              <p className="text-2xl font-bold text-gray-900">{user?.comparison_history_count ?? 0}</p>
            </div>
            <div className="p-4 rounded-xl bg-gray-50">
              <p className="text-xs text-gray-500 uppercase tracking-wider">Cars Added</p>
              <p className="text-2xl font-bold text-gray-900">{user?.cars_added_count ?? 0}</p>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Connected Social Accounts</h2>
          {user?.social_accounts?.length ? (
            <div className="space-y-3">
              {user.social_accounts.slice(0, 6).map((acc) => (
                <div key={acc.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{acc.platform?.name || 'Platform'}</p>
                    <p className="text-xs text-gray-500">@{acc.username}</p>
                  </div>
                  <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${acc.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                    {acc.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No connected social accounts yet.</p>
          )}
        </section>
      </div>

      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mt-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Recent Social Posts</h2>
        {user?.recent_social_posts?.length ? (
          <div className="space-y-3">
            {user.recent_social_posts.slice(0, 6).map((post) => (
              <div key={post.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50">
                <div>
                  <p className="text-sm font-semibold text-gray-900">{post.title}</p>
                  <p className="text-xs text-gray-500">
                    {post.account?.platform || 'Platform'} • {post.status}
                  </p>
                </div>
                <span className="text-[10px] uppercase text-gray-400">
                  {post.updated_at ? new Date(post.updated_at).toLocaleDateString() : ''}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No recent post history found.</p>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Cars Added</h2>
          {user?.cars_added?.length ? (
            <div className="space-y-3">
              {user.cars_added.slice(0, 4).map((car) => (
                <div key={car.id} className="p-3 rounded-xl bg-gray-50">
                  <p className="text-sm font-semibold text-gray-900">{car.brand} {car.model_name}</p>
                  <p className="text-xs text-gray-500">{car.model_year} • {Number(car.price).toLocaleString()} {car.currency}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No cars added yet.</p>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Favorites</h2>
          {user?.favorites?.length ? (
            <div className="space-y-3">
              {user.favorites.slice(0, 4).map((car) => (
                <div key={car.id} className="p-3 rounded-xl bg-gray-50">
                  <p className="text-sm font-semibold text-gray-900">{car.brand} {car.model_name}</p>
                  <p className="text-xs text-gray-500">{car.model_year} • {Number(car.price).toLocaleString()} {car.currency}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No favorites yet.</p>
          )}
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Compare History</h2>
          {user?.comparison_history?.length ? (
            <div className="space-y-3">
              {user.comparison_history.slice(0, 4).map((item, idx) => (
                <div key={`${item.car?.id || 'car'}-${idx}`} className="p-3 rounded-xl bg-gray-50">
                  <p className="text-sm font-semibold text-gray-900">{item.car?.brand} {item.car?.model_name}</p>
                  <p className="text-xs text-gray-500">
                    {item.car?.model_year} • {item.viewed_at ? new Date(item.viewed_at).toLocaleDateString() : ''}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No comparison history yet.</p>
          )}
        </section>
      </div>

      <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mt-6">
        <h2 className="text-lg font-bold text-gray-900 mb-4">Compare List</h2>
        {user?.compare_list?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {user.compare_list.slice(0, 6).map((car) => (
              <div key={car.id} className="p-3 rounded-xl bg-gray-50">
                <p className="text-sm font-semibold text-gray-900">{car.brand} {car.model_name}</p>
                <p className="text-xs text-gray-500">{car.model_year} • {Number(car.price).toLocaleString()} {car.currency}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500">No cars in your compare list.</p>
        )}
      </section>
    </div>
  );
};

export default UserProfile;
