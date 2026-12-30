// Diploma Campus Image Suite - Complete Registry (13 Tools)
window.DC_IMG_CATEGORIES = [
    { id: 'all', label: 'All' },
    { id: 'optimize', label: 'Optimize' },
    { id: 'create', label: 'Create' },
    { id: 'edit', label: 'Edit' },
    { id: 'convert', label: 'Convert' },
    { id: 'security', label: 'Security' }
];

window.DC_IMG_TOOLS = [
    {
        id: 'compress-image',
        name: 'Compress IMAGE',
        description: 'Compress JPG, PNG, and WebP images while saving space and maintaining quality.',
        categories: ['optimize'],
        icon: 'fa-minimize',
        iconBg: 'bg-emerald-500',
        iconTint: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'resize-image',
        name: 'Resize IMAGE',
        description: 'Define your dimensions by percent or pixel, and resize your images in bulk.',
        categories: ['edit', 'optimize'],
        icon: 'fa-up-right-and-down-left-from-center',
        iconBg: 'bg-sky-500',
        iconTint: 'bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'crop-image',
        name: 'Crop IMAGE',
        description: 'Crop JPG, PNG, or WebP with ease using our visual crop box or aspect ratio presets.',
        categories: ['edit'],
        icon: 'fa-crop-simple',
        iconBg: 'bg-cyan-500',
        iconTint: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-950/70 dark:text-cyan-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    },
    {
        id: 'convert-to-jpg',
        name: 'Convert to JPG',
        description: 'Turn PNG, GIF, SVG, WebP, or BMP images to JPG in bulk with ease.',
        categories: ['convert'],
        icon: 'fa-file-export',
        iconBg: 'bg-amber-400',
        iconTint: 'bg-amber-100 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'convert-from-jpg',
        name: 'Convert from JPG',
        description: 'Convert JPG/JPEG images to PNG or WebP in bulk, or export high-quality transparent copies.',
        categories: ['convert'],
        icon: 'fa-file-import',
        iconBg: 'bg-yellow-500',
        iconTint: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/70 dark:text-yellow-400',
        accept: 'image/*,.jpg,.jpeg',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'photo-editor',
        name: 'Photo editor',
        description: 'Spice up your pictures with filters, brightness, contrast, frames, text, or freehand draw.',
        categories: ['edit', 'create'],
        icon: 'fa-pen-nib',
        iconBg: 'bg-purple-600',
        iconTint: 'bg-purple-100 text-purple-600 dark:bg-purple-950/70 dark:text-purple-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    },
    {
        id: 'upscale-image',
        name: 'Upscale Image',
        description: 'Enlarge your JPG and PNG images 2×, 3×, or 4× with smooth sharpening and clarity.',
        categories: ['optimize', 'edit'],
        badge: 'New!',
        icon: 'fa-expand',
        iconBg: 'bg-lime-600',
        iconTint: 'bg-lime-100 text-lime-700 dark:bg-lime-950/70 dark:text-lime-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'remove-bg',
        name: 'Remove background',
        description: 'Quickly remove solid or corner backgrounds and export clean transparent PNG images.',
        categories: ['edit', 'create'],
        badge: 'New!',
        icon: 'fa-wand-magic-sparkles',
        iconBg: 'bg-emerald-600',
        iconTint: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    },
    {
        id: 'watermark-image',
        name: 'Watermark IMAGE',
        description: 'Stamp text over your images in bulk. Choose font size, transparency, angle, and position.',
        categories: ['security', 'edit'],
        icon: 'fa-stamp',
        iconBg: 'bg-blue-700',
        iconTint: 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'meme-generator',
        name: 'Meme generator',
        description: 'Create custom memes online with classic top and bottom captions and live preview.',
        categories: ['create'],
        icon: 'fa-face-laugh-squint',
        iconBg: 'bg-fuchsia-600',
        iconTint: 'bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-950/70 dark:text-fuchsia-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    },
    {
        id: 'rotate-image',
        name: 'Rotate IMAGE',
        description: 'Rotate many images at the same time, flip H/V, or rotate only landscape/portrait photos.',
        categories: ['edit'],
        icon: 'fa-rotate-right',
        iconBg: 'bg-sky-600',
        iconTint: 'bg-sky-100 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'html-to-image',
        name: 'HTML to IMAGE',
        description: 'Convert HTML/CSS markup or notes into crisp PNG or JPG images with one click.',
        categories: ['convert', 'create'],
        icon: 'fa-code',
        iconBg: 'bg-amber-500',
        iconTint: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400',
        accept: '.html,.htm,.txt,text/html,text/plain',
        multiple: false,
        minFiles: 0
    },
    {
        id: 'blur-face',
        name: 'Blur face',
        description: 'Blur or pixelate faces, license plates, and private areas to hide sensitive information.',
        categories: ['security', 'edit'],
        badge: 'New!',
        icon: 'fa-user-shield',
        iconBg: 'bg-indigo-600',
        iconTint: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    }
];
