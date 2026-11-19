import type { PDFPageProxy } from 'pdfjs-dist';
let library: Promise<typeof import('pdfjs-dist')> | undefined;
export async function pdfLibrary() {
  return library ??= Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]).then(([pdf,worker])=>{
    pdf.GlobalWorkerOptions.workerSrc=worker.default; return pdf;
  });
}
export async function renderPage(page:PDFPageProxy,scale=3) {
  const viewport=page.getViewport({scale});
  if(viewport.width*viewport.height>30_000_000) throw new Error('PDF sayfası bu cihaz için çok büyük.');
  const canvas=document.createElement('canvas'); canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvas,viewport,intent:'print'}).promise;
  return {canvas,viewport};
}
function decodeOnce(z:typeof import('@zxing/library'),canvas:HTMLCanvasElement) {
  const reader=new z.MultiFormatReader();
  try {const hints=new Map([[z.DecodeHintType.TRY_HARDER,true]]);
    return reader.decode(new z.BinaryBitmap(new z.HybridBinarizer(new z.HTMLCanvasElementLuminanceSource(canvas))),hints).getText();
  } catch {return '';} finally {reader.reset();}
}
/** Reads the barcode; retries a quarter-turned copy because labels may be auto-rotated on A4. */
export async function decode(canvas:HTMLCanvasElement) {
  const z=await import('@zxing/library');
  const direct=decodeOnce(z,canvas); if(direct) return direct;
  const turned=document.createElement('canvas');turned.width=canvas.height;turned.height=canvas.width;
  const ctx=turned.getContext('2d'); if(!ctx) return '';
  ctx.translate(turned.width,0);ctx.rotate(Math.PI/2);ctx.drawImage(canvas,0,0);
  const result=decodeOnce(z,turned);turned.width=turned.height=0;return result;
}
export function saveFile(bytes:Uint8Array|string,name:string,type:string) {
  const blob=new Blob([typeof bytes==='string'?bytes:new Uint8Array(bytes)],{type});
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
