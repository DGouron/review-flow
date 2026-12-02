import type {
  PortraitBody,
  TribunalPortraitViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function portraitBodyView(body: PortraitBody, color: string): SafeHtml {
  switch (body) {
    case 'greffe':
      return html`<path d="M18 74c2-13 11-19 22-19s20 6 22 19" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="2.1"/>
      <path d="M35 55l5 9 5-9" fill="none" stroke="${color}" stroke-width="1.8"/>
      <path d="M40 64v9" stroke="${color}" stroke-width="2"/>
      <circle cx="53" cy="66" r="3.6" fill="none" stroke="${color}" stroke-width="1.6"/>
      <path d="M53 64v2l1.6 1" stroke="${color}" stroke-width="1.3"/>
      <ellipse cx="40" cy="36" rx="13" ry="15" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M27 33c1-11 7-16 14-16 8 0 13 5 12 15-4-4-11-5-17-3-3 1-6 2-9 4Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.9"/>
      <rect x="29.5" y="33" width="9" height="6" rx="2" fill="none" stroke="${color}" stroke-width="1.8"/>
      <rect x="41.5" y="33" width="9" height="6" rx="2" fill="none" stroke="${color}" stroke-width="1.8"/>
      <path d="M38.5 36h3" stroke="${color}" stroke-width="1.8"/>
      <circle cx="34" cy="36" r="1.1" fill="${color}"/><circle cx="46" cy="36" r="1.1" fill="${color}"/>
      <path d="M36 44.5c2.5 1.6 5.5 1.6 8 0" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    case 'contradiction':
      return html`<path d="M17 74c3-13 11-19 23-19s20 6 23 19" fill="${color}" fill-opacity="0.13" stroke="${color}" stroke-width="2.1"/>
      <path d="M28 57l12 14 10-13" fill="none" stroke="${color}" stroke-width="2"/>
      <path d="M22 46c-2-15 4-29 19-29 12 0 18 8 17 21l3 8-7-2" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="2"/>
      <ellipse cx="40" cy="37" rx="12.5" ry="14.5" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M27 33c4-9 14-12 25-6" fill="none" stroke="${color}" stroke-width="2"/>
      <path d="M31 33l6-1.5M43 30.5l6.5 2" stroke="${color}" stroke-width="1.9"/>
      <circle cx="34.5" cy="36.5" r="1.4" fill="${color}"/><circle cx="46" cy="36.5" r="1.4" fill="${color}"/>
      <path d="M36 44.5c3.5 1.8 6.5 0.4 8.5-1.5" fill="none" stroke="${color}" stroke-width="1.9"/>
      <path d="M55 40l3 3-2 4" fill="none" stroke="${color}" stroke-width="1.7"/>`;
    case 'lot:bugs':
      return html`<path d="M16 74c3-14 11-20 24-20s21 6 24 20" fill="${color}" fill-opacity="0.13" stroke="${color}" stroke-width="2.1"/>
      <path d="M26 57l5 10h18l5-10" fill="none" stroke="${color}" stroke-width="1.9"/>
      <path d="M27 33c0-10 6-16 13-16s13 6 13 16v6c0 8-6 13-13 13s-13-5-13-13v-6Z" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M25 32h30l-2 9H27l-2-9Z" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="2"/>
      <circle cx="46" cy="36.5" r="2.6" fill="none" stroke="${color}" stroke-width="1.4"/>
      <path d="M46 32.5v1.6M46 39v1.5M30 36.5h9" stroke="${color}" stroke-width="1.4"/>
      <path d="M36 46h8" stroke="${color}" stroke-width="1.9"/>`;
    case 'lot:architecture':
      return html`<circle cx="40" cy="17" r="6.5" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="2"/>
      <path d="M17 74c3-13 11-19 23-19s20 6 23 19" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="2.1"/>
      <path d="M31 56l9 14 9-14" fill="none" stroke="${color}" stroke-width="1.9"/>
      <polygon points="40,61 44,68 36,68" fill="none" stroke="${color}" stroke-width="1.5"/>
      <ellipse cx="40" cy="37" rx="12.5" ry="14.5" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M27.5 34c2-8 7-12 12.5-12s10.5 4 12.5 12" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="1.9"/>
      <circle cx="34.5" cy="37" r="1.4" fill="${color}"/><circle cx="45.5" cy="37" r="1.4" fill="${color}"/>
      <path d="M36.5 44.5c2 1.2 5 1.2 7 0" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    case 'lot:lisibilite':
      return html`<path d="M17 74c3-13 11-19 23-19s20 6 23 19" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="2.1"/>
      <path d="M27 56c5 6 21 6 26 0" fill="none" stroke="${color}" stroke-width="2"/>
      <path d="M48 61l4 8-5 1-3-8Z" fill="none" stroke="${color}" stroke-width="1.5"/>
      <ellipse cx="40" cy="37" rx="12.5" ry="14.5" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M26 35c1-12 8-18 16-17 7 1 12 6 12 15-4-4-10-6-17-4-4 1-7 3-11 6Z" fill="${color}" fill-opacity="0.2" stroke="${color}" stroke-width="1.9"/>
      <circle cx="34" cy="37" r="4.3" fill="none" stroke="${color}" stroke-width="1.8"/>
      <circle cx="46" cy="37" r="4.3" fill="none" stroke="${color}" stroke-width="1.8"/>
      <path d="M38.3 37h3.4" stroke="${color}" stroke-width="1.7"/>
      <path d="M36.5 45c2.2 1.5 4.8 1.5 7 0" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    case 'lot:tests':
      return html`<path d="M17 74c3-13 11-19 23-19s20 6 23 19" fill="${color}" fill-opacity="0.12" stroke="${color}" stroke-width="2.1"/>
      <path d="M36 65l3 3 6-6" fill="none" stroke="${color}" stroke-width="2"/>
      <ellipse cx="40" cy="38" rx="12.5" ry="14" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <rect x="27" y="23" width="11" height="7" rx="3.5" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="1.9"/>
      <rect x="42" y="23" width="11" height="7" rx="3.5" fill="${color}" fill-opacity="0.24" stroke="${color}" stroke-width="1.9"/>
      <path d="M38 26.5h4" stroke="${color}" stroke-width="1.9"/>
      <circle cx="34.5" cy="38" r="1.5" fill="${color}"/><circle cx="45.5" cy="38" r="1.5" fill="${color}"/>
      <path d="M36 45.5c2.5 1.3 5.5 1.3 8 0" fill="none" stroke="${color}" stroke-width="1.8"/>`;
    case 'arbitre':
      return html`<path d="M15 74c3-14 12-20 25-20s22 6 25 20" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="2.1"/>
      <path d="M29 55l4 13h14l4-13" fill="none" stroke="${color}" stroke-width="1.9"/>
      <path d="M35 63h10M40 60v7" stroke="${color}" stroke-width="1.5"/>
      <ellipse cx="40" cy="35" rx="12.8" ry="14.8" fill="#0d111b" stroke="${color}" stroke-width="2.1"/>
      <path d="M27 32c1-10 6-15 13-15s12 5 13 15c-4-5-9-7-13-7s-9 2-13 7Z" fill="${color}" fill-opacity="0.22" stroke="${color}" stroke-width="1.9"/>
      <path d="M29 41c2 7 6 10 11 10s9-3 11-10" fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="1.8"/>
      <circle cx="34.5" cy="35.5" r="1.4" fill="${color}"/><circle cx="45.5" cy="35.5" r="1.4" fill="${color}"/>
      <path d="M36.5 42.5h7" stroke="${color}" stroke-width="1.8"/>`;
  }
}

/** Legacy `buildTribunalPortraitSvg`: an offline SVG medallion. */
export function tribunalPortraitView(portrait: TribunalPortraitViewModel): SafeHtml {
  return html`<svg xmlns="http://www.w3.org/2000/svg" width="${portrait.size}" height="${portrait.size}" viewBox="0 0 80 80" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><radialGradient id="${portrait.gradientId}" cx="50%" cy="42%" r="55%"><stop offset="0%" stop-color="${portrait.color}" stop-opacity="0.22"/><stop offset="100%" stop-color="#0b0e17" stop-opacity="0.96"/></radialGradient></defs><circle cx="40" cy="40" r="38" fill="url(#${portrait.gradientId})" stroke="${portrait.color}" stroke-opacity="0.45" stroke-width="1.5"/><clipPath id="${portrait.clipId}"><circle cx="40" cy="40" r="36.5"/></clipPath><g clip-path="url(#${portrait.clipId})">${portraitBodyView(portrait.body, portrait.color)}</g></svg>`;
}
