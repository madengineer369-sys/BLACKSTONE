/**
 * Collection Folder Engine — Resolves root asset/frame paths when served from /collection/
 */
// Prefix relative image paths in BLACKSTONE_PRODUCTS synchronously before app.js DOMContentLoaded
if (typeof BLACKSTONE_PRODUCTS !== 'undefined' && Array.isArray(BLACKSTONE_PRODUCTS)) {
    BLACKSTONE_PRODUCTS.forEach(p => {
        if (p.image && !p.image.startsWith('../') && !p.image.startsWith('http') && !p.image.startsWith('data:')) {
            p.image = '../' + p.image;
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    // Re-render products grid if present, with optional season/category filter
    const grid = document.getElementById('productsGrid');
    const seasonFilter = document.body.dataset.collectionFilter || 'all';
    if (grid && typeof renderProducts === 'function') {
        renderProducts(seasonFilter === 'summer' || seasonFilter === 'winter' || seasonFilter === 'evergreen' ? 'all' : seasonFilter);
    }

    // Override header & footer slideshow paths for /collection/ depth
    setTimeout(() => {
        document.querySelectorAll('.header-bg-slide').forEach((el, idx) => {
            el.style.backgroundImage = `url('../assets/header-models-${(idx % 3) + 1}.jpg')`;
        });
        document.querySelectorAll('.footer-bg-slide').forEach((el, idx) => {
            el.style.backgroundImage = `url('../assets/footer-model-${(idx % 3) + 1}.jpg')`;
        });
    }, 50);
});
