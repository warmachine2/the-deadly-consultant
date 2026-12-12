import { useState } from "react";
import { Clock, ArrowRight } from "lucide-react";

export interface BlogPost {
  id: string;
  title: string;
  excerpt: string;
  feature_image?: string;
  reading_time?: number;
  published_at: string;
  tags?: Array<{ name: string }>;
  slug: string;
}

interface BlogCardProps {
  post: BlogPost;
  onClick: () => void;
  className?: string;
}

const BlogCard = ({ post, onClick, className }: BlogCardProps) => {
  const [imageError, setImageError] = useState(false);

  return (
    <article
      onClick={onClick}
      className={`volumetric-glass rounded-2xl overflow-hidden hover-lift cursor-pointer group w-full ${className || ""}`}
    >
      {/* Image */}
      {post.feature_image && !imageError ? (
        <div className="relative h-48 overflow-hidden">
          <img
            src={post.feature_image}
            alt={post.title}
            className="w-full h-full object-cover transition-transform duration-300"
            onError={() => setImageError(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f34]/45 to-transparent" />
        </div>
      ) : (
        <div className="h-48 bg-gradient-to-br from-[#183b5c]/60 to-[#0e263e]/80 flex items-center justify-center">
          <span className="text-4xl">📄</span>
        </div>
      )}

      {/* Content */}
      <div className="p-5">
        <h3 className="text-xl font-bold text-white mb-2 line-clamp-2 group-hover:text-sky-100 transition-colors">
          {post.title}
        </h3>

        <p className="text-sm mb-4 line-clamp-2 text-slate-100/90">{post.excerpt}</p>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-4">
            {post.tags.slice(0, 3).map((tag) => (
              <span
                key={tag.name}
                className="rounded-md border border-white/25 bg-white/[0.08] backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] px-2.5 py-1 text-xs font-medium text-sky-100/95"
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between text-sm text-slate-300/75">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-sky-300/80" />
            <span>{post.reading_time || 5} min</span>
          </div>
          <ArrowRight className="w-5 h-5 text-sky-300 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </article>
  );
};

export default BlogCard;
