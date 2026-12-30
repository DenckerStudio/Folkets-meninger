import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';
import {
  BarChart3,
  FileText,
  Languages,
  Mail,
  MessageSquare,
  Newspaper,
  Share2,
  Sparkles,
  Vote,
} from 'lucide-react';

const iconClass = 'h-5 w-5';

export function QueueContentTypeIcon({ type }: { type: EditorialQueueContentType }) {
  switch (type) {
    case 'blogginnlegg':
    case 'om-folkets-meninger':
    case 'debattutkast':
      return <FileText className={iconClass} aria-hidden />;
    case 'sak-utkast':
      return <Newspaper className={iconClass} aria-hidden />;
    case 'avstemningsutkast':
      return <Vote className={iconClass} aria-hidden />;
    case 'sammendrag':
      return <Sparkles className={iconClass} aria-hidden />;
    case 'oversettelse':
      return <Languages className={iconClass} aria-hidden />;
    case 'vekkerklokke-rapport':
      return <BarChart3 className={iconClass} aria-hidden />;
    case 'innspill-forslag':
      return <MessageSquare className={iconClass} aria-hidden />;
    case 'some-utkast':
      return <Share2 className={iconClass} aria-hidden />;
    case 'nyhetsbrev-utkast':
      return <Mail className={iconClass} aria-hidden />;
    default: {
      const unreachable: never = type;
      return unreachable;
    }
  }
}