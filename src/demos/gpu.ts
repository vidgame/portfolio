/** The 3D context of a canvas, or nothing if the machine would have to compute the pictures itself: the page would freeze. */
export function gpu(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  if (!context) return null;
  const engine = String(context.getParameter(context.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(engine) ? null : context;
}
