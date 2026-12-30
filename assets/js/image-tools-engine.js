// Diploma Campus Image Suite - 100% Browser-Native Canvas Engine
(function () {
    const CDN = {
        jszip: [
            'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
            'https://unpkg.com/jszip@3.10.1/dist/jszip.min.js',
            'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
        ],
        html2canvas: [
            'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
            'https://unpkg.com/html2canvas@1.4.1/dist/html2canvas.min.js',
            'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'
        ]
    };

    const loaded = new Map();
    function loadOne(url) {
        if (loaded.has(url)) return loaded.get(url);
        const p = new Promise((resolve, reject) => {
            const s = document.createElement('script');
            s.src = url; s.async = true; s.crossOrigin = 'anonymous';
            const t = setTimeout(() => { s.remove(); loaded.delete(url); reject(new Error('Timeout: ' + url)); }, 15000);
            s.onload = () => { clearTimeout(t); resolve(); };
            s.onerror = () => { clearTimeout(t); s.remove(); loaded.delete(url); reject(new Error('Failed: ' + url)); };
            document.head.appendChild(s);
        });
        loaded.set(url, p);
        return p;
    }

    async function loadFallback(list) {
        let lastErr;
        for (const u of list) {
            try { await loadOne(u); return; } catch (e) { lastErr = e; }
        }
        throw lastErr || new Error('Could not load helper library from CDN.');
    }

    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '0 B';
        const u = ['B', 'KB', 'MB', 'GB'];
        const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), u.length - 1);
        return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
    }

    function baseName(name) {
        return (name || 'image').replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '-').replace(/^-+|-+$/g, '') || 'image';
    }

    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    function loadImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = () => reject(new Error(`Unable to decode image: ${file.name}`));
                img.src = reader.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    function canvasToBlob(canvas, mime, quality) {
        return new Promise(resolve => canvas.toBlob(resolve, mime, quality));
    }

    async function packageOutputs(outputs, zipName) {
        if (outputs.length === 1) {
            const o = outputs[0];
            return { blob: o.blob, filename: o.filename, previewUrl: URL.createObjectURL(o.blob), meta: o.meta };
        }
        try {
            if (!window.JSZip) await loadFallback(CDN.jszip);
            const zip = new window.JSZip();
            outputs.forEach(o => zip.file(o.filename, o.blob));
            const zipBlob = await zip.generateAsync({ type: 'blob' });
            return { blob: zipBlob, filename: zipName, previewUrl: URL.createObjectURL(outputs[0].blob), meta: `${outputs.length} images packed in ZIP` };
        } catch (_) {
            // If offline and JSZip cannot load, trigger sequential downloads
            outputs.slice(1).forEach(o => triggerDownload(o.blob, o.filename));
            return { blob: outputs[0].blob, filename: outputs[0].filename, previewUrl: URL.createObjectURL(outputs[0].blob), meta: `${outputs.length} images processed (downloaded individually)` };
        }
    }

    // 1. Compress IMAGE
    async function compressImages(files, opts, onProgress) {
        const quality = Math.min(0.98, Math.max(0.1, parseFloat(opts.quality) || 0.65));
        const maxWidth = parseInt(opts.maxWidth, 10) || 0;
        const outputs = [];
        let origTotal = 0, newTotal = 0;

        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            origTotal += f.size;
            onProgress?.(`Compressing ${f.name} (${i + 1}/${files.length})...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            let w = img.naturalWidth, h = img.naturalHeight;
            if (maxWidth > 0 && w > maxWidth) { h = Math.round((h * maxWidth) / w); w = maxWidth; }
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const ctx = c.getContext('2d');
            const outMime = f.type === 'image/png' && opts.keepPng ? 'image/png' : (opts.format === 'webp' ? 'image/webp' : 'image/jpeg');
            if (outMime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
            ctx.drawImage(img, 0, 0, w, h);
            const blob = await canvasToBlob(c, outMime, quality);
            newTotal += blob.size;
            const ext = outMime === 'image/png' ? 'png' : outMime === 'image/webp' ? 'webp' : 'jpg';
            outputs.push({ blob, filename: `${baseName(f.name)}-compressed.${ext}`, meta: `${formatBytes(f.size)} → ${formatBytes(blob.size)}` });
        }
        const saved = origTotal > 0 ? Math.round(((origTotal - newTotal) / origTotal) * 100) : 0;
        const res = await packageOutputs(outputs, 'compressed-images.zip');
        res.meta = `${formatBytes(origTotal)} → ${formatBytes(newTotal)} (${saved >= 0 ? saved + '% smaller' : 'optimized'})`;
        return res;
    }

    // 2. Resize IMAGE
    async function resizeImages(files, opts, onProgress) {
        const mode = opts.mode || 'percent';
        const percent = Math.max(5, Math.min(400, parseFloat(opts.percent) || 50));
        const targetW = parseInt(opts.width, 10) || 0;
        const targetH = parseInt(opts.height, 10) || 0;
        const keepAspect = opts.keepAspect !== false;
        const outputs = [];

        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Resizing ${f.name}...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            let w = img.naturalWidth, h = img.naturalHeight;
            if (mode === 'percent') {
                w = Math.max(1, Math.round(w * (percent / 100)));
                h = Math.max(1, Math.round(h * (percent / 100)));
            } else {
                if (targetW > 0 && targetH > 0 && !keepAspect) { w = targetW; h = targetH; }
                else if (targetW > 0) { h = keepAspect ? Math.round((h * targetW) / w) : (targetH || h); w = targetW; }
                else if (targetH > 0) { w = keepAspect ? Math.round((w * targetH) / h) : w; h = targetH; }
            }
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, w, h);
            const mime = f.type === 'image/png' ? 'image/png' : f.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
            const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
            const blob = await canvasToBlob(c, mime, 0.92);
            outputs.push({ blob, filename: `${baseName(f.name)}-${w}x${h}.${ext}`, meta: `${w} × ${h}px` });
        }
        return packageOutputs(outputs, 'resized-images.zip');
    }

    // 3. Crop IMAGE
    async function cropImage(file, opts, onProgress) {
        onProgress?.('Cropping image...', 50);
        const img = await loadImage(file);
        const box = opts.cropBox || { x: 0.1, y: 0.1, w: 0.8, h: 0.8 };
        const sx = Math.round(box.x * img.naturalWidth);
        const sy = Math.round(box.y * img.naturalHeight);
        const sw = Math.max(1, Math.round(box.w * img.naturalWidth));
        const sh = Math.max(1, Math.round(box.h * img.naturalHeight));
        const c = document.createElement('canvas'); c.width = sw; c.height = sh;
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const ext = mime === 'image/png' ? 'png' : 'jpg';
        const blob = await canvasToBlob(c, mime, 0.94);
        return { blob, filename: `${baseName(file.name)}-cropped.${ext}`, previewUrl: URL.createObjectURL(blob), meta: `Cropped to ${sw} × ${sh}px` };
    }

    // 4. Convert to JPG
    async function convertToJpg(files, opts, onProgress) {
        const quality = Math.min(1, Math.max(0.2, parseFloat(opts.quality) || 0.9));
        const bg = opts.bgColor || '#ffffff';
        const outputs = [];
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Converting ${f.name} to JPG...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
            const ctx = c.getContext('2d');
            ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0);
            const blob = await canvasToBlob(c, 'image/jpeg', quality);
            outputs.push({ blob, filename: `${baseName(f.name)}.jpg`, meta: `${formatBytes(blob.size)} JPG` });
        }
        return packageOutputs(outputs, 'converted-jpg.zip');
    }

    // 5. Convert from JPG (to PNG / WebP)
    async function convertFromJpg(files, opts, onProgress) {
        const format = opts.format || 'png';
        const mime = format === 'webp' ? 'image/webp' : 'image/png';
        const outputs = [];
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Converting ${f.name} to ${format.toUpperCase()}...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            const blob = await canvasToBlob(c, mime, 0.92);
            outputs.push({ blob, filename: `${baseName(f.name)}.${format}`, meta: `${formatBytes(blob.size)} ${format.toUpperCase()}` });
        }
        return packageOutputs(outputs, `converted-${format}.zip`);
    }

    // 6. Photo Editor
    async function photoEditor(file, opts, onProgress) {
        onProgress?.('Applying photo edits...', 60);
        const img = await loadImage(file);
        const border = parseInt(opts.border, 10) || 0;
        const c = document.createElement('canvas');
        c.width = img.naturalWidth + border * 2;
        c.height = img.naturalHeight + border * 2;
        const ctx = c.getContext('2d');
        if (border > 0) {
            ctx.fillStyle = opts.borderColor || '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.save();
        ctx.filter = `brightness(${opts.brightness ?? 100}%) contrast(${opts.contrast ?? 100}%) saturate(${opts.saturation ?? 100}%) grayscale(${opts.grayscale ?? 0}%) sepia(${opts.sepia ?? 0}%) blur(${opts.blur ?? 0}px)`;
        ctx.translate(c.width / 2, c.height / 2);
        if (opts.flipH) ctx.scale(-1, 1);
        if (opts.flipV) ctx.scale(1, -1);
        ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
        ctx.restore();

        if (opts.text && opts.text.trim()) {
            const fs = Math.max(20, Math.round(img.naturalWidth * 0.06));
            ctx.font = `800 ${fs}px Outfit, Arial, sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = opts.textColor || '#ffffff';
            ctx.strokeStyle = 'rgba(0,0,0,0.65)';
            ctx.lineWidth = Math.max(2, fs * 0.08);
            const ty = opts.textPos === 'top' ? fs + border + 16 : c.height - border - 24;
            ctx.strokeText(opts.text.trim(), c.width / 2, ty);
            ctx.fillText(opts.text.trim(), c.width / 2, ty);
        }
        const blob = await canvasToBlob(c, 'image/png', 0.95);
        return { blob, filename: `${baseName(file.name)}-edited.png`, previewUrl: URL.createObjectURL(blob), meta: `${c.width} × ${c.height}px edited PNG` };
    }

    // 7. Upscale Image (stepped high-quality interpolation + optional sharpening)
    async function upscaleImages(files, opts, onProgress) {
        const factor = parseInt(opts.factor, 10) || 2;
        const sharpen = opts.sharpen !== false;
        const outputs = [];
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Upscaling ${f.name} (${factor}×)...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            let curCanvas = document.createElement('canvas');
            curCanvas.width = img.naturalWidth; curCanvas.height = img.naturalHeight;
            curCanvas.getContext('2d').drawImage(img, 0, 0);

            const targetW = Math.min(6000, img.naturalWidth * factor);
            const targetH = Math.min(6000, img.naturalHeight * factor);
            // Step up smoothly by max 1.5x per pass
            while (curCanvas.width < targetW) {
                const nw = Math.min(targetW, Math.round(curCanvas.width * 1.5));
                const nh = Math.min(targetH, Math.round(curCanvas.height * 1.5));
                const next = document.createElement('canvas'); next.width = nw; next.height = nh;
                const nctx = next.getContext('2d');
                nctx.imageSmoothingEnabled = true; nctx.imageSmoothingQuality = 'high';
                nctx.drawImage(curCanvas, 0, 0, nw, nh);
                curCanvas = next;
            }
            if (sharpen && curCanvas.width * curCanvas.height <= 12000000) {
                applySharpen(curCanvas, 0.35);
            }
            const blob = await canvasToBlob(curCanvas, 'image/png', 0.95);
            outputs.push({ blob, filename: `${baseName(f.name)}-${factor}x.png`, meta: `${img.naturalWidth}×${img.naturalHeight} → ${curCanvas.width}×${curCanvas.height}px` });
        }
        return packageOutputs(outputs, 'upscaled-images.zip');
    }

    function applySharpen(canvas, amount = 0.35) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        const src = ctx.getImageData(0, 0, w, h);
        const out = ctx.createImageData(w, h);
        const s = src.data, d = out.data;
        const k = [0, -amount, 0, -amount, 1 + 4 * amount, -amount, 0, -amount, 0];
        for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
                const idx = (y * w + x) * 4;
                for (let ch = 0; ch < 3; ch++) {
                    const sum =
                        s[((y - 1) * w + x) * 4 + ch] * k[1] +
                        s[(y * w + x - 1) * 4 + ch] * k[3] +
                        s[idx + ch] * k[4] +
                        s[(y * w + x + 1) * 4 + ch] * k[5] +
                        s[((y + 1) * w + x) * 4 + ch] * k[7];
                    d[idx + ch] = Math.min(255, Math.max(0, sum));
                }
                d[idx + 3] = s[idx + 3];
            }
        }
        ctx.putImageData(out, 0, 0);
    }

    // 8. Remove Background (auto corner / picked color tolerance + soft edge)
    async function removeBackground(file, opts, onProgress) {
        onProgress?.('Removing background...', 50);
        const img = await loadImage(file);
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
        const dataObj = ctx.getImageData(0, 0, c.width, c.height);
        const d = dataObj.data;
        const tolerance = parseFloat(opts.tolerance ?? 40);

        let tr, tg, tb;
        if (opts.bgHex) {
            const clean = opts.bgHex.replace('#', '');
            tr = parseInt(clean.slice(0, 2), 16); tg = parseInt(clean.slice(2, 4), 16); tb = parseInt(clean.slice(4, 6), 16);
        } else {
            // Sample average of the 4 corners
            const corners = [0, (c.width - 1) * 4, ((c.height - 1) * c.width) * 4, (c.width * c.height - 1) * 4];
            tr = Math.round(corners.reduce((s, i) => s + d[i], 0) / 4);
            tg = Math.round(corners.reduce((s, i) => s + d[i + 1], 0) / 4);
            tb = Math.round(corners.reduce((s, i) => s + d[i + 2], 0) / 4);
        }

        let removed = 0;
        for (let i = 0; i < d.length; i += 4) {
            const dist = Math.sqrt((d[i] - tr) ** 2 + (d[i + 1] - tg) ** 2 + (d[i + 2] - tb) ** 2);
            if (dist < tolerance) {
                d[i + 3] = 0;
                removed++;
            } else if (dist < tolerance + 18) {
                d[i + 3] = Math.round(d[i + 3] * ((dist - tolerance) / 18));
            }
        }
        ctx.putImageData(dataObj, 0, 0);
        const pct = Math.round((removed / (c.width * c.height)) * 100);
        const blob = await canvasToBlob(c, 'image/png', 1);
        return { blob, filename: `${baseName(file.name)}-no-bg.png`, previewUrl: URL.createObjectURL(blob), meta: `${pct}% background removed (transparent PNG)` };
    }

    // 9. Watermark IMAGE
    async function watermarkImages(files, opts, onProgress) {
        const text = (opts.text || 'DIPLOMA CAMPUS').trim();
        const opacity = Math.min(1, Math.max(0.05, parseFloat(opts.opacity ?? 0.35)));
        const fontSize = parseInt(opts.fontSize, 10) || 42;
        const color = opts.color || '#ffffff';
        const pos = opts.position || 'diagonal';
        const outputs = [];

        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Watermarking ${f.name}...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
            const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
            const scaledFs = Math.max(16, Math.round((fontSize / 1000) * Math.max(c.width, c.height)));
            ctx.save();
            ctx.globalAlpha = opacity;
            ctx.fillStyle = color;
            ctx.font = `800 ${scaledFs}px Outfit, Arial, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (pos === 'diagonal') {
                ctx.translate(c.width / 2, c.height / 2);
                ctx.rotate(-Math.PI / 6);
                ctx.fillText(text, 0, 0);
            } else if (pos === 'tile') {
                const stepX = Math.max(180, scaledFs * text.length * 0.85);
                const stepY = Math.max(120, scaledFs * 3.5);
                for (let y = 0; y < c.height + stepY; y += stepY) {
                    for (let x = 0; x < c.width + stepX; x += stepX) {
                        ctx.save(); ctx.translate(x, y); ctx.rotate(-Math.PI / 6); ctx.fillText(text, 0, 0); ctx.restore();
                    }
                }
            } else if (pos === 'bottom-right') {
                ctx.textAlign = 'right';
                ctx.fillText(text, c.width - scaledFs, c.height - scaledFs);
            } else {
                ctx.fillText(text, c.width / 2, c.height - scaledFs * 1.2);
            }
            ctx.restore();
            const blob = await canvasToBlob(c, 'image/png', 0.94);
            outputs.push({ blob, filename: `${baseName(f.name)}-watermarked.png`, meta: 'Watermarked' });
        }
        return packageOutputs(outputs, 'watermarked-images.zip');
    }

    // 10. Meme Generator
    async function generateMeme(file, opts, onProgress) {
        onProgress?.('Generating meme...', 60);
        const img = await loadImage(file);
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
        const fs = Math.max(24, Math.round((parseInt(opts.fontSize, 10) || 10) * c.height / 100));
        ctx.font = `900 ${fs}px Impact, "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = opts.textColor || '#ffffff';
        ctx.strokeStyle = opts.strokeColor || '#000000';
        ctx.lineWidth = Math.max(3, Math.round(fs * 0.12));
        ctx.lineJoin = 'round';
        const top = (opts.topText || '').toUpperCase();
        const bot = (opts.bottomText || '').toUpperCase();
        if (top) { ctx.textBaseline = 'top'; ctx.strokeText(top, c.width / 2, fs * 0.35); ctx.fillText(top, c.width / 2, fs * 0.35); }
        if (bot) { ctx.textBaseline = 'bottom'; ctx.strokeText(bot, c.width / 2, c.height - fs * 0.35); ctx.fillText(bot, c.width / 2, c.height - fs * 0.35); }
        const blob = await canvasToBlob(c, 'image/png', 0.95);
        return { blob, filename: `${baseName(file.name)}-meme.png`, previewUrl: URL.createObjectURL(blob), meta: 'Meme created!' };
    }

    // 11. Rotate IMAGE
    async function rotateImages(files, opts, onProgress) {
        const angle = parseInt(opts.angle, 10) || 90;
        const onlyFilter = opts.onlyFilter || 'all';
        const flipH = !!opts.flipH;
        const outputs = [];
        for (let i = 0; i < files.length; i++) {
            const f = files[i];
            onProgress?.(`Rotating ${f.name}...`, ((i + 1) / files.length) * 90);
            const img = await loadImage(f);
            const isLand = img.naturalWidth > img.naturalHeight;
            const applyRot = onlyFilter === 'all' || (onlyFilter === 'landscape' && isLand) || (onlyFilter === 'portrait' && !isLand);
            const deg = applyRot ? angle : 0;
            const swap = deg === 90 || deg === 270;
            const c = document.createElement('canvas');
            c.width = swap ? img.naturalHeight : img.naturalWidth;
            c.height = swap ? img.naturalWidth : img.naturalHeight;
            const ctx = c.getContext('2d');
            ctx.translate(c.width / 2, c.height / 2);
            ctx.rotate((deg * Math.PI) / 180);
            if (flipH) ctx.scale(-1, 1);
            ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
            const mime = f.type === 'image/png' ? 'image/png' : 'image/jpeg';
            const ext = mime === 'image/png' ? 'png' : 'jpg';
            const blob = await canvasToBlob(c, mime, 0.92);
            outputs.push({ blob, filename: `${baseName(f.name)}-rotated.${ext}`, meta: `${deg}°` });
        }
        return packageOutputs(outputs, 'rotated-images.zip');
    }

    // 12. HTML to IMAGE
    async function htmlToImage(file, opts, onProgress) {
        let html = opts.html || '';
        if (file && !html.trim()) html = await file.text();
        if (!html.trim()) throw new Error('Please paste HTML/CSS code or upload an HTML file.');
        if (!window.html2canvas) await loadFallback(CDN.html2canvas);
        const safeHtml = html.replace(/<script[\s\S]*?<\/script>/gi, '');
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:fixed;left:-9999px;top:0;width:820px;background:#fff;color:#0f172a;padding:32px;font-family:Inter,Arial,sans-serif;';
        wrap.innerHTML = safeHtml;
        document.body.appendChild(wrap);
        try {
            onProgress?.('Rendering HTML to image...', 60);
            const canvas = await window.html2canvas(wrap, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
            const fmt = opts.format === 'jpg' ? 'image/jpeg' : 'image/png';
            const ext = fmt === 'image/jpeg' ? 'jpg' : 'png';
            const blob = await canvasToBlob(canvas, fmt, 0.94);
            return { blob, filename: `${baseName(file?.name || 'webpage')}.${ext}`, previewUrl: URL.createObjectURL(blob), meta: `${canvas.width} × ${canvas.height}px ${ext.toUpperCase()}` };
        } finally {
            wrap.remove();
        }
    }

    // 13. Blur Face / Privacy Regions
    async function blurRegions(file, opts, onProgress) {
        onProgress?.('Blurring selected regions...', 55);
        const img = await loadImage(file);
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
        const boxes = opts.boxes || [];
        const style = opts.style || 'blur';
        const strength = parseInt(opts.strength, 10) || 18;

        for (const b of boxes) {
            const x = Math.round(b.x * c.width), y = Math.round(b.y * c.height);
            const w = Math.max(4, Math.round(b.w * c.width)), h = Math.max(4, Math.round(b.h * c.height));
            if (style === 'solid') {
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(x, y, w, h);
            } else if (style === 'pixelate') {
                const sz = Math.max(6, strength);
                const tmp = document.createElement('canvas');
                tmp.width = Math.max(1, Math.floor(w / sz));
                tmp.height = Math.max(1, Math.floor(h / sz));
                tmp.getContext('2d').drawImage(c, x, y, w, h, 0, 0, tmp.width, tmp.height);
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(tmp, 0, 0, tmp.width, tmp.height, x, y, w, h);
                ctx.imageSmoothingEnabled = true;
            } else {
                ctx.save();
                ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
                ctx.filter = `blur(${strength}px)`;
                ctx.drawImage(img, 0, 0);
                ctx.restore();
            }
        }
        const blob = await canvasToBlob(c, 'image/png', 0.94);
        return { blob, filename: `${baseName(file.name)}-blurred.png`, previewUrl: URL.createObjectURL(blob), meta: `${boxes.length} region(s) protected` };
    }

    async function runTool(toolId, files, opts, onProgress) {
        switch (toolId) {
            case 'compress-image': return compressImages(files, opts, onProgress);
            case 'resize-image': return resizeImages(files, opts, onProgress);
            case 'crop-image': return cropImage(files[0], opts, onProgress);
            case 'convert-to-jpg': return convertToJpg(files, opts, onProgress);
            case 'convert-from-jpg': return convertFromJpg(files, opts, onProgress);
            case 'photo-editor': return photoEditor(files[0], opts, onProgress);
            case 'upscale-image': return upscaleImages(files, opts, onProgress);
            case 'remove-bg': return removeBackground(files[0], opts, onProgress);
            case 'watermark-image': return watermarkImages(files, opts, onProgress);
            case 'meme-generator': return generateMeme(files[0], opts, onProgress);
            case 'rotate-image': return rotateImages(files, opts, onProgress);
            case 'html-to-image': return htmlToImage(files[0], opts, onProgress);
            case 'blur-face': return blurRegions(files[0], opts, onProgress);
            default: throw new Error(`Unknown image tool: ${toolId}`);
        }
    }

    window.DC_IMG_ENGINE = { runTool, triggerDownload, formatBytes, loadImage };
})();
