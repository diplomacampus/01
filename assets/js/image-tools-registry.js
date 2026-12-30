// Diploma Campus PixelLab - Original Image Utility Catalog (13 Utilities)
window.DC_IMG_CATEGORIES = [
    { id: 'all', label: 'All Utilities' },
    { id: 'optimize', label: 'File Size' },
    { id: 'create', label: 'Studio' },
    { id: 'edit', label: 'Adjust & Frame' },
    { id: 'convert', label: 'Formats' },
    { id: 'security', label: 'Privacy' }
];

window.DC_IMG_TOOLS = [
    {
        id: 'compress-image',
        name: 'Image Shrinker',
        description: 'Reduce heavy JPG, PNG, and WebP photos for fast uploads without losing crispness.',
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
        name: 'Dimension Resizer',
        description: 'Scale one or many pictures to exact pixel dimensions or a quick percentage.',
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
        name: 'Frame Cropper',
        description: 'Drag a clean selection box to trim extra borders or focus on the best part of a photo.',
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
        name: 'Save as JPG',
        description: 'Batch-convert PNG, WebP, GIF, or SVG screenshots into lightweight JPG files.',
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
        name: 'JPG → PNG / WebP',
        description: 'Switch standard JPG photos into lossless PNG or compact WebP format in bulk.',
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
        name: 'Quick Photo Studio',
        description: 'Fine-tune brightness, contrast, color pop, monochrome look, borders, and captions.',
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
        name: 'Clarity Enlarger',
        description: 'Boost smaller photos to 2×, 3×, or 4× size with smooth scaling and edge sharpening.',
        categories: ['optimize', 'edit'],
        badge: 'New',
        icon: 'fa-expand',
        iconBg: 'bg-lime-600',
        iconTint: 'bg-lime-100 text-lime-700 dark:bg-lime-950/70 dark:text-lime-400',
        accept: 'image/*',
        multiple: true,
        minFiles: 1
    },
    {
        id: 'remove-bg',
        name: 'Backdrop Eraser',
        description: 'Clear plain or solid-colored backgrounds and download a transparent PNG cutout.',
        categories: ['edit', 'create'],
        badge: 'New',
        icon: 'fa-wand-magic-sparkles',
        iconBg: 'bg-emerald-600',
        iconTint: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    },
    {
        id: 'watermark-image',
        name: 'Photo Stamp',
        description: 'Overlay diagonal, corner, or tiled credit text across multiple images at once.',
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
        name: 'Caption Maker',
        description: 'Stamp bold top and bottom headings on any picture for fun posts or study memes.',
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
        name: 'Batch Rotate & Flip',
        description: 'Straighten tilted photos together, mirror horizontally, or filter by orientation.',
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
        name: 'Snippet → Image',
        description: 'Render pasted HTML/CSS cards or notice snippets straight into a clean PNG or JPG.',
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
        name: 'Privacy Blur Brush',
        description: 'Drag blur, mosaic, or solid bars over faces, number plates, and personal details.',
        categories: ['security', 'edit'],
        badge: 'New',
        icon: 'fa-user-shield',
        iconBg: 'bg-indigo-600',
        iconTint: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400',
        accept: 'image/*',
        multiple: false,
        minFiles: 1
    }
];
