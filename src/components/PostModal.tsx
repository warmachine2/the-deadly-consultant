import { isVerticalVideo } from "@/lib/blogOrdering";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BlogPost } from "./BlogCard";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { FocusScope } from "@radix-ui/react-focus-scope";
import { rebrandHtml } from "@/lib/rebrandHtml";

interface PostModalProps {
  post: BlogPost | null;
  isOpen: boolean;
  onClose: () => void;
  fullContent: string;
  isLoading?: boolean; // Optional loading state for spinner
}

export default function PostModal({
  post,
  isOpen,
  onClose,
  fullContent,
  isLoading = false,
}: PostModalProps) {
  // Debug: Track modal mounts and unmounts
  useEffect(() => {
    console.log('PostModal mounted/rendered', { postId: post?.id, slug: post?.slug, isOpen });
    return () => {
      console.log('PostModal unmounted', { postId: post?.id, slug: post?.slug });
    };
  }, [post?.id, post?.slug, isOpen]);

  // Only render when explicitly open
  if (!isOpen) return null;

  const isVertical = isVerticalVideo(post?.title, fullContent);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <FocusScope>
        {/* Frosted glass panel */}
        <DialogContent className="max-w-4xl mx-auto max-h-[90vh] overflow-y-auto p-0 !bg-transparent glass-effect rounded-3xl border-border/50 backdrop-blur-md bg-background/20">
          <DialogHeader className="p-4 sm:p-6 border-b">
            <DialogTitle className="text-2xl font-bold">{post?.title || "Loading Post..."}</DialogTitle>
          </DialogHeader>

          <div className={`p-4 sm:p-8 prose prose-invert max-w-none [&_iframe]:w-full [&_iframe]:h-auto [&_iframe]:max-w-full [&_iframe]:rounded-lg [&_iframe]:shadow-lg [&_figure]:glass-effect [&_figure]:rounded-3xl [&_figure]:overflow-hidden [&_div[class*='kg-embed']]:glass-effect [&_div[class*='kg-embed']]:rounded-3xl [&_div[class*='kg-embed']]:overflow-hidden ${
            isVertical
              ? "[&_iframe[src*='youtube']]:aspect-[9/16] [&_iframe[src*='youtube']]:max-w-[380px] md:[&_iframe[src*='youtube']]:max-w-[440px] [&_iframe]:mx-auto"
              : "[&_iframe[src*='youtube']]:aspect-video"
          }`}>
            {isLoading ? (
              <div className="flex justify-center items-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-accent" />
                <span className="ml-2 text-muted-foreground">Loading post content...</span>
              </div>
            ) : (
              <div className="dynamic-page-content">
              <style>{`
                                .dynamic-page-content.vertical-embed iframe[src*="youtube.com/embed"],
                                .dynamic-page-content .vertical-embed iframe[src*="youtube.com/embed"],
                                .dynamic-page-content video[data-vertical="true"] {
                  display: block !important;
                  width: 100% !important;
                  max-width: 380px !important;
                  aspect-ratio: 9 / 16 !important;
                  height: auto !important;
                  margin: 0 auto 1.5rem auto !important;
                  border-radius: 1rem !important;
                  background: #06101c;
                  object-fit: contain;
                }
                @media (min-width: 768px) {
                  .dynamic-page-content video[data-vertical="true"] {
                    max-width: 440px !important;
                  }
                }
              
                /* Per-iframe orientation from the embed's own attributes */
                .dynamic-page-content iframe[src*="youtube.com/embed"][width="200"][height="113"],
                .dynamic-page-content iframe[src*="youtube.com/embed"][width="560"][height="315"] {
                  display: block !important;
                  width: 100% !important;
                  max-width: 800px !important;
                  aspect-ratio: 16 / 9 !important;
                  height: auto !important;
                  margin: 0 auto !important;
                }
                .dynamic-page-content iframe[src*="youtube.com/embed"][width="113"][height="200"],
                .dynamic-page-content iframe[src*="youtube.com/embed/shorts"] {
                  display: block !important;
                  width: 100% !important;
                  max-width: 380px !important;
                  aspect-ratio: 9 / 16 !important;
                  height: auto !important;
                  margin: 0 auto !important;
                }
                @media (min-width: 768px) {
                  .dynamic-page-content iframe[src*="youtube.com/embed"][width="113"][height="200"],
                  .dynamic-page-content iframe[src*="youtube.com/embed/shorts"] {
                    max-width: 440px !important;
                  }
                }
                .dynamic-page-content iframe[src*="linkedin.com"] {
                  aspect-ratio: auto !important;
                  max-width: 504px !important;
                  margin: 0 auto !important;
                }
              `}</style>
              <div
                className={isVertical ? "vertical-embed" : undefined}
                dangerouslySetInnerHTML={{
                  __html: rebrandHtml(
                    fullContent ||
                      '<p>No content available. <a href="#" onClick={(e) => { e.preventDefault(); onClose(); }}>Close and try another post.</a></p>'
                  ),
                }}
              />
              </div>
            )}
          </div>

          <div className="p-4 sm:p-6 pt-0 border-t flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-accent text-accent-foreground rounded-md hover:bg-accent/90 transition-colors"
            >
              Close
            </button>
          </div>
        </DialogContent>
      </FocusScope>
    </Dialog>
  );
}
