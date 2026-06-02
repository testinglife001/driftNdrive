import React, { createContext, useContext, useState, useEffect } from 'react';
import socialApi from '../api/socialApi';
import { toast } from 'react-hot-toast';

const SocialContext = createContext();

export const SocialProvider = ({ children }) => {
  const [accounts, setAccounts] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const res = await socialApi.getAccounts();
      setAccounts(res.data.results || res.data);
    } catch (error) {
      console.error("Error fetching social accounts:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPlatforms = async () => {
    try {
      const res = await socialApi.getPlatforms();
      setPlatforms(res.data.results || res.data);
    } catch (error) {
      console.error("Error fetching social platforms:", error);
    }
  };

  const disconnectAccount = async (id) => {
    try {
      await socialApi.deleteAccount(id);
      setAccounts(accounts.filter(acc => acc.id !== id));
      toast.success("Account disconnected successfully");
    } catch (error) {
      toast.error("Failed to disconnect account");
    }
  };

  useEffect(() => {
    fetchAccounts();
    fetchPlatforms();
  }, []);

  return (
    <SocialContext.Provider value={{
      accounts,
      platforms,
      loading,
      fetchAccounts,
      fetchPlatforms,
      disconnectAccount
    }}>
      {children}
    </SocialContext.Provider>
  );
};

export const useSocial = () => {
  const context = useContext(SocialContext);
  if (!context) {
    throw new Error('useSocial must be used within a SocialProvider');
  }
  return context;
};
