import JSZip from 'jszip';
import PDFDocument from 'pdfkit';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { ChapterDoc, ComicPageDoc, StoryProject } from '../src/types/storyverse.ts';

function escapeXml(str: string): string {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeDataUrl(dataUrl?: string): { buffer: Buffer; mime: string; ext: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return null;
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
  try {
    return { buffer: Buffer.from(match[2], 'base64'), mime, ext };
  } catch {
    return null;
  }
}

export function computeSpineWidthInches(pageCount: number, paperType: 'white' | 'cream' | 'color'): number {
  const safePages = Math.max(24, pageCount || 120);
  const thicknessPerPage =
    paperType === 'cream' ? 0.0025 : paperType === 'color' ? 0.002347 : 0.002252;
  return Number((safePages * thicknessPerPage).toFixed(3));
}

export async function buildEpub3Buffer(params: {
  project: StoryProject;
  chapters: ChapterDoc[];
  authorBio?: string;
  watermarkNotice?: string;
}): Promise<{ buffer: Buffer; fileName: string; validated: boolean }> {
  const { project, chapters, authorBio, watermarkNotice } = params;
  const zip = new JSZip();

  // EPUB 3 requires 'mimetype' as the first uncompressed entry
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.folder('META-INF')?.file(
    'container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/xhtml+xml; charset=utf-8" />
  </rootfiles>
</container>`.replace('application/xhtml+xml; charset=utf-8', 'application/oebps-package+xml')
  );

  const oebps = zip.folder('OEBPS')!;
  oebps.file(
    'styles.css',
    `body { font-family: Georgia, serif; line-height: 1.65; margin: 5%; color: #141824; }
h1, h2 { font-family: sans-serif; color: #0B0F2D; page-break-after: avoid; }
.title-page { text-align: center; margin-top: 20%; }
.subtitle { color: #4A5568; font-size: 1.15em; margin-top: 0.5em; }
.author { margin-top: 2em; font-weight: bold; }
.copyright { font-size: 0.88em; color: #4A5568; margin-top: 15%; }
.chapter-img { max-width: 100%; height: auto; display: block; margin: 1.5em auto; border-radius: 6px; }
p { text-indent: 1.2em; margin: 0.65em 0; }
`
  );

  const manifestItems: string[] = [
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    `<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
    `<item id="titlepage" href="titlepage.xhtml" media-type="application/xhtml+xml"/>`,
    `<item id="copyright" href="copyright.xhtml" media-type="application/xhtml+xml"/>`,
  ];
  const spineRefs: string[] = [
    `<itemref idref="titlepage"/>`,
    `<itemref idref="copyright"/>`,
  ];
  const navEntries: Array<{ href: string; label: string }> = [
    { href: 'titlepage.xhtml', label: 'Title Page' },
    { href: 'copyright.xhtml', label: 'Copyright' },
  ];

  const coverImg = decodeDataUrl(project.coverImageUrl);
  if (coverImg) {
    const coverFile = `images/cover.${coverImg.ext}`;
    oebps.file(coverFile, coverImg.buffer);
    manifestItems.push(
      `<item id="cover-image" href="${coverFile}" media-type="${coverImg.mime}" properties="cover-image"/>`
    );
  }

  const author = project.authorName || project.ownerName || 'Story Verse Author';
  const year = new Date().getFullYear();

  oebps.file(
    'titlepage.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escapeXml(project.title)}</title><link rel="stylesheet" href="styles.css"/></head>
<body>
  <div class="title-page">
    ${coverImg ? `<img src="images/cover.${coverImg.ext}" alt="Book cover" style="max-height:55vh;width:auto;margin-bottom:1.5em;"/>` : ''}
    <h1>${escapeXml(project.title)}</h1>
    ${project.subtitle ? `<div class="subtitle">${escapeXml(project.subtitle)}</div>` : ''}
    <div class="author">By ${escapeXml(author)}</div>
    ${project.seriesName ? `<div>${escapeXml(project.seriesName)}${project.seriesOrder ? ` — Book ${project.seriesOrder}` : ''}</div>` : ''}
  </div>
</body>
</html>`
  );

  oebps.file(
    'copyright.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Copyright</title><link rel="stylesheet" href="styles.css"/></head>
<body>
  <div class="copyright">
    <h2>Copyright</h2>
    <p>${escapeXml(project.title)} © ${year} ${escapeXml(author)}. All rights reserved.</p>
    ${project.isbn ? `<p>ISBN: ${escapeXml(project.isbn)}</p>` : ''}
    ${project.coverConfig?.publisherImprint ? `<p>Imprint: ${escapeXml(project.coverConfig.publisherImprint)}</p>` : ''}
    ${project.coverConfig?.dedication ? `<p><strong>Dedication:</strong> ${escapeXml(project.coverConfig.dedication)}</p>` : ''}
    ${project.coverConfig?.acknowledgments ? `<p><strong>Acknowledgments:</strong> ${escapeXml(project.coverConfig.acknowledgments)}</p>` : ''}
    ${watermarkNotice ? `<p><em>${escapeXml(watermarkNotice)}</em></p>` : ''}
  </div>
</body>
</html>`
  );

  const sorted = [...chapters].sort((a, b) => a.order - b.order);
  sorted.forEach((ch, idx) => {
    const fileId = `ch${idx + 1}`;
    const fileName = `chapter-${idx + 1}.xhtml`;
    let imgTag = '';
    const chImg = decodeDataUrl(ch.illustrationUrl);
    if (chImg) {
      const imgPath = `images/ch-${idx + 1}.${chImg.ext}`;
      oebps.file(imgPath, chImg.buffer);
      manifestItems.push(`<item id="img-${fileId}" href="${imgPath}" media-type="${chImg.mime}"/>`);
      imgTag = `<img class="chapter-img" src="${imgPath}" alt="${escapeXml(ch.title)} illustration"/>`;
    }

    const paragraphs = (ch.content || ch.summary || '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`)
      .join('\n    ');

    oebps.file(
      fileName,
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>${escapeXml(ch.title)}</title><link rel="stylesheet" href="styles.css"/></head>
<body>
  <h2>${escapeXml(ch.title)}</h2>
  ${imgTag}
  ${paragraphs || '<p>(No content yet)</p>'}
</body>
</html>`
    );

    manifestItems.push(`<item id="${fileId}" href="${fileName}" media-type="application/xhtml+xml"/>`);
    spineRefs.push(`<itemref idref="${fileId}"/>`);
    navEntries.push({ href: fileName, label: ch.title });
  });

  if (authorBio) {
    oebps.file(
      'about-author.xhtml',
      `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>About the Author</title><link rel="stylesheet" href="styles.css"/></head>
<body>
  <h2>About the Author</h2>
  <p>${escapeXml(authorBio)}</p>
</body>
</html>`
    );
    manifestItems.push(`<item id="aboutauthor" href="about-author.xhtml" media-type="application/xhtml+xml"/>`);
    spineRefs.push(`<itemref idref="aboutauthor"/>`);
    navEntries.push({ href: 'about-author.xhtml', label: 'About the Author' });
  }

  oebps.file(
    'nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Table of Contents</title><link rel="stylesheet" href="styles.css"/></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Table of Contents</h1>
    <ol>
      ${navEntries.map((n) => `<li><a href="${n.href}">${escapeXml(n.label)}</a></li>`).join('\n      ')}
    </ol>
  </nav>
</body>
</html>`
  );

  const bookUuid = `urn:uuid:storyverse-${project.id || 'book'}`;
  oebps.file(
    'toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${bookUuid}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(project.title)}</text></docTitle>
  <navMap>
    ${navEntries
      .map(
        (n, i) =>
          `<navPoint id="np-${i + 1}" playOrder="${i + 1}"><navLabel><text>${escapeXml(n.label)}</text></navLabel><content src="${n.href}"/></navPoint>`
      )
      .join('\n    ')}
  </navMap>
</ncx>`
  );

  oebps.file(
    'content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${bookUuid}</dc:identifier>
    ${project.isbn ? `<dc:identifier id="isbn-id">urn:isbn:${escapeXml(project.isbn)}</dc:identifier>` : ''}
    <dc:title>${escapeXml(project.title)}</dc:title>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:language>${escapeXml(project.language || 'en')}</dc:language>
    <meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, 'Z')}</meta>
  </metadata>
  <manifest>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineRefs.join('\n    ')}
  </spine>
</package>`
  );

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  // Validate structural EPUB requirements
  const checkZip = await JSZip.loadAsync(buffer);
  const validated = Boolean(
    checkZip.file('mimetype') &&
      checkZip.file('META-INF/container.xml') &&
      checkZip.file('OEBPS/content.opf') &&
      checkZip.file('OEBPS/nav.xhtml')
  );

  const safeSlug = (project.title || 'story-verse-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  return { buffer, fileName: `${safeSlug}.epub`, validated };
}

function getTrimDimensionsPt(trimSize?: string, bleed = false): [number, number] {
  const b = bleed ? 18 : 0; // 0.125" bleed on each edge
  switch (trimSize) {
    case '5x8':
      return [360 + b, 576 + b];
    case '5.5x8.5':
      return [396 + b, 612 + b];
    case '8.5x11':
      return [612 + b, 792 + b];
    case 'comic-6.625x10.25':
      return [477 + b, 738 + b];
    case '6x9':
    default:
      return [432 + b, 648 + b];
  }
}

export async function buildPdfBuffer(params: {
  project: StoryProject;
  chapters: ChapterDoc[];
  comicPages: ComicPageDoc[];
  trimSize?: string;
  printReady?: boolean;
  authorBio?: string;
  watermarkNotice?: string;
}): Promise<{ buffer: Buffer; fileName: string }> {
  const { project, chapters, comicPages, trimSize, printReady, authorBio, watermarkNotice } = params;
  const [width, height] = getTrimDimensionsPt(trimSize || project.coverConfig?.trimSize, Boolean(printReady));
  const margin = printReady ? 54 : 48;

  const doc = new PDFDocument({
    size: [width, height],
    margins: { top: margin, bottom: margin, left: margin, right: margin },
    bufferPages: true,
    info: {
      Title: project.title,
      Author: project.authorName || project.ownerName || 'Story Verse AI Author',
      Subject: project.genre,
    },
  });

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));

  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const author = project.authorName || project.ownerName || 'Story Verse Author';

  // Cover / Title Page
  const coverImg = decodeDataUrl(project.coverImageUrl);
  if (coverImg) {
    try {
      doc.image(coverImg.buffer, 0, 0, { fit: [width, height], align: 'center', valign: 'center' });
      doc.addPage();
    } catch {
      // Fallback to typographic title page
    }
  }

  doc.font('Helvetica-Bold').fontSize(26).fillColor('#0B0F2D').text(project.title, margin, height * 0.28, {
    width: width - margin * 2,
    align: 'center',
  });
  if (project.subtitle) {
    doc.moveDown(0.6).font('Helvetica').fontSize(13).fillColor('#475569').text(project.subtitle, {
      width: width - margin * 2,
      align: 'center',
    });
  }
  doc.moveDown(2).font('Helvetica-Bold').fontSize(12).fillColor('#0066FF').text(`By ${author}`, {
    width: width - margin * 2,
    align: 'center',
  });
  if (printReady) {
    doc.moveDown(3).font('Helvetica').fontSize(8).fillColor('#64748B').text(
      `Print-Ready Specification · Trim ${trimSize || '6x9'} · Bleed 0.125"`,
      { align: 'center' }
    );
  }

  // Copyright page
  doc.addPage();
  doc.font('Helvetica-Bold').fontSize(12).fillColor('#0B0F2D').text('Copyright', margin, height * 0.6);
  doc.moveDown(0.5).font('Helvetica').fontSize(9.5).fillColor('#334155');
  doc.text(`${project.title} © ${new Date().getFullYear()} ${author}. All rights reserved.`);
  if (project.isbn) doc.text(`ISBN: ${project.isbn}`);
  if (project.coverConfig?.publisherImprint) doc.text(`Imprint: ${project.coverConfig.publisherImprint}`);
  if (project.coverConfig?.dedication) doc.moveDown(0.6).text(`Dedication: ${project.coverConfig.dedication}`);
  if (watermarkNotice) doc.moveDown(0.6).font('Helvetica-Oblique').text(watermarkNotice);

  // Comic / Manga pages
  if ((project.format === 'comic' || project.format === 'manga') && comicPages.length > 0) {
    const orderedPages = [...comicPages].sort((a, b) => a.pageNumber - b.pageNumber);
    for (const page of orderedPages) {
      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#64748B').text(
        `Page ${page.pageNumber} (${page.readingDirection.toUpperCase()})`,
        margin,
        24,
        { align: 'right', width: width - margin * 2 }
      );
      const panels = [...page.panels].sort((a, b) => a.order - b.order);
      const cols = panels.length <= 2 ? 1 : 2;
      const rows = Math.max(1, Math.ceil(panels.length / cols));
      const usableW = width - margin * 2;
      const usableH = height - margin * 2 - 20;
      const gap = 10;
      const cellW = (usableW - gap * (cols - 1)) / cols;
      const cellH = (usableH - gap * (rows - 1)) / rows;

      panels.forEach((panel, idx) => {
        const col = idx % cols;
        const visualCol = page.readingDirection === 'rtl' ? cols - 1 - col : col;
        const row = Math.floor(idx / cols);
        const px = margin + visualCol * (cellW + gap);
        const py = margin + 12 + row * (cellH + gap);

        doc.save();
        doc.lineWidth(panel.borderStyle === 'bold' ? 2.5 : 1.2).strokeColor('#0B0F2D');
        doc.rect(px, py, cellW, cellH).stroke();

        const panelImg = decodeDataUrl(panel.imageUrl);
        if (panelImg) {
          try {
            doc.image(panelImg.buffer, px + 2, py + 2, { fit: [cellW - 4, cellH - 4] });
          } catch {
            // fallback text
          }
        } else {
          doc.font('Helvetica-Oblique').fontSize(8.5).fillColor('#475569').text(
            panel.scenePrompt,
            px + 8,
            py + 10,
            { width: cellW - 16, height: cellH - 50 }
          );
        }

        // Render dialogue bubbles cleanly
        let bubbleY = py + cellH - 42;
        for (const bubble of panel.bubbles.slice(0, 3)) {
          const text = bubble.speaker ? `${bubble.speaker}: ${bubble.text}` : bubble.text;
          doc.rect(px + 6, bubbleY, cellW - 12, 16).fillAndStroke('#FFFFFF', '#0B0F2D');
          doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#0B0F2D').text(text, px + 10, bubbleY + 4, {
            width: cellW - 20,
            ellipsis: true,
          });
          bubbleY -= 18;
        }
        doc.restore();
      });
    }
  } else {
    // Table of Contents
    const sorted = [...chapters].sort((a, b) => a.order - b.order);
    if (sorted.length > 0) {
      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#0B0F2D').text('Table of Contents');
      doc.moveDown(1);
      sorted.forEach((ch, idx) => {
        doc.font('Helvetica').fontSize(11).fillColor('#1E293B').text(`${idx + 1}. ${ch.title}`);
        doc.moveDown(0.35);
      });
    }

    // Chapters
    for (const ch of sorted) {
      doc.addPage();
      doc.font('Helvetica-Bold').fontSize(18).fillColor('#0B0F2D').text(ch.title);
      doc.moveDown(0.8);

      const chImg = decodeDataUrl(ch.illustrationUrl);
      if (chImg) {
        try {
          doc.image(chImg.buffer, { fit: [width - margin * 2, height * 0.35], align: 'center' });
          doc.moveDown(0.8);
        } catch {
          // ignore malformed image
        }
      }

      doc.font('Times-Roman').fontSize(11.5).fillColor('#111827').text(ch.content || ch.summary || '', {
        align: 'justify',
        lineGap: 4,
      });
    }
  }

  if (authorBio) {
    doc.addPage();
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0B0F2D').text('About the Author');
    doc.moveDown(0.8).font('Times-Roman').fontSize(11).fillColor('#1E293B').text(authorBio, { lineGap: 4 });
  }

  // Page numbering across buffered pages (skip page 1 cover)
  const range = doc.bufferedPageRange();
  for (let i = 1; i < range.count; i++) {
    doc.switchToPage(i);
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748B').text(`${i + 1}`, 0, height - 30, {
      align: 'center',
      width,
    });
  }

  doc.end();
  const buffer = await done;
  const safeSlug = (project.title || 'story-verse-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  return { buffer, fileName: `${safeSlug}${printReady ? '-print' : ''}.pdf` };
}

export async function buildDocxBuffer(params: {
  project: StoryProject;
  chapters: ChapterDoc[];
  authorBio?: string;
}): Promise<{ buffer: Buffer; fileName: string }> {
  const { project, chapters, authorBio } = params;
  const author = project.authorName || project.ownerName || 'Story Verse Author';
  const sorted = [...chapters].sort((a, b) => a.order - b.order);

  const children: Paragraph[] = [
    new Paragraph({
      text: project.title,
      heading: HeadingLevel.TITLE,
    }),
  ];

  if (project.subtitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: project.subtitle, italics: true, size: 26 })],
      })
    );
  }

  children.push(
    new Paragraph({
      children: [new TextRun({ text: `By ${author}`, bold: true, size: 24 })],
      spacing: { after: 400 },
    })
  );

  if (project.isbn) {
    children.push(new Paragraph({ text: `ISBN: ${project.isbn}`, spacing: { after: 300 } }));
  }

  for (const ch of sorted) {
    children.push(
      new Paragraph({
        text: ch.title,
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: true,
        spacing: { after: 240 },
      })
    );
    const paras = (ch.content || ch.summary || '').split(/\n{2,}/).filter(Boolean);
    for (const p of paras) {
      children.push(
        new Paragraph({
          text: p.trim(),
          spacing: { after: 180 },
        })
      );
    }
  }

  if (authorBio) {
    children.push(
      new Paragraph({
        text: 'About the Author',
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: true,
      }),
      new Paragraph({ text: authorBio })
    );
  }

  const doc = new Document({
    creator: author,
    title: project.title,
    sections: [{ children }],
  });

  const buffer = await Packer.toBuffer(doc);
  const safeSlug = (project.title || 'story-verse-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  return { buffer, fileName: `${safeSlug}.docx` };
}

export function buildHtmlBook(params: {
  project: StoryProject;
  chapters: ChapterDoc[];
  authorBio?: string;
}): { html: string; fileName: string } {
  const { project, chapters, authorBio } = params;
  const author = project.authorName || project.ownerName || 'Story Verse Author';
  const sorted = [...chapters].sort((a, b) => a.order - b.order);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <title>${escapeXml(project.title)} — ${escapeXml(author)}</title>
  <style>
    body { font-family: Georgia, serif; max-width: 740px; margin: 48px auto; padding: 0 24px; color: #0B0F2D; line-height: 1.7; }
    header { text-align: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 32px; margin-bottom: 40px; }
    h1 { font-family: system-ui, sans-serif; font-size: 2.5rem; margin-bottom: 0.4rem; }
    h2 { font-family: system-ui, sans-serif; margin-top: 3rem; border-bottom: 1px solid #F1F5F9; padding-bottom: 8px; }
    img { max-width: 100%; border-radius: 10px; margin: 20px 0; }
    nav ul { list-style: none; padding: 0; }
    nav li { margin: 6px 0; }
    nav a { color: #0066FF; text-decoration: none; }
  </style>
</head>
<body>
  <header>
    ${project.coverImageUrl ? `<img src="${project.coverImageUrl}" alt="Cover" style="max-height:360px;"/>` : ''}
    <h1>${escapeXml(project.title)}</h1>
    ${project.subtitle ? `<p>${escapeXml(project.subtitle)}</p>` : ''}
    <p><strong>By ${escapeXml(author)}</strong></p>
    ${project.isbn ? `<p>ISBN: ${escapeXml(project.isbn)}</p>` : ''}
  </header>
  <nav>
    <h3>Table of Contents</h3>
    <ul>
      ${sorted.map((c, i) => `<li><a href="#ch-${i + 1}">${i + 1}. ${escapeXml(c.title)}</a></li>`).join('\n      ')}
    </ul>
  </nav>
  <main>
    ${sorted
      .map(
        (c, i) => `<section id="ch-${i + 1}">
      <h2>${escapeXml(c.title)}</h2>
      ${c.illustrationUrl ? `<img src="${c.illustrationUrl}" alt="${escapeXml(c.title)} illustration"/>` : ''}
      ${(c.content || c.summary || '')
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`)
        .join('\n      ')}
    </section>`
      )
      .join('\n    ')}
    ${authorBio ? `<section><h2>About the Author</h2><p>${escapeXml(authorBio)}</p></section>` : ''}
  </main>
</body>
</html>`;
  const safeSlug = (project.title || 'story-verse-book').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
  return { html, fileName: `${safeSlug}.html` };
}

export function mergeWavDataUrls(dataUrls: string[]): Buffer {
  const buffers: Buffer[] = [];
  for (const url of dataUrls) {
    const idx = url.indexOf('base64,');
    if (idx === -1) continue;
    const buf = Buffer.from(url.slice(idx + 7), 'base64');
    if (buf.length > 44) buffers.push(buf);
  }

  if (buffers.length === 0) {
    throw new Error('No valid WAV chapter audio tracks provided to merge.');
  }
  if (buffers.length === 1) return buffers[0];

  const firstHeader = Buffer.from(buffers[0].subarray(0, 44));
  const pcmParts = buffers.map((b) => b.subarray(44));
  const totalPcmLen = pcmParts.reduce((acc, p) => acc + p.length, 0);

  // Update RIFF chunk size (bytes 4..7) & data chunk size (bytes 40..43)
  firstHeader.writeUInt32LE(36 + totalPcmLen, 4);
  firstHeader.writeUInt32LE(totalPcmLen, 40);

  return Buffer.concat([firstHeader, ...pcmParts]);
}
