// Configuration
const FRAME_COUNT = 38;
const FRAME_PATH = './frames/ezgif-frame-';
const FRAME_EXT = '.png';
const TEXT_TRIGGER_FRAME = 14;

// State
let images = [];
let currentFrame = 0;
let targetFrame = 0; // The actual scroll-mapped frame
let interpolatedFrame = 0; // The smoothly following frame
let canvas, ctx;
let lenis;

// DOM Elements
const scrollSpacer = document.getElementById('scroll-spacer');
const overlayText = document.getElementById('overlay-text');
const loader = document.getElementById('loader');
const progress = document.querySelector('.loader-progress');

/**
 * Preload all images and initialize the app
 */
async function preloadImages() {
    const promises = [];
    for (let i = 1; i <= FRAME_COUNT; i++) {
        const frameIndex = String(i).padStart(3, '0');
        const img = new Image();
        img.src = `${FRAME_PATH}${frameIndex}${FRAME_EXT}`;
        images[i - 1] = img;

        promises.push(new Promise((resolve) => {
            img.onload = () => {
                // Pre-decode the image on a background thread so the browser
                // has the decompressed GPU texture cached before scrolling
                if (typeof img.decode === 'function') {
                    img.decode().then(() => {
                        updateProgress(i);
                        resolve();
                    }).catch(() => {
                        updateProgress(i);
                        resolve();
                    });
                } else {
                    updateProgress(i);
                    resolve();
                }
            };
            img.onerror = () => {
                updateProgress(i);
                resolve();
            };
        }));
    }

    await Promise.all(promises);
    onLoadComplete();
}

function updateProgress(index) {
    const pct = (index / FRAME_COUNT) * 100;
    progress.style.width = `${pct}%`;
}

function onLoadComplete() {
    loader.style.opacity = '0';
    setTimeout(() => loader.remove(), 1000);
    init();
}

/**
 * Initialize Canvas and Scroll behavior
 */
function init() {
    canvas = document.getElementById('hero-canvas');
    ctx = canvas.getContext('2d');

    resize();
    window.addEventListener('resize', resize);

    // Initialize Lenis with more inertia for a "premium" feel
    lenis = new Lenis({
        duration: 2.2, // Increased for longer, gentler inertia
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        orientation: 'vertical',
        smoothWheel: true,
        wheelMultiplier: 0.75, // Slightly reduced to make wheel scrolling less abrupt
    });

    function raf(time) {
        lenis.raf(time);
        
        // Smoothly interpolate the frame index
        // Lower factor makes the frames glide more smoothly behind the scroll
        const lerpFactor = 0.045; 
        interpolatedFrame += (targetFrame - interpolatedFrame) * lerpFactor;
        
        const frameToDraw = Math.round(interpolatedFrame);
        if (frameToDraw !== currentFrame) {
            currentFrame = frameToDraw;
            drawFrame(currentFrame);
            updateUI(currentFrame);
        }

        requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);

    // Render loop link to scroll
    lenis.on('scroll', handleScroll);
    
    // Initial draw
    drawFrame(0);
}

function resize() {
    // Cap resolution width to 1440px to prevent rendering massive buffers on 4K/high-DPI screens.
    // CSS width: 100vw and height: 100vh handles clean upscale via hardware scaling.
    const maxWidth = 1440;
    const scale = Math.min(1, maxWidth / window.innerWidth);
    
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    drawFrame(currentFrame);
}

/**
 * Handle Scroll mapping to frames
 */
function handleScroll() {
    const scrollTop = window.scrollY;
    // Length of the scroll area
    const maxScroll = scrollSpacer.offsetHeight - window.innerHeight;
    
    // Calculate progress (0 to 1) for the spacer section
    const scrollProgress = Math.min(Math.max(scrollTop / maxScroll, 0), 1);
    
    // Set the target frame for interpolation
    targetFrame = scrollProgress * (FRAME_COUNT - 1);

    // Fade out canvas when passing the spacer
    const fadeTrigger = maxScroll;
    if (scrollTop > fadeTrigger) {
        const opacity = Math.max(0, 1 - (scrollTop - fadeTrigger) / 300);
        canvas.style.opacity = opacity;
    } else {
        canvas.style.opacity = 1;
    }
}

/**
 * Draw frame with Aspect Fill logic
 */
function drawFrame(index) {
    const img = images[index];
    if (!img) return;

    const canvasRatio = canvas.width / canvas.height;
    const imgRatio = img.width / img.height;

    let drawWidth, drawHeight, drawX, drawY;

    if (canvasRatio > imgRatio) {
        // Canvas is wider than image
        drawWidth = canvas.width;
        drawHeight = canvas.width / imgRatio;
        drawX = 0;
        drawY = (canvas.height - drawHeight) / 2;
    } else {
        // Image is wider than canvas
        drawWidth = canvas.height * imgRatio;
        drawHeight = canvas.height;
        drawX = (canvas.width - drawWidth) / 2;
        drawY = 0;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
}

/**
 * Handle UI transitions (Frame 14 text)
 */
function updateUI(frame) {
    if (frame >= TEXT_TRIGGER_FRAME) {
        overlayText.classList.add('visible');
    } else {
        overlayText.classList.remove('visible');
    }
}

// Scroll reveal for content
const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('active');
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.section').forEach(section => observer.observe(section));

// Start preloading
preloadImages();
