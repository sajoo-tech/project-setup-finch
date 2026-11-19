import { PDFDocument, degrees, rgb } from 'pdf-lib';
import { fitPage, placementCells, type PlacementSettings } from './placement';
import { decode, pdfLibrary, renderPage } from './pdf';
export interface PrintFile {id:string;name:string;bytes:Uint8Array;pages:number;copies:number;printed:string}
export interface Check {name:string;page:number;piece:number;source:string;printed:string;output:string;valid:boolean}
const MM=72/25.4;
export async function readPrintFile(file:File):Promise<PrintFile> {
  const bytes=new Uint8Array(await file.arrayBuffer());
  const doc=await PDFDocument.load(bytes);
  if(!doc.getPageCount()) throw new Error('PDF boş.');
  return {id:crypto.randomUUID(),name:file.name,bytes,pages:doc.getPageCount(),copies:1,printed:''};
}
function crop(canvas:HTMLCanvasElement,x:number,y:number,w:number,h:number) {
  const out=document.createElement('canvas');out.width=Math.max(1,Math.round(w));out.height=Math.max(1,Math.round(h));
  out.getContext('2d')?.drawImage(canvas,x,y,w,h,0,0,out.width,out.height);return out;
}
export async function buildPrintPdf(files:PrintFile[],c:PlacementSettings,progress:(s:string)=>void) {
  const grid=placementCells(c),out=await PDFDocument.create(),pdfjs=await pdfLibrary();
  const items:{embedded:Awaited<ReturnType<typeof out.embedPage>>;check:Omit<Check,'output'|'valid'>}[]=[];
  for(const file of files) {
    progress(`${file.name} açılıyor…`);
    const src=await PDFDocument.load(file.bytes),tmp=await PDFDocument.create();
    const sourcePages=src.getPages(),eps=await tmp.embedPages(sourcePages);
    const pgs:ReturnType<typeof tmp.getPages>=[],boxes:{left:number;bottom:number;right:number;top:number}[]=[];
    for(const [i,ep] of eps.entries()) {
      const original=sourcePages[i];if(!original)throw new Error('Kaynak sayfa bulunamadı.');
      const angle=((original.getRotation().angle+c.rotation)%360+360)%360;
      const sideways=angle===90||angle===270;
      const pg=tmp.addPage(sideways?[ep.height,ep.width]:[ep.width,ep.height]);
      pg.drawPage(ep,{x:angle===180?ep.width:angle===270?ep.height:0,y:angle===90?ep.width:angle===180?ep.height:0,rotate:degrees(-angle)});
      const pw=pg.getWidth(),ph=pg.getHeight(),sm=c.sourceMargin*MM;
      const w=(pw-2*sm)/c.sourceCols,h=(ph-2*sm)/c.sourceRows;
      if(w<=0||h<=0)throw new Error('Kaynak kenar boşluğu sayfadan büyük.');
      for(let r=0;r<c.sourceRows;r++)for(let col=0;col<c.sourceCols;col++){
        const left=sm+col*w,top=ph-sm-r*h;pgs.push(pg);boxes.push({left,bottom:top-h,right:left+w,top});
      }
    }
    await tmp.flush();
    const normalizedBytes=await tmp.save(),view=await pdfjs.getDocument({data:normalizedBytes.slice()}).promise;
    const checks:Omit<Check,'output'|'valid'>[]=[];
    try {
      for(let p=1;p<=view.numPages;p++) {
        const page=await view.getPage(p),{canvas}=await renderPage(page,300/72);
        const text=await page.getTextContent();
        const viewport=page.getViewport({scale:1});
        for(let r=0;r<c.sourceRows;r++)for(let col=0;col<c.sourceCols;col++) {
          const box=boxes[(p-1)*c.sourceCols*c.sourceRows+r*c.sourceCols+col];if(!box)throw new Error('Kaynak alanı eksik.');
          const ratio=canvas.width/page.getViewport({scale:1}).width;
          const clipped=crop(canvas,box.left*ratio,(page.getViewport({scale:1}).height-box.top)*ratio,(box.right-box.left)*ratio,(box.top-box.bottom)*ratio);
          const source=await decode(clipped);clipped.width=clipped.height=0;
          const lines=text.items.flatMap(item=>{
            if(!('str' in item))return [];
            const [x,y]=viewport.convertToViewportPoint(item.transform[4]??0,item.transform[5]??0);
            if(x===undefined||y===undefined||x<box.left||x>box.right||y<viewport.height-box.top||y>viewport.height-box.bottom)return [];
            return [item.str];
          });
          const printed=source&&(lines.some(t=>t.replace(/[\s-]/g,'')===source)||lines.join(' ').split(/[^\d\s-]+/).some(t=>t.replace(/[\s-]/g,'')===source))?source:file.printed.trim();
          checks.push({name:file.name,page:p,piece:r*c.sourceCols+col+1,source,printed});
        }
        canvas.width=canvas.height=0;
      }
    } finally {await (view as unknown as {destroy?:()=>Promise<void>;cleanup?:()=>Promise<void>}).destroy?.() ?? await view.cleanup?.();}
    const embedded=await out.embedPages(pgs,boxes);
    for(let copy=0;copy<file.copies;copy++)embedded.forEach((ep,i)=>{const check=checks[i];if(check)items.push({embedded:ep,check});});
  }
  if(!items.length)throw new Error('Önce PDF yükleyin.');
  const destinations:{page:number;x:number;y:number;w:number;h:number;check:Omit<Check,'output'|'valid'>}[]=[];
  const color=rgb(1-.55*c.darkness/100,1-.55*c.darkness/100,1-.55*c.darkness/100);
  for(const [n,item] of items.entries()) {
    const slot=n%grid.cells.length,q=grid.cells[slot];if(!q)throw new Error('A4 alanı bulunamadı.');
    const page=slot===0?out.addPage([grid.width*MM,grid.height*MM]):out.getPage(out.getPageCount()-1);
    const e=item.embedded,f=fitPage(e.width,e.height,q.w*MM,q.h*MM,c.autoRotate);
    const x=q.x*MM+(q.w*MM-f.w)/2,y=(grid.height-q.y-q.h)*MM+(q.h*MM-f.h)/2;
    page.drawPage(e,{x:f.rotated?x+f.w:x,y,width:e.width*f.scale,height:e.height*f.scale,rotate:degrees(f.rotated?90:0)});
    destinations.push({page:out.getPageCount(),x,y,w:f.w,h:f.h,check:item.check});
    if(c.frame)page.drawRectangle({x,y,width:f.w,height:f.h,borderColor:color,borderWidth:.3});
    if(c.marks) for(const [px,py,sx,sy] of [[x,y,-1,-1],[x+f.w,y,1,-1],[x,y+f.h,-1,1],[x+f.w,y+f.h,1,1]] as [number,number,number,number][]) {
      const line=(a:number,b:number,d:number,e:number)=>{if([a,d].every(v=>v>=0&&v<=grid.width*MM)&&[b,e].every(v=>v>=0&&v<=grid.height*MM))page.drawLine({start:{x:a,y:b},end:{x:d,y:e},thickness:.25,color});};
      line(px+sx*.5*MM,py,px+sx*2.5*MM,py);line(px,py+sy*.5*MM,px,py+sy*2.5*MM);
    }
    if(c.cut&&(slot===grid.cells.length-1||n===items.length-1)) {
      for(let col=1;col<c.cols;col++){const x=(c.margin+col*(q.w+c.gap)-c.gap/2)*MM;page.drawLine({start:{x,y:0},end:{x,y:grid.height*MM},thickness:.3,color,dashArray:[4,3]});}
      for(let row=1;row<c.rows;row++){const y=(grid.height-c.margin-row*(q.h+c.gap)+c.gap/2)*MM;page.drawLine({start:{x:0,y},end:{x:grid.width*MM,y},thickness:.3,color,dashArray:[4,3]});}
    }
  }
  const bytes=await out.save(),view=await pdfjs.getDocument({data:bytes.slice()}).promise,report:Check[]=[],images:string[]=[];
  try {
    for(let p=1;p<=view.numPages;p++) {
      progress(`Barkod kontrolü · ${p}/${view.numPages}`);
      const page=await view.getPage(p),{canvas}=await renderPage(page,300/72),ratio=canvas.width/(grid.width*MM);
      for(const d of destinations.filter(d=>d.page===p)) {
        const clipped=crop(canvas,d.x*ratio,(grid.height*MM-d.y-d.h)*ratio,d.w*ratio,d.h*ratio),output=await decode(clipped);clipped.width=clipped.height=0;
        report.push({...d.check,output,valid:Boolean(output&&output===d.check.source&&output===d.check.printed)});
      }
      canvas.width=canvas.height=0;
      const small=await renderPage(page,1.3);images.push(small.canvas.toDataURL());small.canvas.width=small.canvas.height=0;
    }
  } finally {await (view as unknown as {destroy?:()=>Promise<void>;cleanup?:()=>Promise<void>}).destroy?.() ?? await view.cleanup?.();}
  return {bytes,report,images};
}
