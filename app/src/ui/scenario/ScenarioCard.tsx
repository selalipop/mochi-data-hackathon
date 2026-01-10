import { Link } from "@tanstack/react-router";
import { MessageSquare, Wand } from "lucide-react";

export interface ScenarioCardProps {
  variant: "shelf" | "standard" | "compact" | "card";
  id: string;
  title: string;
  cover_image: string;
  tagline?: string;
  category?: string;
  tags?: string[];
  word_count?: number;
  rank?: number;
}

export function ScenarioCard({
  variant,
  id: _id,
  title,
  cover_image,
  tagline,
  category,
  tags = [],
  word_count,
  rank,
}: ScenarioCardProps) {
  const formattedWordCount = word_count
    ? word_count >= 1000000
      ? `${(word_count / 1000000).toFixed(1).replace(/\.0$/, "")}M`
      : word_count >= 1000
        ? `${Math.floor(word_count / 1000).toString()}K`
        : word_count.toString()
    : null;

  // Helper function to render cover image
  const renderCoverImage = (isSmall = false) => {
    // Hide word count for ranked shelf, all compact variants, and all card variants
    const showWordCount =
      formattedWordCount &&
      !(rank && variant === "shelf") &&
      variant !== "compact" &&
      variant !== "card";

    return (
      <div className="relative">
        <div className="overflow-hidden rounded shadow-md">
          <div className="aspect-2/3 w-full">
            {cover_image ? (
              <img
                src={cover_image}
                alt={title}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gray-200 dark:bg-gray-800">
                <Wand className="h-12 w-12 text-gray-400" />
              </div>
            )}
          </div>
        </div>
        {/* Rank badge - top left, extending outside cover */}
        {rank && (
          <div
            className="absolute -bottom-2 md:-bottom-3 left-0.5 md:left-1 text-6xl md:text-7xl font-black leading-none text-white"
            style={{
              opacity: 0.85,
              textShadow:
                "-3px -3px 0 #000, 3px -3px 0 #000, -3px 3px 0 #000, 3px 3px 0 #000, -4px 0 0 #000, 4px 0 0 #000, 0 -4px 0 #000, 0 4px 0 #000",
            }}
          >
            {rank}
          </div>
        )}
        {/* Word count badge - bottom right */}
        {showWordCount && (
          <div
            className={`absolute bottom-2 md:bottom-3 flex items-center gap-1 rounded-full bg-white px-2 py-1.5 text-xs md:text-sm text-black font-semibold ${isSmall ? "right-1 md:right-2" : "right-2 md:right-3"}`}
          >
            <MessageSquare className="h-3 w-3 md:h-3.5 md:w-3.5" />
            <span>{formattedWordCount}</span>
          </div>
        )}
      </div>
    );
  };

  // Helper function to render tag badges with character limit
  const renderTagBadges = (maxCharacters: number) => {
    const displayTags: string[] = [];
    let totalChars = 0;

    for (const tag of tags) {
      const newTotal = totalChars + tag.length;
      if (newTotal > maxCharacters) break;
      displayTags.push(tag);
      totalChars = newTotal;
    }

    if (displayTags.length === 0) return null;

    return (
      <div className="flex flex-wrap gap-1 md:gap-1.5">
        {displayTags.map((tag) => (
          <span
            key={tag}
            className="rounded bg-[#f0ede5] px-2 py-1 text-xs md:text-sm text-[#4a4539] dark:bg-gray-800 dark:text-gray-300"
          >
            {tag}
          </span>
        ))}
      </div>
    );
  };

  // Helper function to render category badge
  const renderCategoryBadge = () => {
    if (!category) return null;

    return (
      <span className="inline-block text-xs md:text-sm text-gray-500 dark:bg-gray-800 dark:text-gray-300">
        {category}
      </span>
    );
  };

  // Shelf variant
  if (variant === "shelf") {
    return (
      <Link to={`/`} className="group block w-32 md:w-48 shrink-0" style={{ overflow: "visible" }}>
        {renderCoverImage(true)}
        <h3 className="mt-2 md:mt-3 truncate text-sm md:text-base font-medium text-gray-900 dark:text-white">
          {title}
        </h3>
        <div className="mt-0.5 md:mt-1.5">{renderCategoryBadge()}</div>
      </Link>
    );
  }

  // Standard variant
  if (variant === "standard") {
    return (
      <Link to={`/`} className="group block">
        {renderCoverImage()}
        <h3 className="mt-2 truncate text-sm md:text-base font-medium text-gray-900 dark:text-white">
          {title}
        </h3>
        <div className="mt-1.5 md:mt-2">{renderTagBadges(18)}</div>
      </Link>
    );
  }

  // Compact variant
  if (variant === "compact") {
    return (
      <Link to={`/`} className="group block">
        {renderCoverImage(true)}
        <div className="mt-2 flex flex-col items-start gap-1 md:gap-1.5">
          {renderCategoryBadge()}
          {formattedWordCount && (
            <div className="flex items-center gap-1 rounded-full bg-white text-xs md:text-sm text-black font-semibold">
              <MessageSquare className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span>{formattedWordCount}</span>
            </div>
          )}
        </div>
      </Link>
    );
  }

  // Card variant (horizontal layout)
  return (
    <Link to={`/`} className="group flex gap-3 md:gap-4 rounded-lg">
      <div className="w-30 md:w-36 shrink-0">{renderCoverImage(true)}</div>
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div>
          <h3 className="text-base md:text-lg font-medium text-gray-900 dark:text-white">
            {title}
          </h3>
          {tagline && (
            <p className="mt-2.5 line-clamp-3 text-sm md:text-base text-gray-600 dark:text-gray-400">
              {tagline}
            </p>
          )}
        </div>
        <div className="mt-2 md:mt-3 flex flex-col items-start gap-2">
          {formattedWordCount && (
            <div className="flex items-center gap-1 rounded-full px-2 py-1 border border-gray-200 dark:border-gray-700 text-xs md:text-sm text-black font-semibold">
              <MessageSquare className="h-3 w-3 md:h-3.5 md:w-3.5" />
              <span>{formattedWordCount}</span>
            </div>
          )}
          {renderTagBadges(20)}
        </div>
      </div>
    </Link>
  );
}
