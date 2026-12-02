import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { trustedHtml } from '@/frontend/shared/foundation/html.js';

function tableRow(match: string, content: string): string {
  const cells = content.split('|').map((cell) => cell.trim());
  if (cells.every((cell) => /^-+$/.test(cell))) return '';
  const cellTag = match.includes('---') ? 'th' : 'td';
  return `<tr>${cells.map((cell) => `<${cellTag}>${cell}</${cellTag}>`).join('')}</tr>`;
}

/** Legacy `markdownToHtml` of the review reports: the text is escaped before any markup is added. */
export function markdownToHtml(markdown: string): SafeHtml {
  const markup = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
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
