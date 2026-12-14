import { Badge } from '@/components/ui/badge';

export function SakPublishedTags({ tags }: { tags: readonly string[] }) {
  if (tags.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2" aria-label="Emneknagger">
      {tags.map((tag) => (
        <Badge key={tag} variant="secondary" className="bg-muted text-foreground">
          {tag}
        </Badge>
      ))}
    </div>
  );
}