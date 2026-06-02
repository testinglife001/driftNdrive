import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import socialApi from "../../api/socialApi";
import Button from "../../components/ui/Button";

export default function SocialPostPreview() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await socialApi.getPost(id);
        setPost(res.data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <div className="p-6 text-sm text-gray-500">Loading...</div>;
  if (!post) return <div className="p-6 text-sm text-gray-500">Post not found.</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900 uppercase tracking-tighter">Post Preview</h1>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.15em] mt-1">
            Final review before publishing
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/dashboard/social/posts/${post.id}`}>
            <Button variant="secondary">Back to Editor</Button>
          </Link>
          <Button onClick={() => socialApi.publishNow(post.id)}>Publish Now</Button>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-6 space-y-4">
        <div className="text-xl font-black text-gray-900">{post.title}</div>
        <div className="text-sm text-gray-600 whitespace-pre-line">{post.caption}</div>

        {Array.isArray(post.media) && post.media.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {post.media.map((m) => (
              <div key={m.id} className="rounded-xl border border-gray-100 overflow-hidden">
                {m.media_type === "video" ? (
                  <div className="p-6 text-center text-gray-500">Video</div>
                ) : (
                  <img src={m.file || m.media_url} alt="" className="w-full h-40 object-cover" />
                )}
              </div>
            ))}
          </div>
        )}

        {post.platform_variants && (
          <div className="space-y-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Platform Variants</div>
            {Object.entries(post.platform_variants).map(([key, value]) => (
              <div key={key} className="rounded-xl border border-gray-100 p-3">
                <div className="text-[10px] font-black uppercase text-gray-500">{key}</div>
                <div className="text-sm text-gray-700">{value.caption}</div>
              </div>
            ))}
          </div>
        )}

        {post.publish_logs?.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-black uppercase tracking-widest text-gray-400">Publish Logs</div>
            {post.publish_logs.map((l, idx) => (
              <div key={idx} className="rounded-lg border border-gray-100 p-3 text-[11px] text-gray-600">
                {l.timestamp} · {l.event} · {l.status} · {l.message}
              </div>
            ))}
          </div>
        )}

        {post.last_error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-[11px] text-red-700">
            Error: {post.last_error}
          </div>
        )}

        {post.status === "failed" && (
          <Button variant="secondary" onClick={() => socialApi.retryPublish(post.id)}>
            Retry Publish
          </Button>
        )}
      </div>
    </div>
  );
}
