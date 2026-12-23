import { parseMarkdown, type InlineNode, type MarkdownBlock } from '@/lib/chat/markdown';
import { escapeHtml } from '@/lib/pdf/escape';
import { safePrintHref } from '@/lib/pdf/safe-url';

function renderInline(nodes: InlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'strong':
          return `<strong>${escapeHtml(node.value)}</strong>`;
        case 'em':
          return `<em>${escapeHtml(node.value)}</em>`;
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'link': {
          const href = safePrintHref(node.href);
          if (!href) return escapeHtml(node.value);
          return `<a href="${escapeHtml(href)}">${escapeHtml(node.value)}</a>`;
        }
        case 'citation':
          return escapeHtml(`[${node.n}]`);
        default: {
          const _exhaustive: never = node;
          return _exhaustive;
        }
      }
    })
    .join('');
}

function renderBlock(block: MarkdownBlock): string {
  switch (block.type) {
    case 'paragraph':
      return `<p>${renderInline(block.nodes)}</p>`;
    case 'heading': {
      const level = Math.min(6, Math.max(1, block.level));
      return `<h${level}>${renderInline(block.nodes)}</h${level}>`;
    }
    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      const items = block.items.map((item) => `<li>${renderInline(item)}</li>`).join('');
      return `<${tag}>${items}</${tag}>`;
    }
    case 'code':
      return `<pre><code>${escapeHtml(block.value)}</code></pre>`;
    default: {
      const _exhaustive: never = block;
      return _exhaustive;
    }
  }
}

/** Markdown → HTML with strict escaping (no raw HTML passthrough). */
export function markdownToSafeHtml(markdown: string): string {
  const source = markdown.trim();
  if (!source) return '';
  const blocks = parseMarkdown(source);
  return blocks.map(renderBlock).join('\n');
}