// Ported from the uploaded A4 Baskı Hazırlayıcı v5; pure millimetre geometry.
export interface PlacementSettings {
  cols: number; rows: number; landscape: boolean; margin: number; gap: number;
  autoRotate: boolean; frame: boolean; marks: boolean; cut: boolean; darkness: number;
  sourceCols: number; sourceRows: number; sourceMargin: number; rotation: number;
}
export const defaultPlacement: PlacementSettings = {
  cols: 2, rows: 2, landscape: false, margin: 8, gap: 6,
  autoRotate: true, frame: false, marks: false, cut: false, darkness: 25,
  sourceCols: 1, sourceRows: 1, sourceMargin: 0, rotation: 0,
};
export function placementCells(c: PlacementSettings) {
  const width = c.landscape ? 297 : 210, height = c.landscape ? 210 : 297;
  const w = (width - 2 * c.margin - c.gap * (c.cols - 1)) / c.cols;
  const h = (height - 2 * c.margin - c.gap * (c.rows - 1)) / c.rows;
  if (![w,h].every(Number.isFinite) || w <= 0 || h <= 0) throw new Error("Bu boşluklarla A4’e içerik sığmıyor.");
  const cells = Array.from({length:c.cols*c.rows},(_,i)=>({x:c.margin+(i%c.cols)*(w+c.gap),y:c.margin+Math.floor(i/c.cols)*(h+c.gap),w,h}));
  return {width,height,cells};
}
export function fitPage(pw:number,ph:number,cw:number,ch:number,autoRotate:boolean) {
  const normal=Math.min(cw/pw,ch/ph), sideways=Math.min(cw/ph,ch/pw);
  const rotated=autoRotate && sideways>normal*1.001;
  const scale=rotated?sideways:normal;
  return {rotated,scale,w:(rotated?ph:pw)*scale,h:(rotated?pw:ph)*scale};
}