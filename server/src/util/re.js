/* В JS \b и \w знают только латиницу: «\bстаж» не сработает. ure() делает их юникодными. */
const B = '(?:(?<![\\p{L}\\p{N}_])(?=[\\p{L}\\p{N}_])|(?<=[\\p{L}\\p{N}_])(?![\\p{L}\\p{N}_]))';
export const ure = (re, flags) => {
  const src = (re instanceof RegExp ? re.source : re).replace(/\\b/g, B).replace(/\\w/g, '[\\p{L}\\p{N}_]');
  const f = new Set(((flags ?? (re instanceof RegExp ? re.flags : '')) + 'u').split(''));
  return new RegExp(src, [...f].join(''));
};
