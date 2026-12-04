import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { escapeHtml, sanitizeHttpUrl, trustedHtml } from '@/frontend/shared/foundation/html.js';

function tableRow(match: string, content: string): string {
  const cells = content.split('|').map((cell) => cell.trim());
  if (cells.every((cell) => /^-+$/.test(cell))) return '';
  const cellTag = match.includes('---') ? 'th' : 'td';
  return `<tr>${cells.map((cell) => `<${cellTag}>${cell}</${cellTag}>`).join('')}</tr>`;
}

function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Only http(s) targets survive; anything else (`javascript:`, `data:`, malformed) becomes `#`. */
function link(_match: string, text: string, escapedTarget: string): string {
  const href = escapeHtml(sanitizeHttpUrl(unescapeHtml(escapedTarget)));
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`;
}

/**
 * Legacy `markdownToHtml` of the review reports and Ember answers. The whole text (quotes included)
 * is escaped before any markup is added, and link targets go through `sanitizeHttpUrl`.
 */
export function markdownToHtml(markdown: string): SafeHtml {
  const markup = escapeHtml(markdown)
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, link)
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    .replace(/^---$/gm, '<hr>')
    .replace(/^\|(.+)\|$/gm, tableRow)
    .replace(/(<tr>[\s\S]*?<\/tr>)+/g, '<table>$&</table>')
    .replace(/(<li>[\s\S]*?<\/li>)+/g, '<ul>$&</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');
  return trustedHtml(`<p>${markup}</p>`);
}
