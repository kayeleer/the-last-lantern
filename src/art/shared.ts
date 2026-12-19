import { useId, type SVGProps } from 'react';

export type SvgProps = Omit<SVGProps<SVGSVGElement>, 'id' | 'ref'> & { uid?: string };
export function useSvgId(uid = 'art') {
  const instance = useId();
  return 'll-' + uid.replace(/[^a-z0-9_-]/gi, '-') + '-' + instance.replace(/[^a-z0-9_-]/gi, '');
}
export function spokes(count: number, inner: number, outer: number, offset = 0) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i + offset) * 2 * Math.PI / count;
    const point = (r: number) => [Math.round(r*Math.cos(a)), Math.round(r*Math.sin(a))].join(' ');
    return 'M' + point(inner) + 'L' + point(outer);
  }).join('');
}
