export interface PdfImagePage {
  jpegBytes: Uint8Array;
  width: number;
  height: number;
}

/**
 * Pure client-side PDF 1.4 writer embedding JPEG frames with zero external dependencies.
 * Generates a valid multi-page PDF document downloadable completely offline.
 */
export function buildPdfFromJpegPages(pages: PdfImagePage[]): Blob {
  if (pages.length === 0) {
    throw new Error("At least one page is required to build a PDF.");
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLength = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteLength += bytes.length;
  };
  const pushStr = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");

  const startObj = (id: number) => {
    offsets[id] = byteLength;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => {
    pushStr("\nendobj\n");
  };

  // Object 1: Catalog
  // Object 2: Pages
  // For each page i (0..N-1):
  //   pageObj = 3 + i * 3
  //   contentObj = 4 + i * 3
  //   imageObj = 5 + i * 3
  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(3 + i * 3);
  }

  startObj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>");
  endObj();

  startObj(2);
  pushStr(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`
  );
  endObj();

  pages.forEach((page, i) => {
    const pageObj = 3 + i * 3;
    const contentObj = 4 + i * 3;
    const imageObj = 5 + i * 3;

    // Scale pixels to clean PDF points (72 pt/in at ~144 dpi -> 0.5 pt per px)
    const ptW = Math.round(page.width * 0.5);
    const ptH = Math.round(page.height * 0.5);

    startObj(pageObj);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imageObj} 0 R >> >> /Contents ${contentObj} 0 R >>`
    );
    endObj();

    const drawCmd = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    const drawBytes = encoder.encode(drawCmd);

    startObj(contentObj);
    pushStr(`<< /Length ${drawBytes.length} >>\nstream\n`);
    pushBytes(drawBytes);
    pushStr("endstream");
    endObj();

    startObj(imageObj);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(page.jpegBytes);
    pushStr("\nendstream");
    endObj();
  });

  const xrefOffset = byteLength;
  const totalObjects = 2 + pages.length * 3 + 1;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr("0000000000 65535 f \n");

  for (let id = 1; id < totalObjects; id++) {
    const off = String(offsets[id] ?? 0).padStart(10, "0");
    pushStr(`${off} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: "application/pdf" });
}
