import {describe,it,expect} from "vitest";
import {a4Cells,paginate,barcodeMatches,exportIssues,extractFields} from "../rules";
describe("Order print safety",()=>{
  it("uses eight equal 105 × 74.25 mm cells on portrait A4",()=>{
    const cells=a4Cells(8);expect(cells).toHaveLength(8);
    cells.forEach(c=>{expect(c.w).toBe(105);expect(c.h).toBe(74.25);expect(c.x+c.w).toBeLessThanOrEqual(210);expect(c.y+c.h).toBeLessThanOrEqual(297);});
    expect(cells[2]).toEqual({x:0,y:74.25,w:105,h:74.25});
  });
  it("uses four equal A4 cells",()=>{expect(a4Cells(4)).toHaveLength(4);expect(a4Cells(4)[3]).toEqual({x:105,y:148.5,w:105,h:148.5});});
  it("combines all orders in order and starts another page after eight",()=>{expect(paginate(Array.from({length:9},(_,i)=>i+1),8)).toEqual([[1,2,3,4,5,6,7,8],[9]]);});
  it("rejects mismatches and preserves leading zeros",()=>{expect(barcodeMatches({decoded:"0012345",printed:"12345",manual:true})).toBe(false);expect(barcodeMatches({decoded:"0012345",printed:"0012345",manual:false})).toBe(true);});
  it("manual approval cannot bypass an unreadable barcode",()=>{expect(barcodeMatches({decoded:"",printed:"12345",manual:true})).toBe(false);});
  it("blocks missing order numbers and duplicates",()=>{
    const fields=extractFields([]);const barcode={decoded:"00123",printed:"00123",manual:false};
    expect(exportIssues([{id:"a",fields,barcode}])[0]!.message).toBe("Sipariş numarası eksik");
    expect(exportIssues(["a","b"].map(id=>({id,fields:{...fields,orderNumber:"42"},barcode})))).toHaveLength(2);
  });
  it("does not invent missing data and retains all product lines",()=>{const fields=extractFields(["Sipariş No: 00123","Alıcı: Ayşe Yılmaz","Ürün: Kahve 250 g","Adet: 2","Varyasyon: Çekirdek"]);expect(fields.orderNumber).toBe("00123");expect(fields.recipient).toBe("Ayşe Yılmaz");expect(fields.address).toBe("");expect(fields.products).toBe("Ürün: Kahve 250 g\nAdet: 2\nVaryasyon: Çekirdek");});
});