// Diploma Campus PDF Suite - Complete Client-Side Engine
// Powers all 31 PDF tools + custom multi-step workflows directly in the browser.
(function () {
    const CDN = {
        pdfLib: [
            'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
            'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
            'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'
        ],
        pdfjs: [
            'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
            'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js',
            'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'
        ],
        pdfjsWorker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        jszip: [
            'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
            'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js',
            'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
        ],
        jspdf: [
            'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
            'https://unpkg.com/jspdf@2.5.1/dist/jspdf.umd.min.js',
            'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
        ],
        html2canvas: [
            'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
            'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js',
            'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
        ],
        xlsx: [
            'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
            'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js',
            'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'
        ],
        mammoth: [
            'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
            'https://unpkg.com/mammoth@1.6.0/mammoth.browser.min.js',
            'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js'
        ],
        pptxgen: [
            'https://unpkg.com/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
            'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js'
        ],
        tesseract: [
            'https://unpkg.com/tesseract.js@5/dist/tesseract.min.js',
            'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'
        ]
    };

    const loadedScripts = new Map();

    function loadSingleScript(url) {
        if (loadedScripts.has(url)) return loadedScripts.get(url);
        const promise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.crossOrigin = 'anonymous';
            const timer = setTimeout(() => {
                script.remove();
                loadedScripts.delete(url);
                reject(new Error(`Timeout loading library: ${url}`));
            }, 15000);
            script.onload = () => { clearTimeout(timer); resolve(); };
            script.onerror = () => {
                clearTimeout(timer);
                script.remove();
                loadedScripts.delete(url);
                reject(new Error(`Failed to load library: ${url}`));
            };
            document.head.appendChild(script);
        });
        loadedScripts.set(url, promise);
        return promise;
    }

    async function loadScript(urlOrList) {
        const urls = Array.isArray(urlOrList) ? urlOrList : [urlOrList];
        let lastErr = null;
        for (const url of urls) {
            try {
                await loadSingleScript(url);
                return;
            } catch (err) {
                lastErr = err;
            }
        }
        throw lastErr || new Error('Failed to load required library from all CDN mirrors.');
    }

    // Pure-JS zero-dependency JPEG -> PDF builder (fallback when all CDNs are unreachable)
    function buildPdfFromJpegsPureJS(pages) {
        const encoder = new TextEncoder();
        const chunks = [];
        let offset = 0;
        const offsets = [0];

        const pushStr = (s) => { const b = encoder.encode(s); chunks.push(b); offset += b.length; };
        const pushBytes = (b) => { chunks.push(b); offset += b.length; };

        pushStr('%PDF-1.3\n%\xFF\xFF\xFF\xFF\n');

        const n = pages.length;
        // Object layout:
        // 1: Catalog, 2: Pages
        // Per page i (0..n-1): imgObj = 3 + i*3, contentObj = 4 + i*3, pageObj = 5 + i*3
        const pageObjIds = [];
        for (let i = 0; i < n; i++) pageObjIds.push(5 + i * 3);

        offsets.push(offset);
        pushStr(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);

        offsets.push(offset);
        pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${n} >>\nendobj\n`);

        for (let i = 0; i < n; i++) {
            const p = pages[i];
            const imgId = 3 + i * 3;
            const contentId = 4 + i * 3;
            const pageId = 5 + i * 3;

            // Image XObject (DCTDecode = JPEG)
            offsets.push(offset);
            pushStr(`${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.imgW} /Height ${p.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpgBytes.length} >>\nstream\n`);
            pushBytes(p.jpgBytes);
            pushStr(`\nendstream\nendobj\n`);

            // Page content stream
            const contentStream = `q\n${p.drawW.toFixed(2)} 0 0 ${p.drawH.toFixed(2)} ${p.drawX.toFixed(2)} ${p.drawY.toFixed(2)} cm\n/Im0 Do\nQ\n`;
            offsets.push(offset);
            pushStr(`${contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

            // Page dictionary
            offsets.push(offset);
            pushStr(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.pageW.toFixed(2)} ${p.pageH.toFixed(2)}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
        }

        const xrefOffset = offset;
        const totalObjs = offsets.length;
        pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
        for (let i = 1; i < totalObjs; i++) {
            pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
        }
        pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);
        return new Blob(chunks, { type: 'application/pdf' });
    }

    async function ensurePDFLib() {
        if (!window.PDFLib) await loadScript(CDN.pdfLib);
        return window.PDFLib;
    }

    async function ensurePDFJS() {
        if (!window.pdfjsLib) {
            await loadScript(CDN.pdfjs);
            window.pdfjsLib.GlobalWorkerOptions.workerSrc = CDN.pdfjsWorker;
        }
        return window.pdfjsLib;
    }

    async function ensureJSZip() {
        if (!window.JSZip) await loadScript(CDN.jszip);
        return window.JSZip;
    }

    async function ensureJsPDF() {
        if (!window.jspdf || !window.jspdf.jsPDF) await loadScript(CDN.jspdf);
        return window.jspdf.jsPDF;
    }

    async function ensureHtml2Canvas() {
        if (!window.html2canvas) await loadScript(CDN.html2canvas);
        return window.html2canvas;
    }

    async function ensureXLSX() {
        if (!window.XLSX) await loadScript(CDN.xlsx);
        return window.XLSX;
    }

    async function ensureMammoth() {
        if (!window.mammoth) await loadScript(CDN.mammoth);
        return window.mammoth;
    }

    async function ensurePptxGen() {
        if (!window.PptxGenJS) await loadScript(CDN.pptxgen);
        return window.PptxGenJS;
    }

    async function ensureTesseract() {
        if (!window.Tesseract) await loadScript(CDN.tesseract);
        return window.Tesseract;
    }

    // ---- Utility Helpers ----
    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
        return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
    }

    function hexToRgb01(hex) {
        const clean = (hex || '#000000').replace('#', '');
        const num = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
        return {
            r: ((num >> 16) & 255) / 255,
            g: ((num >> 8) & 255) / 255,
            b: (num & 255) / 255
        };
    }

    function baseName(filename) {
        return (filename || 'document').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'document';
    }

    function parsePageRanges(rangeStr, maxPages) {
        if (!rangeStr || !rangeStr.trim()) {
            return Array.from({ length: maxPages }, (_, i) => i + 1);
        }
        const pages = new Set();
        const parts = rangeStr.split(',');
        for (const raw of parts) {
            const part = raw.trim();
            if (!part) continue;
            if (part.includes('-')) {
                const [aStr, bStr] = part.split('-');
                const start = Math.max(1, parseInt(aStr, 10) || 1);
                const end = Math.min(maxPages, parseInt(bStr, 10) || maxPages);
                for (let p = Math.min(start, end); p <= Math.max(start, end); p++) pages.add(p);
            } else {
                const p = parseInt(part, 10);
                if (p >= 1 && p <= maxPages) pages.add(p);
            }
        }
        return Array.from(pages).sort((a, b) => a - b);
    }

    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    async function readAsArrayBuffer(fileOrBlob) {
        if (fileOrBlob instanceof Uint8Array) return fileOrBlob.buffer.slice(fileOrBlob.byteOffset, fileOrBlob.byteOffset + fileOrBlob.byteLength);
        if (fileOrBlob instanceof ArrayBuffer) return fileOrBlob;
        return fileOrBlob.arrayBuffer();
    }

    async function openPdfWithPdfjs(arrayBuffer, password) {
        const pdfjsLib = await ensurePDFJS();
        const params = { data: new Uint8Array(arrayBuffer.slice(0)) };
        if (password) params.password = password;
        return pdfjsLib.getDocument(params).promise;
    }

    async function renderPdfPageToCanvas(pdfDoc, pageNum, scale = 1.5, filterMode = 'none') {
        const page = await pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (filterMode === 'grayscale' || filterMode === 'bw') {
            applyCanvasFilter(canvas, filterMode);
        }
        return { canvas, widthPt: page.getViewport({ scale: 1 }).width, heightPt: page.getViewport({ scale: 1 }).height };
    }

    function applyCanvasFilter(canvas, mode) {
        const ctx = canvas.getContext('2d');
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            if (mode === 'bw') {
                const v = gray > 155 ? 255 : Math.max(0, (gray - 40) * 1.4);
                const bw = v > 140 ? 255 : 0;
                d[i] = d[i + 1] = d[i + 2] = bw;
            } else if (mode === 'grayscale') {
                d[i] = d[i + 1] = d[i + 2] = gray;
            } else if (mode === 'enhance') {
                const c = Math.min(255, Math.max(0, (gray - 128) * 1.35 + 145));
                d[i] = d[i + 1] = d[i + 2] = c;
            }
        }
        ctx.putImageData(img, 0, 0);
    }

    async function extractPagesTextItems(arrayBuffer, password) {
        const pdfDoc = await openPdfWithPdfjs(arrayBuffer, password);
        const pages = [];
        for (let p = 1; p <= pdfDoc.numPages; p++) {
            const page = await pdfDoc.getPage(p);
            const content = await page.getTextContent();
            const items = content.items
                .filter(it => it.str && it.str.trim() !== '')
                .map(it => ({
                    str: it.str,
                    x: it.transform[4],
                    y: it.transform[5],
                    fontSize: Math.abs(it.transform[3]) || Math.abs(it.transform[0]) || 12
                }));
            // Group into lines by approximate Y coordinate
            items.sort((a, b) => Math.abs(b.y - a.y) > 4 ? b.y - a.y : a.x - b.x);
            const lines = [];
            for (const item of items) {
                const last = lines[lines.length - 1];
                if (last && Math.abs(last.y - item.y) <= 4) {
                    last.items.push(item);
                } else {
                    lines.push({ y: item.y, maxFont: item.fontSize, items: [item] });
                }
                if (last && item.fontSize > last.maxFont) last.maxFont = item.fontSize;
            }
            const formattedLines = lines.map(line => {
                line.items.sort((a, b) => a.x - b.x);
                return {
                    y: line.y,
                    maxFont: line.maxFont,
                    items: line.items,
                    text: line.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim()
                };
            }).filter(l => l.text);
            pages.push({ pageNum: p, lines: formattedLines, text: formattedLines.map(l => l.text).join('\n') });
        }
        return pages;
    }

    // ---- 1. MERGE PDF ----
    async function mergePDFs(files, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const merged = await PDFDocument.create();
        for (let i = 0; i < files.length; i++) {
            onProgress?.(`Merging ${files[i].name} (${i + 1}/${files.length})...`, ((i + 1) / files.length) * 90);
            const bytes = await readAsArrayBuffer(files[i]);
            const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
            const copied = await merged.copyPages(src, src.getPageIndices());
            copied.forEach(p => merged.addPage(p));
        }
        const out = await merged.save();
        onProgress?.('Merge complete!', 100);
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: 'merged-diplomacampus.pdf', meta: `${merged.getPageCount()} pages combined` };
    }

    // ---- 2. SPLIT PDF ----
    async function splitPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const JSZip = await ensureJSZip();
        const bytes = await readAsArrayBuffer(file);
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const total = src.getPageCount();
        const mode = opts.mode || 'all';
        const stem = baseName(file.name);

        if (mode === 'range') {
            const pages = parsePageRanges(opts.ranges, total);
            if (!pages.length) throw new Error('No valid pages found in range.');
            const outDoc = await PDFDocument.create();
            const copied = await outDoc.copyPages(src, pages.map(p => p - 1));
            copied.forEach(p => outDoc.addPage(p));
            const out = await outDoc.save();
            onProgress?.('Extracted page range!', 100);
            return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${stem}-pages.pdf`, meta: `${pages.length} of ${total} pages extracted` };
        }

        const zip = new JSZip();
        const chunkSize = mode === 'fixed' ? Math.max(1, parseInt(opts.everyN, 10) || 1) : 1;
        let part = 1;
        for (let i = 0; i < total; i += chunkSize) {
            const end = Math.min(i + chunkSize, total);
            onProgress?.(`Creating part ${part} (pages ${i + 1}-${end})...`, (end / total) * 90);
            const doc = await PDFDocument.create();
            const indices = Array.from({ length: end - i }, (_, idx) => i + idx);
            const copied = await doc.copyPages(src, indices);
            copied.forEach(p => doc.addPage(p));
            const out = await doc.save();
            zip.file(`${stem}-part-${String(part).padStart(2, '0')}.pdf`, out);
            part++;
        }
        onProgress?.('Packing ZIP archive...', 95);
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        onProgress?.('Split complete!', 100);
        return { blob: zipBlob, filename: `${stem}-split.zip`, meta: `${part - 1} PDF files in ZIP` };
    }

    // ---- 3. COMPRESS PDF ----
    async function compressPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const origSize = bytes.byteLength;
        const level = opts.level || 'recommended';
        const config = {
            extreme: { scale: 0.9, quality: 0.42 },
            recommended: { scale: 1.25, quality: 0.62 },
            low: { scale: 1.55, quality: 0.78 }
        }[level] || { scale: 1.25, quality: 0.62 };

        const pdfDoc = await openPdfWithPdfjs(bytes);
        const outDoc = await PDFDocument.create();
        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Compressing page ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, config.scale);
            const jpgDataUrl = canvas.toDataURL('image/jpeg', config.quality);
            const jpgBytes = await fetch(jpgDataUrl).then(r => r.arrayBuffer());
            const img = await outDoc.embedJpg(jpgBytes);
            const page = outDoc.addPage([widthPt, heightPt]);
            page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
        }
        const out = await outDoc.save({ useObjectStreams: true });
        const savedPct = origSize > 0 ? Math.round(((origSize - out.byteLength) / origSize) * 100) : 0;
        const meta = savedPct >= 0
            ? `${formatBytes(origSize)} → ${formatBytes(out.byteLength)} (${savedPct}% smaller)`
            : `${formatBytes(origSize)} → ${formatBytes(out.byteLength)} (already well compressed)`;
        onProgress?.('Compression complete!', 100);
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-compressed.pdf`, meta };
    }

    // ---- 4. PDF TO WORD (.doc / Word-compatible HTML DOCX-like export) ----
    async function pdfToWord(file, opts, onProgress) {
        onProgress?.('Extracting PDF text & layout...', 25);
        const bytes = await readAsArrayBuffer(file);
        const pages = await extractPagesTextItems(bytes);
        const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        const bodyHtml = pages.map(page => {
            const avgFont = page.lines.length ? page.lines.reduce((s, l) => s + l.maxFont, 0) / page.lines.length : 12;
            const blocks = page.lines.map(l => {
                if (l.maxFont >= avgFont * 1.25) return `<h2 style="font-size:15pt;color:#0f172a;margin:12pt 0 6pt;">${escapeHtml(l.text)}</h2>`;
                return `<p style="font-size:11pt;line-height:1.45;margin:4pt 0;">${escapeHtml(l.text)}</p>`;
            }).join('\n');
            return `<div style="page-break-after:always;">${blocks || '<p><em>(Image-only page - try OCR PDF tool for text)</em></p>'}</div>`;
        }).join('\n');

        const docHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(baseName(file.name))}</title></head>
<body style="font-family:Calibri,Arial,sans-serif;color:#1e293b;">${bodyHtml}</body></html>`;
        onProgress?.('Building Word document...', 95);
        return {
            blob: new Blob(['\ufeff', docHtml], { type: 'application/msword' }),
            filename: `${baseName(file.name)}.doc`,
            meta: `${pages.length} pages extracted to Word (.doc, opens in MS Word / Google Docs)`
        };
    }

    // ---- 5. PDF TO POWERPOINT (.pptx) ----
    async function pdfToPPT(file, opts, onProgress) {
        const PptxGenJS = await ensurePptxGen();
        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes);
        const pptx = new PptxGenJS();
        pptx.layout = 'LAYOUT_16x9';

        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Rendering slide ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas } = await renderPdfPageToCanvas(pdfDoc, p, 1.5);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
            const slide = pptx.addSlide();
            slide.background = { color: 'FFFFFF' };
            slide.addImage({ data: dataUrl, x: 0, y: 0, w: '100%', h: '100%', sizing: { type: 'contain', w: 10, h: 5.625 } });
        }
        onProgress?.('Generating PPTX file...', 95);
        const pptBlob = await pptx.write({ outputType: 'blob' });
        return { blob: pptBlob, filename: `${baseName(file.name)}.pptx`, meta: `${pdfDoc.numPages} slides created` };
    }

    // ---- 6. PDF TO EXCEL (.xlsx) ----
    async function pdfToExcel(file, opts, onProgress) {
        const XLSX = await ensureXLSX();
        onProgress?.('Parsing PDF tables & rows...', 30);
        const bytes = await readAsArrayBuffer(file);
        const pages = await extractPagesTextItems(bytes);
        const wb = XLSX.utils.book_new();
        let totalRows = 0;

        for (const page of pages) {
            const rows = page.lines.map(line => {
                // Split into columns where horizontal gap is noticeable
                const cols = [];
                let current = '';
                let prevX = null;
                for (const item of line.items) {
                    if (prevX !== null && item.x - prevX > 18) {
                        cols.push(current.trim());
                        current = item.str;
                    } else {
                        current += (current ? ' ' : '') + item.str;
                    }
                    prevX = item.x + (item.str.length * (item.fontSize * 0.45));
                }
                if (current.trim()) cols.push(current.trim());
                return cols;
            });
            totalRows += rows.length;
            const ws = XLSX.utils.aoa_to_sheet(rows.length ? rows : [['(No selectable text found on this page)']]);
            XLSX.utils.book_append_sheet(wb, ws, `Page_${page.pageNum}`);
        }
        onProgress?.('Building XLSX workbook...', 90);
        const xlsxArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        return {
            blob: new Blob([xlsxArray], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
            filename: `${baseName(file.name)}.xlsx`,
            meta: `${pages.length} sheets, ${totalRows} rows extracted`
        };
    }

    // ---- Helper: Render HTML string to multi-page PDF ----
    async function htmlElementToPdfBlob(htmlContent, opts = {}, onProgress) {
        const jsPDF = await ensureJsPDF();
        const html2canvas = await ensureHtml2Canvas();
        const wrapper = document.createElement('div');
        wrapper.style.position = 'fixed';
        wrapper.style.left = '-9999px';
        wrapper.style.top = '0';
        wrapper.style.width = opts.widthPx || '794px';
        wrapper.style.background = '#ffffff';
        wrapper.style.color = '#0f172a';
        wrapper.style.padding = '36px';
        wrapper.style.fontFamily = 'Inter, Arial, sans-serif';
        wrapper.style.lineHeight = '1.5';
        wrapper.innerHTML = htmlContent;
        document.body.appendChild(wrapper);

        try {
            onProgress?.('Rendering document layout...', 45);
            const canvas = await html2canvas(wrapper, { scale: 1.8, useCORS: true, backgroundColor: '#ffffff' });
            const pdf = new jsPDF({ orientation: opts.orientation || 'p', unit: 'pt', format: 'a4' });
            const pageW = pdf.internal.pageSize.getWidth();
            const pageH = pdf.internal.pageSize.getHeight();
            const imgW = pageW;
            const imgH = (canvas.height * imgW) / canvas.width;
            const totalPages = Math.max(1, Math.ceil(imgH / pageH));

            for (let p = 0; p < totalPages; p++) {
                onProgress?.(`Building page ${p + 1}/${totalPages}...`, 50 + ((p + 1) / totalPages) * 45);
                if (p > 0) pdf.addPage();
                const sliceCanvas = document.createElement('canvas');
                const sliceHeightPx = Math.min(canvas.height - Math.floor((p * pageH * canvas.width) / pageW), Math.floor((pageH * canvas.width) / pageW));
                sliceCanvas.width = canvas.width;
                sliceCanvas.height = Math.max(1, sliceHeightPx);
                const sctx = sliceCanvas.getContext('2d');
                sctx.fillStyle = '#ffffff';
                sctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                sctx.drawImage(canvas, 0, Math.floor((p * pageH * canvas.width) / pageW), canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
                const drawH = (sliceHeightPx * pageW) / canvas.width;
                pdf.addImage(sliceCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pageW, drawH);
            }
            return { blob: pdf.output('blob'), pages: totalPages };
        } finally {
            wrapper.remove();
        }
    }

    // ---- 7. WORD TO PDF (.docx) ----
    async function wordToPDF(file, opts, onProgress) {
        const mammoth = await ensureMammoth();
        onProgress?.('Reading DOCX content...', 25);
        const bytes = await readAsArrayBuffer(file);
        const result = await mammoth.convertToHtml({ arrayBuffer: bytes });
        const styled = `<div style="font-size:13px;color:#111827;">${result.value}</div>`;
        const { blob, pages } = await htmlElementToPdfBlob(styled, {}, onProgress);
        return { blob, filename: `${baseName(file.name)}.pdf`, meta: `${pages} PDF page(s) created from Word` };
    }

    // ---- 8. POWERPOINT TO PDF (.pptx) ----
    async function pptToPDF(file, opts, onProgress) {
        const JSZip = await ensureJSZip();
        const jsPDF = await ensureJsPDF();
        onProgress?.('Unpacking PPTX slides...', 20);
        const bytes = await readAsArrayBuffer(file);
        const zip = await JSZip.loadAsync(bytes);
        const slideFiles = Object.keys(zip.files)
            .filter(name => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
            .sort((a, b) => {
                const na = parseInt(a.match(/\d+/)[0], 10);
                const nb = parseInt(b.match(/\d+/)[0], 10);
                return na - nb;
            });
        if (!slideFiles.length) throw new Error('No slides found inside this PPTX file.');

        const pdf = new jsPDF({ orientation: 'l', unit: 'pt', format: 'a4' });
        const W = pdf.internal.pageSize.getWidth();
        const H = pdf.internal.pageSize.getHeight();
        const parser = new DOMParser();

        for (let i = 0; i < slideFiles.length; i++) {
            onProgress?.(`Converting slide ${i + 1}/${slideFiles.length}...`, ((i + 1) / slideFiles.length) * 90);
            if (i > 0) pdf.addPage();
            pdf.setFillColor(248, 250, 252);
            pdf.rect(0, 0, W, H, 'F');
            pdf.setFillColor(2, 132, 199);
            pdf.rect(0, 0, W, 10, 'F');

            const xmlText = await zip.files[slideFiles[i]].async('text');
            const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
            const paragraphs = [...xmlDoc.getElementsByTagName('a:p')];
            const lines = paragraphs
                .map(p => [...p.getElementsByTagName('a:t')].map(t => t.textContent).join('').trim())
                .filter(Boolean);

            let y = 70;
            lines.forEach((line, idx) => {
                if (idx === 0) {
                    pdf.setFont('helvetica', 'bold');
                    pdf.setFontSize(22);
                    pdf.setTextColor(15, 23, 42);
                } else {
                    pdf.setFont('helvetica', 'normal');
                    pdf.setFontSize(13);
                    pdf.setTextColor(51, 65, 85);
                }
                const wrapped = pdf.splitTextToSize(line, W - 100);
                for (const wl of wrapped) {
                    if (y > H - 50) break;
                    pdf.text(wl, 50, y);
                    y += idx === 0 ? 28 : 19;
                }
                y += 8;
            });

            pdf.setFontSize(9);
            pdf.setTextColor(148, 163, 184);
            pdf.text(`Slide ${i + 1} of ${slideFiles.length}`, W - 100, H - 20);
        }
        return { blob: pdf.output('blob'), filename: `${baseName(file.name)}.pdf`, meta: `${slideFiles.length} slides converted to PDF` };
    }

    // ---- 9. EXCEL TO PDF (.xlsx / .xls / .csv) ----
    async function excelToPDF(file, opts, onProgress) {
        const XLSX = await ensureXLSX();
        onProgress?.('Reading spreadsheet...', 25);
        const bytes = await readAsArrayBuffer(file);
        const wb = XLSX.read(bytes, { type: 'array' });
        const htmlParts = wb.SheetNames.map(sheetName => {
            const ws = wb.Sheets[sheetName];
            const tableHtml = XLSX.utils.sheet_to_html(ws);
            return `<h2 style="font-size:15px;font-weight:700;color:#0284c7;margin:16px 0 8px;">${sheetName}</h2>${tableHtml}`;
        }).join('');
        const css = `<style>table{width:100%;border-collapse:collapse;font-size:10px;margin-bottom:16px;}td,th{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;word-break:break-word;}tr:nth-child(even){background:#f8fafc;}</style>`;
        const { blob, pages } = await htmlElementToPdfBlob(css + htmlParts, { orientation: 'l', widthPx: '1050px' }, onProgress);
        return { blob, filename: `${baseName(file.name)}.pdf`, meta: `${wb.SheetNames.length} sheet(s) → ${pages} PDF page(s)` };
    }

    // ---- 10. EDIT PDF (annotations overlay flattened onto page) ----
    async function editPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes);
        const outDoc = await PDFDocument.create();
        const overlays = opts.overlays || {}; // { [pageNum]: dataUrl }

        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Saving edited page ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, 1.8);
            if (overlays[p]) {
                const ctx = canvas.getContext('2d');
                await new Promise(resolve => {
                    const img = new Image();
                    img.onload = () => {
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                        resolve();
                    };
                    img.onerror = resolve;
                    img.src = overlays[p];
                });
            }
            const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.9)).then(r => r.arrayBuffer());
            const embedded = await outDoc.embedJpg(jpgBytes);
            const page = outDoc.addPage([widthPt, heightPt]);
            page.drawImage(embedded, { x: 0, y: 0, width: widthPt, height: heightPt });
        }
        const out = await outDoc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-edited.pdf`, meta: `Edited ${pdfDoc.numPages} page(s)` };
    }

    // ---- 11. PDF TO JPG ----
    async function pdfToJPG(file, opts, onProgress) {
        const JSZip = await ensureJSZip();
        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes);
        const scale = parseFloat(opts.scale) || 2.0;
        const quality = parseFloat(opts.quality) || 0.92;
        const stem = baseName(file.name);

        if (pdfDoc.numPages === 1) {
            onProgress?.('Rendering page 1...', 75);
            const { canvas } = await renderPdfPageToCanvas(pdfDoc, 1, scale);
            const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', quality));
            return { blob, filename: `${stem}-page-1.jpg`, meta: `1 JPG image (${canvas.width}×${canvas.height}px)` };
        }

        const zip = new JSZip();
        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Rendering JPG ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas } = await renderPdfPageToCanvas(pdfDoc, p, scale);
            const dataUrl = canvas.toDataURL('image/jpeg', quality);
            zip.file(`${stem}-page-${String(p).padStart(2, '0')}.jpg`, dataUrl.split(',')[1], { base64: true });
        }
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        return { blob: zipBlob, filename: `${stem}-jpg.zip`, meta: `${pdfDoc.numPages} JPG images packed in ZIP` };
    }

    // ---- 12. JPG TO PDF (uses pdf-lib with pure-JS zero-CDN fallback!) ----
    async function imagesToPDF(files, opts, onProgress) {
        const pageSize = opts.pageSize || 'a4';
        const orientation = opts.orientation || 'portrait';
        const margin = parseFloat(opts.margin ?? 20);
        const filterMode = opts.filter || 'none';
        const prepared = [];

        for (let i = 0; i < files.length; i++) {
            onProgress?.(`Preparing image ${i + 1}/${files.length}...`, ((i + 1) / files.length) * 80);
            const url = await blobToDataUrl(files[i]);
            const imgEl = await new Promise((resolve, reject) => {
                const im = new Image();
                im.onload = () => resolve(im);
                im.onerror = () => reject(new Error(`Could not decode image: ${files[i].name}`));
                im.src = url;
            });

            const canvas = document.createElement('canvas');
            canvas.width = imgEl.naturalWidth || imgEl.width;
            canvas.height = imgEl.naturalHeight || imgEl.height;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(imgEl, 0, 0);
            if (filterMode !== 'none') applyCanvasFilter(canvas, filterMode);

            const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
            const base64 = dataUrl.split(',')[1];
            const binary = atob(base64);
            const jpgBytes = new Uint8Array(binary.length);
            for (let b = 0; b < binary.length; b++) jpgBytes[b] = binary.charCodeAt(b);

            let pw = 595.28, ph = 841.89; // A4
            if (pageSize === 'letter') { pw = 612; ph = 792; }
            if (pageSize === 'fit') { pw = canvas.width + margin * 2; ph = canvas.height + margin * 2; }
            else if (orientation === 'landscape') { [pw, ph] = [ph, pw]; }

            const availW = Math.max(10, pw - margin * 2);
            const availH = Math.max(10, ph - margin * 2);
            const ratio = Math.min(availW / canvas.width, availH / canvas.height);
            const dw = canvas.width * ratio;
            const dh = canvas.height * ratio;

            prepared.push({
                imgW: canvas.width,
                imgH: canvas.height,
                jpgBytes,
                pageW: pw,
                pageH: ph,
                drawW: dw,
                drawH: dh,
                drawX: (pw - dw) / 2,
                drawY: (ph - dh) / 2
            });
        }

        onProgress?.('Building PDF document...', 92);
        try {
            const { PDFDocument } = await ensurePDFLib();
            const doc = await PDFDocument.create();
            for (const p of prepared) {
                const img = await doc.embedJpg(p.jpgBytes);
                const page = doc.addPage([p.pageW, p.pageH]);
                page.drawImage(img, { x: p.drawX, y: p.drawY, width: p.drawW, height: p.drawH });
            }
            const out = await doc.save();
            return { blob: new Blob([out], { type: 'application/pdf' }), filename: opts.outputName || 'images-diplomacampus.pdf', meta: `${files.length} image(s) converted to PDF` };
        } catch (_) {
            // Zero-dependency offline fallback
            const blob = buildPdfFromJpegsPureJS(prepared);
            return { blob, filename: opts.outputName || 'images-diplomacampus.pdf', meta: `${files.length} image(s) converted to PDF (built-in offline engine)` };
        }
    }

    // ---- 13. SIGN PDF ----
    async function signPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        if (!opts.signatureDataUrl) throw new Error('Please draw, type, or upload a signature first.');
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const total = doc.getPageCount();
        const sigBytes = await fetch(opts.signatureDataUrl).then(r => r.arrayBuffer());
        const sigImg = await doc.embedPng(sigBytes);

        const targetPages = opts.applyAll ? Array.from({ length: total }, (_, i) => i + 1) : [Math.min(Math.max(1, parseInt(opts.pageNum, 10) || total), total)];
        const sigW = parseFloat(opts.sigWidth) || 140;
        const sigH = (sigImg.height / sigImg.width) * sigW;
        const pos = opts.position || 'bottom-right';

        for (const pNum of targetPages) {
            onProgress?.(`Signing page ${pNum}...`, 60);
            const page = doc.getPage(pNum - 1);
            const { width, height } = page.getSize();
            const pad = 36;
            let x = width - sigW - pad, y = pad;
            if (pos === 'bottom-left') { x = pad; y = pad; }
            else if (pos === 'bottom-center') { x = (width - sigW) / 2; y = pad; }
            else if (pos === 'top-right') { x = width - sigW - pad; y = height - sigH - pad; }
            else if (pos === 'center') { x = (width - sigW) / 2; y = (height - sigH) / 2; }
            page.drawImage(sigImg, { x, y, width: sigW, height: sigH });
        }
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-signed.pdf`, meta: `Signature placed on ${targetPages.length} page(s)` };
    }

    // ---- 14. WATERMARK ----
    async function watermarkPDF(file, opts, onProgress) {
        const { PDFDocument, StandardFonts, rgb, degrees } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const text = (opts.text || 'DIPLOMA CAMPUS').trim();
        const fontSize = parseFloat(opts.fontSize) || 44;
        const opacity = Math.min(1, Math.max(0.05, parseFloat(opts.opacity ?? 0.25)));
        const angle = parseFloat(opts.angle ?? -35);
        const c = hexToRgb01(opts.color || '#0284c7');
        const position = opts.position || 'diagonal';
        const pages = doc.getPages();

        pages.forEach((page, idx) => {
            onProgress?.(`Watermarking page ${idx + 1}/${pages.length}...`, ((idx + 1) / pages.length) * 90);
            const { width, height } = page.getSize();
            const textW = font.widthOfTextAtSize(text, fontSize);
            if (position === 'tile') {
                for (let y = 60; y < height; y += 170) {
                    for (let x = 20; x < width; x += 220) {
                        page.drawText(text, { x, y, size: Math.min(fontSize, 26), font, color: rgb(c.r, c.g, c.b), opacity, rotate: degrees(angle) });
                    }
                }
            } else if (position === 'top') {
                page.drawText(text, { x: (width - textW) / 2, y: height - 55, size: fontSize, font, color: rgb(c.r, c.g, c.b), opacity });
            } else if (position === 'bottom') {
                page.drawText(text, { x: (width - textW) / 2, y: 35, size: fontSize, font, color: rgb(c.r, c.g, c.b), opacity });
            } else {
                page.drawText(text, { x: width / 2 - textW / 3, y: height / 2, size: fontSize, font, color: rgb(c.r, c.g, c.b), opacity, rotate: degrees(angle) });
            }
        });
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-watermarked.pdf`, meta: `Watermark applied to ${pages.length} page(s)` };
    }

    // ---- 15. ROTATE PDF ----
    async function rotatePDF(file, opts, onProgress) {
        const { PDFDocument, degrees } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const angle = parseInt(opts.angle, 10) || 90;
        const total = doc.getPageCount();
        const targetPages = parsePageRanges(opts.ranges, total);

        targetPages.forEach(pNum => {
            const page = doc.getPage(pNum - 1);
            const current = page.getRotation().angle || 0;
            page.setRotation(degrees((current + angle) % 360));
        });
        onProgress?.('Rotation complete!', 100);
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-rotated.pdf`, meta: `Rotated ${targetPages.length} page(s) by ${angle}°` };
    }

    // ---- 16. HTML TO PDF ----
    async function htmlToPDF(file, opts, onProgress) {
        let htmlContent = opts.html || '';
        if (file && !htmlContent.trim()) {
            htmlContent = await file.text();
        }
        if (!htmlContent.trim()) throw new Error('Please paste HTML or upload an HTML/TXT file.');
        // Strip scripts for safety when rendering user HTML offscreen
        const safeHtml = htmlContent.replace(/<script[\s\S]*?<\/script>/gi, '');
        const { blob, pages } = await htmlElementToPdfBlob(safeHtml, { orientation: opts.orientation || 'p' }, onProgress);
        return { blob, filename: `${baseName(file?.name || 'webpage')}.pdf`, meta: `${pages} PDF page(s) generated from HTML` };
    }

    // ---- 17. UNLOCK PDF ----
    async function unlockPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const password = opts.password || '';
        if (!password) throw new Error('Please enter the current PDF password to unlock it.');
        onProgress?.('Decrypting PDF with provided password...', 30);
        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes, password);
        const outDoc = await PDFDocument.create();
        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Rebuilding page ${p}/${pdfDoc.numPages}...`, 30 + (p / pdfDoc.numPages) * 65);
            const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, 2.0);
            const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.92)).then(r => r.arrayBuffer());
            const img = await outDoc.embedJpg(jpgBytes);
            const page = outDoc.addPage([widthPt, heightPt]);
            page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
        }
        const out = await outDoc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-unlocked.pdf`, meta: `Unlocked ${pdfDoc.numPages} page(s)` };
    }

    // ---- 18. PROTECT PDF (real password encryption via jsPDF) ----
    async function protectPDF(file, opts, onProgress) {
        const jsPDF = await ensureJsPDF();
        const userPassword = (opts.password || '').trim();
        if (!userPassword) throw new Error('Please enter a password to protect this PDF.');
        const ownerPassword = (opts.ownerPassword || userPassword + '_owner').trim();

        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes);
        const firstVp = await (await pdfDoc.getPage(1)).getViewport({ scale: 1 });
        const pdf = new jsPDF({
            orientation: firstVp.width > firstVp.height ? 'l' : 'p',
            unit: 'pt',
            format: [firstVp.width, firstVp.height],
            encryption: {
                userPassword,
                ownerPassword,
                userPermissions: opts.allowPrint ? ['print'] : []
            }
        });

        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Encrypting page ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, 1.7);
            if (p > 1) pdf.addPage([widthPt, heightPt], widthPt > heightPt ? 'l' : 'p');
            pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, widthPt, heightPt);
        }
        return { blob: pdf.output('blob'), filename: `${baseName(file.name)}-protected.pdf`, meta: `Password-encrypted ${pdfDoc.numPages} page(s)` };
    }

    // ---- 19. ORGANIZE PDF ----
    async function organizePDF(file, opts, onProgress) {
        const { PDFDocument, degrees } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const plan = opts.pagePlan || src.getPageIndices().map(i => ({ index: i, rotate: 0 }));
        if (!plan.length) throw new Error('At least 1 page must remain in the organized PDF.');

        const outDoc = await PDFDocument.create();
        for (let i = 0; i < plan.length; i++) {
            onProgress?.(`Arranging page ${i + 1}/${plan.length}...`, ((i + 1) / plan.length) * 90);
            const [copied] = await outDoc.copyPages(src, [plan[i].index]);
            if (plan[i].rotate) {
                const cur = copied.getRotation().angle || 0;
                copied.setRotation(degrees((cur + plan[i].rotate) % 360));
            }
            outDoc.addPage(copied);
        }
        const out = await outDoc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-organized.pdf`, meta: `${plan.length} page(s) organized` };
    }

    // ---- 20. PDF TO PDF/A ----
    async function pdfToPDFA(file, opts, onProgress) {
        const { PDFDocument, PDFName, PDFString } = await ensurePDFLib();
        onProgress?.('Embedding PDF/A-1b archive metadata...', 40);
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const title = opts.title || baseName(file.name);
        const author = opts.author || 'Diploma Campus PDF Suite';
        doc.setTitle(title);
        doc.setAuthor(author);
        doc.setCreator('Diploma Campus PDF/A Converter');
        doc.setProducer('Diploma Campus (pdf-lib)');
        doc.setCreationDate(new Date());
        doc.setModificationDate(new Date());

        const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <pdfaid:part>1</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title.replace(/[<>&]/g, '')}</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>${author.replace(/[<>&]/g, '')}</rdf:li></rdf:Seq></dc:creator>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
        const metaStream = doc.context.flateStream(xmp, {
            Type: PDFName.of('Metadata'),
            Subtype: PDFName.of('XML')
        });
        doc.catalog.set(PDFName.of('Metadata'), doc.context.register(metaStream));
        doc.catalog.set(PDFName.of('MarkInfo'), doc.context.obj({ Marked: true }));

        onProgress?.('Finalizing archive PDF...', 90);
        const out = await doc.save({ useObjectStreams: false });
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-pdfa.pdf`, meta: `PDF/A-1b XMP metadata embedded (${doc.getPageCount()} pages)` };
    }

    // ---- 21. REPAIR PDF ----
    async function repairPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        onProgress?.('Attempting structural XRef repair...', 30);
        try {
            const src = await PDFDocument.load(bytes, { ignoreEncryption: true, throwOnInvalidObject: false });
            const outDoc = await PDFDocument.create();
            const copied = await outDoc.copyPages(src, src.getPageIndices());
            copied.forEach(p => outDoc.addPage(p));
            const out = await outDoc.save({ useObjectStreams: false });
            return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-repaired.pdf`, meta: `Rebuilt clean XRef table (${outDoc.getPageCount()} pages)` };
        } catch (err) {
            onProgress?.('Structural load failed, reconstructing pages visually...', 50);
            const pdfDoc = await openPdfWithPdfjs(bytes);
            const outDoc = await PDFDocument.create();
            for (let p = 1; p <= pdfDoc.numPages; p++) {
                onProgress?.(`Recovering page ${p}/${pdfDoc.numPages}...`, 50 + (p / pdfDoc.numPages) * 45);
                const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, 1.8);
                const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.9)).then(r => r.arrayBuffer());
                const img = await outDoc.embedJpg(jpgBytes);
                const page = outDoc.addPage([widthPt, heightPt]);
                page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
            }
            const out = await outDoc.save();
            return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-repaired.pdf`, meta: `Visually recovered ${pdfDoc.numPages} page(s)` };
        }
    }

    // ---- 22. PAGE NUMBERS ----
    async function addPageNumbers(file, opts, onProgress) {
        const { PDFDocument, StandardFonts, rgb } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const pages = doc.getPages();
        const format = opts.format || 'n_of_total';
        const position = opts.position || 'bottom-center';
        const startNum = parseInt(opts.startNum, 10) || 1;
        const fontSize = parseFloat(opts.fontSize) || 11;
        const margin = parseFloat(opts.margin) || 24;
        const c = hexToRgb01(opts.color || '#334155');
        const total = pages.length + startNum - 1;

        pages.forEach((page, idx) => {
            onProgress?.(`Numbering page ${idx + 1}/${pages.length}...`, ((idx + 1) / pages.length) * 90);
            const num = startNum + idx;
            const label = format === 'simple' ? `${num}` : format === 'slash' ? `${num} / ${total}` : `Page ${num} of ${total}`;
            const { width, height } = page.getSize();
            const tw = font.widthOfTextAtSize(label, fontSize);
            let x = (width - tw) / 2, y = margin;
            if (position === 'bottom-right') { x = width - tw - margin; y = margin; }
            else if (position === 'bottom-left') { x = margin; y = margin; }
            else if (position === 'top-center') { x = (width - tw) / 2; y = height - margin - fontSize; }
            else if (position === 'top-right') { x = width - tw - margin; y = height - margin - fontSize; }
            else if (position === 'top-left') { x = margin; y = height - margin - fontSize; }
            page.drawText(label, { x, y, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
        });
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-numbered.pdf`, meta: `Added numbers to ${pages.length} page(s)` };
    }

    // ---- 23. SCAN TO PDF (reuses imagesToPDF with document enhancement filters) ----
    async function scanToPDF(files, opts, onProgress) {
        return imagesToPDF(files, {
            pageSize: opts.pageSize || 'a4',
            orientation: opts.orientation || 'portrait',
            margin: 12,
            filter: opts.filter || 'enhance',
            outputName: 'scanned-diplomacampus.pdf'
        }, onProgress);
    }

    // ---- 24. OCR PDF ----
    async function ocrPDF(file, opts, onProgress) {
        const Tesseract = await ensureTesseract();
        const lang = opts.lang || 'eng';
        const isImage = file.type.startsWith('image/');
        const fullTextParts = [];

        if (isImage) {
            onProgress?.('Running OCR on image...', 35);
            const res = await Tesseract.recognize(file, lang, {
                logger: m => { if (m.status === 'recognizing text') onProgress?.(`OCR: ${Math.round(m.progress * 100)}%`, 30 + m.progress * 65); }
            });
            fullTextParts.push(res.data.text);
        } else {
            const bytes = await readAsArrayBuffer(file);
            const pdfDoc = await openPdfWithPdfjs(bytes);
            const maxPages = Math.min(pdfDoc.numPages, parseInt(opts.maxPages, 10) || 10);
            for (let p = 1; p <= maxPages; p++) {
                onProgress?.(`OCR scanning page ${p}/${maxPages}...`, ((p - 1) / maxPages) * 90);
                const { canvas } = await renderPdfPageToCanvas(pdfDoc, p, 2.0, 'grayscale');
                const res = await Tesseract.recognize(canvas, lang);
                fullTextParts.push(`--- Page ${p} ---\n${res.data.text.trim()}`);
            }
        }
        const text = fullTextParts.join('\n\n').trim();
        return {
            blob: new Blob([text], { type: 'text/plain;charset=utf-8' }),
            filename: `${baseName(file.name)}-ocr.txt`,
            textPreview: text,
            meta: `${text.split(/\s+/).filter(Boolean).length} words recognized`
        };
    }

    // ---- 25. COMPARE PDF ----
    async function comparePDFs(files, opts, onProgress) {
        if (files.length < 2) throw new Error('Please upload 2 PDF files to compare.');
        const pageNum = Math.max(1, parseInt(opts.pageNum, 10) || 1);
        onProgress?.('Rendering both PDFs for visual diff...', 30);
        const bytesA = await readAsArrayBuffer(files[0]);
        const bytesB = await readAsArrayBuffer(files[1]);
        const [docA, docB] = await Promise.all([openPdfWithPdfjs(bytesA), openPdfWithPdfjs(bytesB)]);
        const pA = Math.min(pageNum, docA.numPages);
        const pB = Math.min(pageNum, docB.numPages);
        const [{ canvas: cA }, { canvas: cB }] = await Promise.all([
            renderPdfPageToCanvas(docA, pA, 1.25),
            renderPdfPageToCanvas(docB, pB, 1.25)
        ]);

        const w = Math.max(cA.width, cB.width);
        const h = Math.max(cA.height, cB.height);
        const diffCanvas = document.createElement('canvas');
        diffCanvas.width = w;
        diffCanvas.height = h;
        const dctx = diffCanvas.getContext('2d');
        dctx.fillStyle = '#ffffff';
        dctx.fillRect(0, 0, w, h);

        const bufA = document.createElement('canvas'); bufA.width = w; bufA.height = h;
        const bufB = document.createElement('canvas'); bufB.width = w; bufB.height = h;
        bufA.getContext('2d').drawImage(cA, 0, 0);
        bufB.getContext('2d').drawImage(cB, 0, 0);
        const imgA = bufA.getContext('2d').getImageData(0, 0, w, h);
        const imgB = bufB.getContext('2d').getImageData(0, 0, w, h);
        const outImg = dctx.createImageData(w, h);
        let diffPixels = 0;

        for (let i = 0; i < imgA.data.length; i += 4) {
            const delta = Math.abs(imgA.data[i] - imgB.data[i]) + Math.abs(imgA.data[i + 1] - imgB.data[i + 1]) + Math.abs(imgA.data[i + 2] - imgB.data[i + 2]);
            if (delta > 35) {
                diffPixels++;
                outImg.data[i] = 225; outImg.data[i + 1] = 29; outImg.data[i + 2] = 72; outImg.data[i + 3] = 255;
            } else {
                const gray = 0.299 * imgA.data[i] + 0.587 * imgA.data[i + 1] + 0.114 * imgA.data[i + 2];
                const soft = Math.min(255, gray + 90);
                outImg.data[i] = outImg.data[i + 1] = outImg.data[i + 2] = soft;
                outImg.data[i + 3] = 255;
            }
        }
        dctx.putImageData(outImg, 0, 0);
        const diffPct = ((diffPixels / (w * h)) * 100).toFixed(2);
        const blob = await new Promise(r => diffCanvas.toBlob(r, 'image/png'));

        // Text diff summary
        onProgress?.('Comparing extracted text...', 80);
        const [txtA, txtB] = await Promise.all([extractPagesTextItems(bytesA), extractPagesTextItems(bytesB)]);
        const linesA = new Set((txtA[pA - 1]?.lines || []).map(l => l.text));
        const linesB = new Set((txtB[pB - 1]?.lines || []).map(l => l.text));
        const removed = [...linesA].filter(l => !linesB.has(l)).slice(0, 20);
        const added = [...linesB].filter(l => !linesA.has(l)).slice(0, 20);
        const textPreview = `Page ${pageNum} Visual Difference: ${diffPct}% of pixels changed\nPages: Doc A (${docA.numPages}) vs Doc B (${docB.numPages})\n\n--- Removed / Only in Doc A ---\n${removed.join('\n') || '(none)'}\n\n+++ Added / Only in Doc B +++\n${added.join('\n') || '(none)'}`;

        return { blob, filename: 'pdf-comparison-diff.png', textPreview, diffDataUrl: diffCanvas.toDataURL('image/png'), meta: `${diffPct}% visual difference on page ${pageNum}` };
    }

    // ---- 26. REDACT PDF (permanent rasterized redaction) ----
    async function redactPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const pdfDoc = await openPdfWithPdfjs(bytes);
        const outDoc = await PDFDocument.create();
        const boxesByPage = opts.boxesByPage || {}; // { [pageNum]: [{x,y,w,h} normalized 0..1] }

        for (let p = 1; p <= pdfDoc.numPages; p++) {
            onProgress?.(`Permanently redacting page ${p}/${pdfDoc.numPages}...`, (p / pdfDoc.numPages) * 90);
            const { canvas, widthPt, heightPt } = await renderPdfPageToCanvas(pdfDoc, p, 1.8);
            const boxes = boxesByPage[p] || [];
            if (boxes.length) {
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#000000';
                for (const b of boxes) {
                    ctx.fillRect(b.x * canvas.width, b.y * canvas.height, b.w * canvas.width, b.h * canvas.height);
                }
            }
            const jpgBytes = await fetch(canvas.toDataURL('image/jpeg', 0.9)).then(r => r.arrayBuffer());
            const img = await outDoc.embedJpg(jpgBytes);
            const page = outDoc.addPage([widthPt, heightPt]);
            page.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt });
        }
        const totalBoxes = Object.values(boxesByPage).reduce((s, arr) => s + arr.length, 0);
        const out = await outDoc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-redacted.pdf`, meta: `${totalBoxes} area(s) permanently redacted & flattened` };
    }

    // ---- 27. CROP PDF ----
    async function cropPDF(file, opts, onProgress) {
        const { PDFDocument } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const topPct = Math.min(40, Math.max(0, parseFloat(opts.top ?? 5))) / 100;
        const rightPct = Math.min(40, Math.max(0, parseFloat(opts.right ?? 5))) / 100;
        const bottomPct = Math.min(40, Math.max(0, parseFloat(opts.bottom ?? 5))) / 100;
        const leftPct = Math.min(40, Math.max(0, parseFloat(opts.left ?? 5))) / 100;
        const total = doc.getPageCount();
        const targetPages = opts.ranges ? parsePageRanges(opts.ranges, total) : Array.from({ length: total }, (_, i) => i + 1);

        targetPages.forEach(pNum => {
            const page = doc.getPage(pNum - 1);
            const { width, height } = page.getSize();
            const x = width * leftPct;
            const y = height * bottomPct;
            const cw = Math.max(50, width * (1 - leftPct - rightPct));
            const ch = Math.max(50, height * (1 - topPct - bottomPct));
            page.setCropBox(x, y, cw, ch);
            page.setMediaBox(x, y, cw, ch);
        });
        onProgress?.('Crop applied!', 100);
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-cropped.pdf`, meta: `Cropped ${targetPages.length} page(s)` };
    }

    // ---- 28. PDF FORMS ----
    async function editPDFForms(file, opts, onProgress) {
        const { PDFDocument, rgb } = await ensurePDFLib();
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const form = doc.getForm();

        // Update existing fields
        if (opts.fieldValues) {
            for (const [name, value] of Object.entries(opts.fieldValues)) {
                try {
                    const field = form.getField(name);
                    if (field.setText && typeof value === 'string') field.setText(value);
                    else if (field.check && value === true) field.check();
                    else if (field.uncheck && value === false) field.uncheck();
                    else if (field.select && typeof value === 'string') field.select(value);
                } catch (_) {}
            }
        }
        // Optionally add a new fillable field
        if (opts.newFieldLabel && opts.newFieldLabel.trim()) {
            const pIdx = Math.min(Math.max(0, (parseInt(opts.newFieldPage, 10) || 1) - 1), doc.getPageCount() - 1);
            const page = doc.getPage(pIdx);
            const { height } = page.getSize();
            const safeName = opts.newFieldLabel.trim();
            if (opts.newFieldType === 'checkbox') {
                const cb = form.createCheckBox(safeName);
                cb.addToPage(page, { x: parseFloat(opts.newFieldX) || 50, y: Math.max(20, height - (parseFloat(opts.newFieldY) || 100)), width: 18, height: 18 });
            } else {
                const tf = form.createTextField(safeName);
                tf.setText(opts.newFieldDefault || '');
                tf.addToPage(page, {
                    x: parseFloat(opts.newFieldX) || 50,
                    y: Math.max(20, height - (parseFloat(opts.newFieldY) || 100)),
                    width: 220,
                    height: 24,
                    borderColor: rgb(0.01, 0.52, 0.78),
                    backgroundColor: rgb(0.96, 0.98, 1)
                });
            }
        }
        if (opts.flatten) form.flatten();
        onProgress?.('Saving PDF form...', 90);
        const out = await doc.save();
        return { blob: new Blob([out], { type: 'application/pdf' }), filename: `${baseName(file.name)}-form.pdf`, meta: opts.flatten ? 'Form filled & flattened' : 'Interactive form saved' };
    }

    // ---- 29. AI SUMMARIZER (Smart client-side extractive NLP) ----
    const STOP_WORDS = new Set(['the','is','at','which','on','and','a','an','of','to','in','for','with','as','by','that','this','it','from','or','be','are','was','were','has','have','had','not','but','can','will','may','also','their','they','we','you','your','our','more','than','into','such','its','been','being','would','could','should','about','these','those','there','when','where','what','how','all','any','each','other','some','only','over','after','before','between','under','during','page']);

    async function summarizePDF(file, opts, onProgress) {
        onProgress?.('Extracting PDF text for analysis...', 30);
        const bytes = await readAsArrayBuffer(file);
        const pages = await extractPagesTextItems(bytes);
        const fullText = pages.map(p => p.text).join(' ').replace(/\s+/g, ' ').trim();
        if (!fullText) throw new Error('No readable text found in this PDF. Try OCR PDF first for scanned documents.');

        onProgress?.('Scoring sentences & extracting key topics...', 70);
        const sentences = fullText.match(/[^.!?]+[.!?]+/g) || [fullText];
        const freq = new Map();
        const words = fullText.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) || [];
        for (const w of words) {
            if (!STOP_WORDS.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
        }
        const topKeywords = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w]) => w);

        const scored = sentences.map((s, idx) => {
            const sWords = s.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) || [];
            const valid = sWords.filter(w => !STOP_WORDS.has(w));
            const score = valid.length ? valid.reduce((sum, w) => sum + (freq.get(w) || 0), 0) / Math.sqrt(valid.length) : 0;
            // Slight boost for opening sentences
            return { idx, text: s.trim(), score: score * (idx < 3 ? 1.2 : 1) };
        }).filter(s => s.text.length > 35 && s.text.length < 360);

        const count = opts.length === 'short' ? 4 : opts.length === 'detailed' ? 12 : 7;
        const selected = scored.sort((a, b) => b.score - a.score).slice(0, Math.min(count, scored.length)).sort((a, b) => a.idx - b.idx);
        const readMins = Math.max(1, Math.round(words.length / 220));

        const summary = [
            `DOCUMENT SUMMARY: ${file.name}`,
            `Pages: ${pages.length} | Words: ${words.length} | Est. Reading Time: ~${readMins} min`,
            `Key Topics: ${topKeywords.join(', ')}`,
            '',
            'KEY TAKEAWAYS:',
            ...selected.map((s, i) => `${i + 1}. ${s.text}`)
        ].join('\n');

        return {
            blob: new Blob([summary], { type: 'text/plain;charset=utf-8' }),
            filename: `${baseName(file.name)}-summary.txt`,
            textPreview: summary,
            meta: `${selected.length} key points extracted from ${words.length} words`
        };
    }

    // ---- 30. TRANSLATE PDF (MyMemory free CORS API with chunking) ----
    async function translatePDF(file, opts, onProgress) {
        onProgress?.('Extracting text from PDF...', 15);
        const bytes = await readAsArrayBuffer(file);
        const pages = await extractPagesTextItems(bytes);
        const rawText = pages.map(p => p.text).join('\n').replace(/\s+/g, ' ').trim();
        if (!rawText) throw new Error('No selectable text found in this PDF. Run OCR PDF first.');

        const srcLang = opts.srcLang || 'en';
        const tgtLang = opts.tgtLang || 'hi';
        const maxChars = 4000;
        const textToTranslate = rawText.slice(0, maxChars);
        const chunks = [];
        for (let i = 0; i < textToTranslate.length; i += 450) {
            chunks.push(textToTranslate.slice(i, i + 450));
        }

        const translatedParts = [];
        for (let i = 0; i < chunks.length; i++) {
            onProgress?.(`Translating chunk ${i + 1}/${chunks.length}...`, 20 + ((i + 1) / chunks.length) * 75);
            const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunks[i])}&langpair=${encodeURIComponent(srcLang)}|${encodeURIComponent(tgtLang)}`;
            const res = await fetch(url);
            if (!res.ok) throw new Error('Translation service unavailable right now. Please try again shortly.');
            const data = await res.json();
            translatedParts.push(data?.responseData?.translatedText || chunks[i]);
        }

        const resultText = translatedParts.join(' ') + (rawText.length > maxChars ? '\n\n[Note: Translated first 4,000 characters in browser free mode.]' : '');
        return {
            blob: new Blob([resultText], { type: 'text/plain;charset=utf-8' }),
            filename: `${baseName(file.name)}-${tgtLang}.txt`,
            textPreview: resultText,
            meta: `Translated ${srcLang.toUpperCase()} → ${tgtLang.toUpperCase()} (${chunks.length} segment(s))`
        };
    }

    // ---- 31. PDF TO MARKDOWN ----
    async function pdfToMarkdown(file, opts, onProgress) {
        onProgress?.('Converting PDF structure to Markdown...', 35);
        const bytes = await readAsArrayBuffer(file);
        const pages = await extractPagesTextItems(bytes);
        const mdParts = pages.map(page => {
            const avgFont = page.lines.length ? page.lines.reduce((s, l) => s + l.maxFont, 0) / page.lines.length : 12;
            const out = page.lines.map(l => {
                const t = l.text;
                if (l.maxFont >= avgFont * 1.45) return `# ${t}`;
                if (l.maxFont >= avgFont * 1.2) return `## ${t}`;
                if (/^[•\-*▪◦]\s*/.test(t)) return `- ${t.replace(/^[•\-*▪◦]\s*/, '')}`;
                if (/^\d+[.)]\s+/.test(t)) return t;
                return t;
            }).join('\n\n');
            return `<!-- Page ${page.pageNum} -->\n\n${out}`;
        });
        const md = mdParts.join('\n\n---\n\n');
        return {
            blob: new Blob([md], { type: 'text/markdown;charset=utf-8' }),
            filename: `${baseName(file.name)}.md`,
            textPreview: md,
            meta: `${pages.length} page(s) converted to Markdown`
        };
    }

    // ---- WORKFLOW RUNNER ----
    async function runWorkflow(file, steps, onProgress) {
        if (!steps || !steps.length) throw new Error('Add at least one step to your workflow.');
        let currentBlob = file;
        let currentName = file.name;
        const summaryLog = [];

        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            const pctStart = (i / steps.length) * 100;
            onProgress?.(`Step ${i + 1}/${steps.length}: ${step.toolId}...`, pctStart);
            const wrappedFile = new File([currentBlob], currentName, { type: 'application/pdf' });
            const res = await runTool(step.toolId, [wrappedFile], step.opts || {}, (msg) => {
                onProgress?.(`Step ${i + 1}/${steps.length}: ${msg}`, pctStart + (1 / steps.length) * 50);
            });
            currentBlob = res.blob;
            currentName = res.filename;
            summaryLog.push(`${i + 1}. ${step.toolId} (${res.meta})`);
        }
        onProgress?.('Workflow completed!', 100);
        return {
            blob: currentBlob,
            filename: currentName,
            textPreview: `Workflow Pipeline Results:\n${summaryLog.join('\n')}`,
            meta: `${steps.length} step(s) executed`
        };
    }

    // ---- DISPATCHER ----
    async function runTool(toolId, files, opts, onProgress) {
        switch (toolId) {
            case 'merge-pdf': return mergePDFs(files, onProgress);
            case 'split-pdf': return splitPDF(files[0], opts, onProgress);
            case 'compress-pdf': return compressPDF(files[0], opts, onProgress);
            case 'pdf-to-word': return pdfToWord(files[0], opts, onProgress);
            case 'pdf-to-ppt': return pdfToPPT(files[0], opts, onProgress);
            case 'pdf-to-excel': return pdfToExcel(files[0], opts, onProgress);
            case 'word-to-pdf': return wordToPDF(files[0], opts, onProgress);
            case 'ppt-to-pdf': return pptToPDF(files[0], opts, onProgress);
            case 'excel-to-pdf': return excelToPDF(files[0], opts, onProgress);
            case 'edit-pdf': return editPDF(files[0], opts, onProgress);
            case 'pdf-to-jpg': return pdfToJPG(files[0], opts, onProgress);
            case 'jpg-to-pdf': return imagesToPDF(files, opts, onProgress);
            case 'sign-pdf': return signPDF(files[0], opts, onProgress);
            case 'watermark': return watermarkPDF(files[0], opts, onProgress);
            case 'rotate-pdf': return rotatePDF(files[0], opts, onProgress);
            case 'html-to-pdf': return htmlToPDF(files[0], opts, onProgress);
            case 'unlock-pdf': return unlockPDF(files[0], opts, onProgress);
            case 'protect-pdf': return protectPDF(files[0], opts, onProgress);
            case 'organize-pdf': return organizePDF(files[0], opts, onProgress);
            case 'pdf-to-pdfa': return pdfToPDFA(files[0], opts, onProgress);
            case 'repair-pdf': return repairPDF(files[0], opts, onProgress);
            case 'page-numbers': return addPageNumbers(files[0], opts, onProgress);
            case 'scan-to-pdf': return scanToPDF(files, opts, onProgress);
            case 'ocr-pdf': return ocrPDF(files[0], opts, onProgress);
            case 'compare-pdf': return comparePDFs(files, opts, onProgress);
            case 'redact-pdf': return redactPDF(files[0], opts, onProgress);
            case 'crop-pdf': return cropPDF(files[0], opts, onProgress);
            case 'pdf-forms': return editPDFForms(files[0], opts, onProgress);
            case 'ai-summarizer': return summarizePDF(files[0], opts, onProgress);
            case 'translate-pdf': return translatePDF(files[0], opts, onProgress);
            case 'pdf-to-markdown': return pdfToMarkdown(files[0], opts, onProgress);
            default: throw new Error(`Unknown tool: ${toolId}`);
        }
    }

    // Export public API
    window.DC_PDF_ENGINE = {
        runTool,
        runWorkflow,
        triggerDownload,
        formatBytes,
        ensurePDFLib,
        ensurePDFJS,
        openPdfWithPdfjs,
        renderPdfPageToCanvas,
        readAsArrayBuffer
    };
})();
