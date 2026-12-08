async function downloadReport(rep) {
  const blob = await buildReport(rep);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "bookstore-dashboard.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// here 
async function buildReport(rep) {
  const last = k => Math.max(rep[k].length, 1) + 1;
  const sum = (k, f) => rep[k].reduce((s, x) => s + Number(x[f]), 0);
  const wb = XLSX.utils.book_new();

  const dash = XLSX.utils.aoa_to_sheet([
    ["Campus Bookstore - Management Dashboard"],
    [],
    ["Metric", "Value"],
    ["Total revenue (incl. VAT)", Number(rep.revenue)],
    ["Number of orders", Number(rep.orders)],
    ["Number of customers", Number(rep.customers)],
    ["Average order value", Number(rep.avg_order)],
  ]);
  dash.B8 = { t: "n", f: `SUM(RevenueByCategory!B2:B${last("by_category")})`, v: sum("by_category", "revenue") };
  dash.A8 = { t: "s", v: "Revenue excl. VAT (sum of categories)" };
  dash.B9 = { t: "n", f: `SUM(TopProducts!B2:B${last("top")})`, v: sum("top", "units") };
  dash.A9 = { t: "s", v: "Units sold (top 10 products)" };
  dash["!ref"] = "A1:B9";
  dash["!cols"] = [{ wch: 38 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(wb, dash, "Dashboard");

  const add = (name, rows, widths) => {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = widths.map(wch => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add("TopProducts", rep.top.map(x => ({ Product: x.name, "Units sold": Number(x.units) })), [34, 12]);
  add("RevenueByCategory", rep.by_category.map(x => ({ Category: x.name, "Revenue (AED)": Number(x.revenue) })), [26, 16]);
  add("MonthlyRevenue", rep.monthly.map(x => ({ Month: x.month, "Revenue (AED)": Number(x.revenue) })), [12, 16]);
  add("OrderStatus", rep.status.map(x => ({ Status: x.name, Orders: Number(x.total) })), [16, 10]);

  const charts = [
    { type: "bar", title: "Top 10 Products (units sold)", name: "Units sold", cat: `TopProducts!$A$2:$A$${last("top")}`, val: `TopProducts!$B$2:$B$${last("top")}` },
    { type: "line", title: "Monthly Revenue Trend (AED)", name: "Revenue (AED)", cat: `MonthlyRevenue!$A$2:$A$${last("monthly")}`, val: `MonthlyRevenue!$B$2:$B$${last("monthly")}` },
    { type: "pie", title: "Revenue by Category", name: "Revenue (AED)", cat: `RevenueByCategory!$A$2:$A$${last("by_category")}`, val: `RevenueByCategory!$B$2:$B$${last("by_category")}` },
    { type: "pie", title: "Order Status Distribution", name: "Orders", cat: `OrderStatus!$A$2:$A$${last("status")}`, val: `OrderStatus!$B$2:$B$${last("status")}` },
  ];

  const NS = 'xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const ser = c => `<c:ser><c:idx val="0"/><c:order val="0"/><c:tx><c:v>${c.name}</c:v></c:tx><c:cat><c:strRef><c:f>${c.cat}</c:f></c:strRef></c:cat><c:val><c:numRef><c:f>${c.val}</c:f></c:numRef></c:val>`;
  const axes = (catPos, valPos, rev) =>
    `<c:catAx><c:axId val="1"/><c:scaling><c:orientation val="${rev ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${catPos}"/><c:crossAx val="2"/></c:catAx>` +
    `<c:valAx><c:axId val="2"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${valPos}"/><c:majorGridlines/><c:crossAx val="1"/>${rev ? '<c:crosses val="max"/>' : ""}</c:valAx>`;
  const plot = c =>
    c.type === "bar" ? `<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser(c)}</c:ser><c:axId val="1"/><c:axId val="2"/></c:barChart>${axes("l", "b", true)}`
      : c.type === "line" ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser(c)}<c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="1"/><c:axId val="2"/></c:lineChart>${axes("b", "l", false)}`
        : `<c:pieChart><c:varyColors val="1"/>${ser(c)}</c:ser><c:firstSliceAng val="0"/></c:pieChart>`;
  const chartXml = c => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><c:chartSpace ${NS}><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>${c.title}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot(c)}</c:plotArea>${c.type === "pie" ? '<c:legend><c:legendPos val="r"/></c:legend>' : ""}<c:plotVisOnly val="1"/></c:chart></c:chartSpace>`;

  const anchor = (i, col, row) => `<xdr:twoCellAnchor><xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${col + 6}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row + 17}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Chart ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
  const spots = [[0, 11], [6, 11], [0, 29], [6, 29]];
  const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${spots.map(([c, r], i) => anchor(i, c, r)).join("")}</xdr:wsDr>`;
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const rels = (items) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items}</Relationships>`;

  const zip = await JSZip.loadAsync(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
  charts.forEach((c, i) => zip.file(`xl/charts/chart${i + 1}.xml`, chartXml(c)));
  zip.file("xl/drawings/drawing1.xml", drawing);
  zip.file("xl/drawings/_rels/drawing1.xml.rels", rels(charts.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/chart" Target="../charts/chart${i + 1}.xml"/>`).join("")));

  const relPath = "xl/worksheets/_rels/sheet1.xml.rels";
  const drawRel = `<Relationship Id="rIdDraw1" Type="${REL}/drawing" Target="../drawings/drawing1.xml"/>`;
  const oldRels = zip.file(relPath);
  zip.file(relPath, oldRels ? (await oldRels.async("string")).replace("</Relationships>", drawRel + "</Relationships>") : rels(drawRel));

  const sheet = await zip.file("xl/worksheets/sheet1.xml").async("string");
  zip.file("xl/worksheets/sheet1.xml", sheet.replace("</worksheet>", '<drawing r:id="rIdDraw1"/></worksheet>'));

  const types = await zip.file("[Content_Types].xml").async("string");
  zip.file("[Content_Types].xml", types.replace("</Types>",
    '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' +
    charts.map((_, i) => `<Override PartName="/xl/charts/chart${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`).join("") + "</Types>"));

  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
