export function fitCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const width = window.innerWidth, height = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  return {width,height};
}
export const canvasStyle = {position:'fixed',inset:0,width:'100vw',height:'100dvh',pointerEvents:'none'} as const;
