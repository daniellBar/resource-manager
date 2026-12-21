import { Badge } from "@/shared/ui/Badge/Badge";
import { Tooltip } from "@/shared/ui/Tooltip/Tooltip";

const VISIBLE_TAG_COUNT = 2;

interface ResourceTagsProps {
  tags: string[];
}

export const ResourceTags = ({ tags }: ResourceTagsProps) => {
  if (tags.length === 0) {
    return <span className="text-ui-muted">—</span>;
  }

  const visibleTags = tags.slice(0, VISIBLE_TAG_COUNT);
  const hiddenTags = tags.slice(VISIBLE_TAG_COUNT);

  return (
    <span className="flex flex-wrap items-center gap-1">
      {visibleTags.map((tag) => (
        <Badge key={tag}>{tag}</Badge>
      ))}
      {hiddenTags.length > 0 ? (
        <Tooltip
          content={
            <span className="flex flex-col gap-0.5">
              {hiddenTags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </span>
          }
        >
          <button
            type="button"
            className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-accent/50"
            aria-label={`More tags: ${hiddenTags.join(", ")}`}
          >
            <Badge>+{hiddenTags.length}</Badge>
          </button>
        </Tooltip>
      ) : null}
    </span>
  );
};
