const paths = {
  play:'M3 3l5 1 12 13-3 3L4 8zM14 20l6-6m-2 4 3 3M14 8l4-4 3-1-1 4-4 4M9 14l-5 5m-1 2 3-3M4 14l6 6',
  image:'M3 4h18v16H3zM3 17l6-5 4 3 3-5 5 6M8 8h1v1H8z',
  online:'M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM2 19v-2q0-4 5-4t5 4v2m7-11a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm-5 5q8-1 8 5v1',
  tracker:'M4 5h16v15H4zM8 3v4m8-4v4M4 10h16M9 13v4m5-4h2l-2 4h2',
  library:'M10 4h10a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H10a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM6 6 2 8l4 13m9-13 3 4-3 4-3-4z',
  stats:'M3 20h18M5 16v-5h3v5zm6 0V4h3v12zm6 0V8h3v8z',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0Zm-13-3a3 3 0 1 1 4 2.8Q12 12.3 12 14m0 3v.25',
  undo:'M3 5v6h6M3 11l5-5c6-5 13 1 13 7s-6 10-12 7',
  reset:'M20 4v6h-6m6 0a8.5 8.5 0 1 0 0 5',
  chevron:'m6 9 6 6 6-6',
  melee:'M4 2l4 1 12 13-4 4L3 7zM21 14l-7 7m4-3 4 4M13.5 8 18 3l3-1-1 5-4 4M9 14l-5 5m2 3-4-4m2-4 6 6',
  range:'M3 4q12-1 17 17L3 4Zm0 17L21 3m-6 0h6v6M2 18l4-4m0 8 4-4',
  siege:'M4 20a3 3 0 1 0 4-4 3 3 0 0 0-4 4Zm12-1a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm-6 0h6M2 15h18M8 14l5-10 4 10M5 4l16 6M3 2q0 5 4 4l2-3zm18 8v4',
  horn:'M4 17q10 0 11-12l5-1q-1 15-15 16zm8-11 8-3 2 3-9 3zM6 17l1 3m3-5 2 3M2 16l2 5',
  add:'M5 3h10a2 2 0 0 1 2 2v4M5 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6m6-9v10m-5-5h10M7 7h1',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  frost:'M12 2v20M3 7l18 10m0-10L3 17m6-13 3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4m12 0-1 4 4 1M3 13l4 1-1 4m12 0-1-4 4-1',
  fog:'M2 7h12a2 2 0 1 0-2-2M5 11h15M2 15h13q4 0 4 3t-4 2M6 19h5',
  rain:'M5 14a4 4 0 1 1 1-8 6 6 0 0 1 11 1 4 4 0 1 1 2 7M9 13l-2 5m7-5-3 8m7-5-2 5',
  storm:'M6 14a4 4 0 1 1 0-8 6 6 0 0 1 11 1 4 4 0 1 1 2 7M13 10l-5 7h4l-1 5 6-8h-5z',
  clear:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1m0-14-1 1M6 18l-1 1',
  flag:'M5 22V3c6-4 9 4 16 0v11c-7 4-10-4-16 0',
  close:'M5 5l14 14M5 19 19 5',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
  down:'M12 3v14m-6-6 6 6 6-6M3 17v4h18v-4',
  begin:'M6 3v18l15-9z',
  trophy:'M7 3h10v6q0 7-5 7T7 9zM7 6H3q-1 7 5 7m9-7h4q1 7-5 7m-4 3v5m-5 0h10',
  time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2',
  tick:'m3 12 6 6L21 5',
  right:'m9 6 6 6-6 6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6m0-10v.2',
  fire:'M10 2q10 5 5 11 4-1 4-4 6 12-7 13Q0 20 6 9q1 4 3 4 5-4 1-11Z'
}
export const rowIcons=['melee','range','siege']
export function icon(name,size=20) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}
const arms = {
  NOR:'M9 9l4 4 3-6 3 6 4-4-2 9H11zm2 11h10v2H11z',
  MON:'M6 9l6 5-1-7 5 5 5-5-1 7 6-5-6 10-1 5-2-4h-2l-2 4-1-5zm5 5 2 4 2-1zm10 0-2 4-2-1z',
  NIL:'M16 5l2 6 5-3-2 5 6 2-6 2 2 5-5-2-2 6-2-6-5 2 2-5-6-2 6-2-2-5 5 3z',
  SKE:'M8 10l7 6V7l8 6-6 2v1h8l-4 5H11zm6 12h4v2h-4z',
  SCO:'M23 7Q6 8 10 20l8-7-6 8Q23 24 23 7ZM9 24l4-5 1 1-4 5z'
}
export function crest(f) {
  return `<svg class="crest" aria-hidden="true" viewBox="0 0 32 34"><path d="M16 1 30 5 28 21Q26 26 16 33 6 26 4 21L2 5Z" fill="var(--shade)" stroke="currentColor" stroke-width="1.6"/><path d="M16 4 27 7 25 20Q23 24 16 29 9 24 7 20L5 7Z" stroke="currentColor" opacity=".55" fill="none" stroke-width=".7"/><path d="${arms[f]}" fill="currentColor" fill-rule="evenodd"/></svg>`
}
export function gem(live) {
  return `<svg class="gem ${live?'':'lost'}" viewBox="0 0 18 22" aria-hidden="true"><path d="M9 1 17 11 9 21 1 11Z" stroke="#f1dfb7" fill="var(--jewel)"/><path d="M9 1 1 11H6L9 6 12 11H17Z" fill="white" opacity=".65"/><path d="M1 11H6L9 16 12 11H17L9 21Z" opacity=".45"/><path d="M9 6 6 11 9 16 12 11Z" fill="white" opacity=".42"/></svg>`
}
