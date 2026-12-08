export const $ = (selector) => document.querySelector(selector);

export const SVG_NS = 'http://www.w3.org/2000/svg';
export const XLINK_NS = 'http://www.w3.org/1999/xlink';

/** Creates an SVG element with the given attributes. */
export function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
  return el;
}

/** Sets an href on an SVG <image> or <use>, plus xlink:href for older Safari. */
export function setHref(el, href) {
  el.setAttribute('href', href);
  el.setAttributeNS(XLINK_NS, 'href', href);
}
