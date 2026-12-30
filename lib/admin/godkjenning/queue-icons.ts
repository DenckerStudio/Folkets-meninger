import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  FileText,
  Languages,
  Mail,
  Megaphone,
  MessageSquare,
  Newspaper,
  Share2,
  Sparkles,
  Vote,
} from 'lucide-react';
import type { EditorialQueueContentType } from '@/lib/admin/redaksjonspult/types';

export function contentTypeIcon(contentType: EditorialQueueContentType): LucideIcon {
  switch (contentType) {
    case 'blogginnlegg':
    case 'om-folkets-meninger':
    case 'debattutkast':
      return FileText;
    case 'sak-utkast':
      return Newspaper;
    case 'avstemningsutkast':
      return Vote;
    case 'sammendrag':
      return Sparkles;
    case 'oversettelse':
      return Languages;
    case 'vekkerklokke-rapport':
      return BarChart3;
    case 'innspill-forslag':
      return MessageSquare;
    case 'some-utkast':
      return Share2;
    case 'nyhetsbrev-utkast':
      return Mail;
    default: {
      const unreachable: never = contentType;
      return unreachable;
    }
  }
}