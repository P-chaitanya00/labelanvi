"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquarePlus, Star } from "lucide-react";

interface ProductReviewItem {
  id: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

const RATING_OPTIONS = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1];

function RatingStars({ rating }: { rating: number }) {
  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((starIndex) => {
        const filled = rating >= starIndex;
        const half = !filled && rating >= starIndex - 0.5;
        return (
          <span key={starIndex} className="relative inline-block h-4 w-4">
            <Star className="h-4 w-4 text-[var(--border-strong)]" />
            {(filled || half) && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: filled ? "100%" : "50%" }}
              >
                <Star className="h-4 w-4 fill-[var(--accent-gold)] text-[var(--accent-gold)]" />
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export function ProductReviewsSection({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);

  const [reviewerName, setReviewerName] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchReviews = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/reviews?productId=${encodeURIComponent(productId)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setReviews(Array.isArray(data.reviews) ? data.reviews.slice(0, 3) : []);
      }
    } catch {
      // Keep existing reviews on transient error
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setReviews(
            Array.isArray(data.reviews) ? data.reviews.slice(0, 3) : []
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [productId]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user?.name) {
          setReviewerName((prev) => (prev.trim() ? prev : data.user.name));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const trimmedName = reviewerName.trim();
    const trimmedComment = comment.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("Please enter your name (at least 2 characters).");
      return;
    }
    if (trimmedComment.length < 5) {
      setErrorMsg("Please write a review of at least 5 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          reviewerName: trimmedName,
          rating,
          comment: trimmedComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not submit your review.");
        return;
      }

      setComment("");
      setRating(5);
      setFormOpen(false);
      setSuccessMsg(
        data.visible
          ? "Thank you! Your review has been published."
          : "Thank you for your feedback! Our team has received your review."
      );
      await fetchReviews();
    } catch {
      setErrorMsg("Network error while submitting review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="product-reviews-heading"
      className="mt-10 border-t border-[var(--border-hairline)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="product-reviews-heading"
            className="font-serif text-2xl font-semibold text-[var(--text-primary)]"
          >
            Customer Reviews
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Top-rated customer reviews (3.5 stars &amp; above)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormOpen((v) => !v);
            setErrorMsg("");
            setSuccessMsg("");
          }}
          className="anvi-interactive inline-flex items-center gap-2 rounded-full border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold tracking-wider text-[var(--accent-primary)] uppercase hover:bg-[var(--accent-primary)] hover:text-white"
        >
          <MessageSquarePlus className="h-4 w-4" />
          <span>{formOpen ? "Close Review Form" : "Write a Review"}</span>
        </button>
      </div>

      {successMsg && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-4 py-3 text-xs font-medium text-[var(--status-success)]"
        >
          {successMsg}
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-sm"
        >
          <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
            Share Your Experience
          </h3>

          <div className="mt-4">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">
              Your Rating
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {RATING_OPTIONS.map((value) => {
                const selected = rating === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRating(value)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white"
                        : "border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        selected
                          ? "fill-[var(--accent-gold)] text-[var(--accent-gold)]"
                          : "fill-[var(--accent-gold)] text-[var(--accent-gold)]"
                      }`}
                    />
                    <span>{value.toFixed(1)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="review-name"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                Your Name
              </label>
              <input
                id="review-name"
                type="text"
                required
                maxLength={80}
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Enter your name"
                className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="review-comment"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Your Review
            </label>
            <textarea
              id="review-comment"
              required
              rows={3}
              maxLength={600}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell others about the fabric, drape, color, or fit..."
              className="mt-1.5 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            />
          </div>

          {errorMsg && (
            <p className="mt-3 text-xs font-medium text-[var(--status-danger)]">
              {errorMsg}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="anvi-interactive rounded-full bg-[var(--accent-primary)] px-6 py-2 text-xs font-semibold tracking-wider text-white uppercase hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Review"}
            </button>
          </div>
        </form>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-xs text-[var(--text-secondary)]">
            Loading customer reviews...
          </p>
        ) : reviews.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-6 text-center text-xs text-[var(--text-secondary)]">
            No top-rated reviews yet for this style. Be the first to share your
            experience!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {reviews.map((rev) => (
              <article
                key={rev.id}
                className="flex flex-col justify-between rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <RatingStars rating={rev.rating} />
                    <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                      {rev.rating.toFixed(1)} / 5
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--text-primary)]">
                    &ldquo;{rev.comment}&rdquo;
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--text-secondary)]">
                  <span className="font-medium text-[var(--text-primary)]">
                    {rev.reviewerName}
                  </span>
                  <span>
                    {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
