import { useState, useEffect } from 'react';
import socialApi from '../api/socialApi';
import { toast } from 'react-hot-toast';

export const usePosts = (params = {}) => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchPosts = async (extraParams = {}) => {
    try {
      setLoading(true);
      const res = await socialApi.getPosts({ ...params, ...extraParams });
      setPosts(res.data.results || res.data);
    } catch (err) {
      setError(err);
      toast.error("Failed to load posts");
    } finally {
      setLoading(false);
    }
  };

  const createPost = async (data) => {
    try {
      const res = await socialApi.createPost(data);
      toast.success("Post created successfully");
      return res.data;
    } catch (err) {
      toast.error("Failed to create post");
      throw err;
    }
  };

  const updatePost = async (id, data) => {
    try {
      const res = await socialApi.updatePost(id, data);
      toast.success("Post updated successfully");
      return res.data;
    } catch (err) {
      toast.error("Failed to update post");
      throw err;
    }
  };

  const deletePost = async (id) => {
    try {
      await socialApi.deletePost(id);
      setPosts(posts.filter(p => p.id !== id));
      toast.success("Post deleted successfully");
    } catch (err) {
      toast.error("Failed to delete post");
      throw err;
    }
  };

  useEffect(() => {
    fetchPosts();
  }, [JSON.stringify(params)]);

  return {
    posts,
    loading,
    error,
    fetchPosts,
    createPost,
    updatePost,
    deletePost
  };
};
