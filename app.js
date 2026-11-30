const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
    ? 'http://localhost:5000' 
    : 'https://boutique-glam-chic.onrender.com';

let isRegistering = false;
let salesChartInstance = null;
let selectedProductForDetail = null;
let isGameRunning = false;
let flippedCards = [];
let matchedPairs = 0;
let lockBoard = false;
let lastKnownOrderCount = 0;

const clothingItems = [
    { name: 'Vestido', icon: 'fa-dress' },
    { name: 'Camisa', icon: 'fa-shirt' },
    { name: 'Sombrero', icon: 'fa-hat-cowboy' },
    { name: 'Calcetines', icon: 'fa-socks' }
];

async function initializeApp() {
    if (!localStorage.getItem('glam_saved_order')) {
        localStorage.setItem('glam_saved_order', JSON.stringify([]));
    }
    await fetchAndRenderProducts();
    await fetchAndRenderBanner();
    checkUserSession();
    setupProductForm();
    setupEditProductForm();
    setupBannerAdminForm();
    setupCardPaymentForm();
    setupThemeToggle();
    setupFilters();
    updateOrderBadge();
    setupOrderModal();
    setupAuthForm();
    setupChatbot();
    monitorConnection();
    startAdminOrderNotifications();
    setupAdminUserForm();
}

async function fetchAndRenderProducts() {
    let local = JSON.parse(localStorage.getItem('glam_products'));
    if (local && local.length > 0) {
        renderCatalog(local);
        renderAdminProductsTable(local);
    }

    try {
        const response = await fetch(`${API_URL}/api/products`);
        if (response.ok) {
            const products = await response.json();
            if (Array.isArray(products) && products.length > 0) {
                localStorage.setItem('glam_products', JSON.stringify(products));
                renderCatalog(products);
                renderAdminProductsTable(products);
            }
        }
    } catch (err) {
        console.log('Modo offline activo o servidor despertando.');
    }
}

async function fetchAndRenderBanner() {
    try {
        const response = await fetch(`${API_URL}/api/banner`);
        if (response.ok) {
            const banner = await response.json();
            const titleEl = document.getElementById('display-title');
            const subtitleEl = document.getElementById('display-subtitle');
            const badgeEl = document.getElementById('display-badge');
            const videoEl = document.getElementById('display-video');

            if (titleEl) titleEl.textContent = banner.title;
            if (subtitleEl) subtitleEl.textContent = banner.subtitle;
            if (badgeEl) badgeEl.textContent = banner.badge;
            
            if (videoEl && banner.videoUrl) {
                let finalVideoUrl = banner.videoUrl.trim();
                if (finalVideoUrl.includes('youtube.com/watch?v=')) {
                    const videoId = finalVideoUrl.split('watch?v=')[1]?.split('&')[0];
                    if (videoId) finalVideoUrl = `https://www.youtube.com/embed/${videoId}`;
                } else if (finalVideoUrl.includes('youtu.be/')) {
                    const videoId = finalVideoUrl.split('youtu.be/')[1]?.split('?')[0];
                    if (videoId) finalVideoUrl = `https://www.youtube.com/embed/${videoId}`;
                }
                videoEl.src = finalVideoUrl;
            }
        }
    } catch (e) {
        console.log('Error al cargar banner publicitario:', e);
    }
}

function getStoredProducts() {
    return JSON.parse(localStorage.getItem('glam_products')) || [];
}

function getSavedOrder() {
    return JSON.parse(localStorage.getItem('glam_saved_order')) || [];
}

function saveOrderToStorage(orderItems) {
    localStorage.setItem('glam_saved_order', JSON.stringify(orderItems));
    updateOrderBadge();
}

// --- GESTIÓN DE LISTA DE DESEOS (WISHLIST) ---
function getWishlist() {
    return JSON.parse(localStorage.getItem('glam_wishlist')) || [];
}

function saveWishlist(wishlist) {
    localStorage.setItem('glam_wishlist', JSON.stringify(wishlist));
}

window.toggleWishlist = function(productId) {
    const products = getStoredProducts();
    const product = products.find(p => (p._id === productId || p.id == productId));
    if (!product) return;

    let wishlist = getWishlist();
    const index = wishlist.findIndex(item => (item._id === productId || item.id == productId));

    if (index > -1) {
        wishlist.splice(index, 1);
        showToast('Prenda eliminada de tu lista de deseos');
    } else {
        wishlist.push(product);
        showToast('Prenda agregada a tu lista de deseos');
    }

    saveWishlist(wishlist);
    renderCatalog(getStoredProducts());
    const wishlistSection = document.getElementById('client-wishlist-section');
    if (wishlistSection && !wishlistSection.classList.contains('hidden')) {
        renderWishlist();
    }
};

function renderWishlist() {
    const grid = document.getElementById('wishlist-product-grid');
    const noResults = document.getElementById('no-wishlist');
    if (!grid) return;

    const wishlist = getWishlist();
    grid.innerHTML = '';

    if (wishlist.length === 0) {
        if (noResults) noResults.classList.remove('hidden');
        return;
    } else {
        if (noResults) noResults.classList.add('hidden');
    }

    wishlist.forEach(product => {
        const prodId = product._id || product.id;
        const isAvailable = product.available !== false;

        const card = document.createElement('div');
        card.className = `bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-100 dark:border-gray-700 flex flex-col group ${!isAvailable ? 'opacity-75' : 'cursor-pointer'}`;
        
        if (isAvailable) {
            card.onclick = (e) => {
                if (e.target.closest('.quick-add-btn') || e.target.closest('.wishlist-btn')) return;
                openProductDetail(prodId);
            };
        }

        card.innerHTML = `
            <div class="h-64 overflow-hidden bg-gray-100 dark:bg-gray-900 relative">
                <button onclick="toggleWishlist('${prodId}')" class="wishlist-btn absolute top-3 left-3 bg-white/90 dark:bg-gray-900/95 backdrop-blur-sm p-2 rounded-full shadow-sm hover:scale-110 transition-transform z-10 text-pink-600">
                    <i class="fas fa-heart"></i>
                </button>
                <img src="${product.image}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${!isAvailable ? 'grayscale' : ''}" loading="lazy">
                <span class="absolute top-3 right-3 bg-white/90 dark:bg-gray-900/95 backdrop-blur-sm text-pink-700 dark:text-pink-400 text-xs font-semibold px-2.5 py-1 rounded-full shadow-sm">
                    ${product.category}
                </span>
                ${!isAvailable ? '<span class="absolute top-3 left-14 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-sm">Agotado</span>' : ''}
            </div>
            <div class="p-5 flex flex-col flex-grow">
                <h3 class="font-bold text-lg text-gray-800 dark:text-gray-100 mb-1 group-hover:text-pink-600 transition-colors">${product.name}</h3>
                <p class="text-gray-500 dark:text-gray-400 text-sm mb-4 flex-grow line-clamp-2">${product.description || 'Sin descripción detallada.'}</p>
                <div class="flex items-center justify-between mt-4 pt-4 border-t border-gray-50 dark:border-gray-700">
                    <span class="text-xl font-extrabold text-pink-600 dark:text-pink-400">$${product.price.toFixed(2)}</span>
                    ${isAvailable ? `
                        <button onclick="addToOrder('${prodId}')" class="quick-add-btn bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm flex items-center space-x-1.5">
                            <i class="fas fa-plus"></i> <span>Añadir</span>
                        </button>
                    ` : `
                        <span class="text-xs font-bold text-red-500 uppercase tracking-wider px-3 py-1.5 bg-red-50 dark:bg-red-900/30 rounded-xl">No disponible</span>
                    `}
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

function renderCatalog(itemsToRender) {
    const grid = document.getElementById('product-grid');
    const noResults = document.getElementById('no-results');
    if (!grid) return;
    
    grid.innerHTML = '';
    if (itemsToRender.length === 0) {
        if (noResults) noResults.classList.remove('hidden');
        return;
    } else {
        if (noResults) noResults.classList.add('hidden');
    }

    const wishlist = getWishlist();

    itemsToRender.forEach(product => {
        const prodId = product._id || product.id || Math.random().toString();
        const isAvailable = product.available !== false;
        const isWishlisted = wishlist.some(item => (item._id === prodId || item.id == prodId));

        const card = document.createElement('div');
        card.className = `bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden border border-gray-100 dark:border-gray-700 flex flex-col group ${!isAvailable ? 'opacity-75' : 'cursor-pointer'}`;
        
        if (isAvailable) {
            card.onclick = (e) => {
                if (e.target.closest('.quick-add-btn') || e.target.closest('.wishlist-btn')) return;
                openProductDetail(prodId);
            };
        }

        card.innerHTML = `
            <div class="h-64 overflow-hidden bg-gray-100 dark:bg-gray-900 relative">
                <button onclick="toggleWishlist('${prodId}')" class="wishlist-btn absolute top-3 left-3 bg-white/90 dark:bg-gray-900/95 backdrop-blur-sm p-2 rounded-full shadow-sm hover:scale-110 transition-transform z-10 ${isWishlisted ? 'text-pink-600' : 'text-gray-400'}">
                    <i class="${isWishlisted ? 'fas fa-heart' : 'far fa-heart'}"></i>
                </button>
                <img src="${product.image}" alt="${product.name}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${!isAvailable ? 'grayscale' : ''}" loading="lazy">
                <span class="absolute top-3 right-3 bg-white/90 dark:bg-gray-900/95 backdrop-blur-sm text-pink-700 dark:text-pink-400 text-xs font-semibold px-2.5 py-1 rounded-full shadow-sm">
                    ${product.category}
                </span>
                ${!isAvailable ? '<span class="absolute top-3 left-14 bg-red-600 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-sm">Agotado</span>' : ''}
            </div>
            <div class="p-5 flex flex-col flex-grow">
                <h3 class="font-bold text-lg text-gray-800 dark:text-gray-100 mb-1 group-hover:text-pink-600 transition-colors">${product.name}</h3>
                <p class="text-gray-500 dark:text-gray-400 text-sm mb-4 flex-grow line-clamp-2">${product.description || 'Sin descripción detallada.'}</p>
                <div class="flex items-center justify-between mt-4 pt-4 border-t border-gray-50 dark:border-gray-700">
                    <span class="text-xl font-extrabold text-pink-600 dark:text-pink-400">$${product.price.toFixed(2)}</span>
                    ${isAvailable ? `
                        <button onclick="addToOrder('${prodId}')" class="quick-add-btn bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-sm flex items-center space-x-1.5">
                            <i class="fas fa-plus"></i> <span>Añadir</span>
                        </button>
                    ` : `
                        <span class="text-xs font-bold text-red-500 uppercase tracking-wider px-3 py-1.5 bg-red-50 dark:bg-red-900/30 rounded-xl">No disponible</span>
                    `}
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

function renderAdminProductsTable(products) {
    const tableBody = document.getElementById('admin-products-table');
    if (!tableBody) return;

    if (!Array.isArray(products) || products.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-gray-400 text-xs">No hay productos en el inventario.</td></tr>`;
        return;
    }

    tableBody.innerHTML = products.map(p => {
        const prodId = p._id || p.id;
        const isAvailable = p.available !== false;
        return `
            <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                <td class="p-4 flex items-center space-x-3">
                    <img src="${p.image}" alt="${p.name}" class="w-10 h-10 object-cover rounded-xl">
                    <span class="font-semibold text-xs text-gray-800 dark:text-gray-200">${p.name}</span>
                </td>
                <td class="p-4 text-xs text-gray-500">${p.category}</td>
                <td class="p-4 font-bold text-xs text-pink-600">$${p.price.toFixed(2)}</td>
                <td class="p-4 text-xs">
                    <span class="px-2.5 py-1 rounded-full font-semibold ${isAvailable ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}">
                        ${isAvailable ? 'Disponible' : 'Agotado'}
                    </span>
                </td>
                <td class="p-4 text-center space-x-2">
                    <button onclick="openEditProductModal('${prodId}')" class="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold hover:bg-blue-200 transition-colors" title="Editar producto">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button onclick="deleteProduct('${prodId}')" class="px-3 py-1.5 bg-red-100 text-red-700 rounded-xl text-xs font-semibold hover:bg-red-200 transition-colors" title="Eliminar producto">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

window.openEditProductModal = function(productId) {
    const products = getStoredProducts();
    const product = products.find(p => (p._id === productId || p.id == productId));
    if (!product) return;

    document.getElementById('edit-prod-id').value = product._id || product.id;
    document.getElementById('edit-prod-name').value = product.name;
    document.getElementById('edit-prod-category').value = product.category;
    document.getElementById('edit-prod-price').value = product.price;
    document.getElementById('edit-prod-image').value = product.image;
    document.getElementById('edit-prod-available').value = product.available !== false ? 'true' : 'false';
    document.getElementById('edit-prod-desc').value = product.description || '';

    document.getElementById('edit-product-modal').classList.remove('hidden');
};

window.closeEditProductModal = function() {
    document.getElementById('edit-product-modal').classList.add('hidden');
};

function setupEditProductForm() {
    const form = document.getElementById('edit-product-form');
    if (!form) return;

    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const prodId = document.getElementById('edit-prod-id').value;
        const updatedProd = {
            name: document.getElementById('edit-prod-name').value.trim(),
            category: document.getElementById('edit-prod-category').value,
            price: parseFloat(document.getElementById('edit-prod-price').value),
            image: document.getElementById('edit-prod-image').value.trim(),
            available: document.getElementById('edit-prod-available').value === 'true',
            description: document.getElementById('edit-prod-desc').value.trim()
        };

        try {
            const response = await fetch(`${API_URL}/api/admin/products/${prodId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updatedProd)
            });

            if (response.ok) {
                showToast('Producto actualizado en el servidor');
                closeEditProductModal();
                await fetchAndRenderProducts();
                return;
            }
        } catch (err) {
            console.log('Servidor en pausa o sin conexión, actualizando localmente...');
        }

        let localProducts = getStoredProducts();
        localProducts = localProducts.map(p => {
            if ((p._id && p._id === prodId) || (p.id && p.id == prodId)) {
                return { ...p, ...updatedProd, _id: p._id || prodId };
            }
            return p;
        });

        localStorage.setItem('glam_products', JSON.stringify(localProducts));
        renderCatalog(localProducts);
        renderAdminProductsTable(localProducts);
        
        showToast('Producto actualizado localmente con éxito');
        closeEditProductModal();
    });
}

window.openProductDetail = function(productId) {
    const products = getStoredProducts();
    const product = products.find(p => (p._id === productId || p.id == productId));
    if (!product) return;

    selectedProductForDetail = product;

    document.getElementById('detail-img').src = product.image;
    document.getElementById('detail-category').textContent = product.category;
    document.getElementById('detail-name').textContent = product.name;
    document.getElementById('detail-price').textContent = `$${product.price.toFixed(2)}`;
    document.getElementById('detail-desc').textContent = product.description || 'Prenda exclusiva de alta calidad.';

    document.getElementById('product-detail-modal').classList.remove('hidden');
};

window.closeProductDetailModal = function() {
    document.getElementById('product-detail-modal').classList.add('hidden');
    selectedProductForDetail = null;
};

window.addCurrentProductToOrder = function() {
    if (!selectedProductForDetail) return;
    
    let currentOrder = getSavedOrder();
    const existingItem = currentOrder.find(item => (item._id === selectedProductForDetail._id || item.id == selectedProductForDetail.id));

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        currentOrder.push({ ...selectedProductForDetail, quantity: 1 });
    }

    saveOrderToStorage(currentOrder);
    showToast(`"${selectedProductForDetail.name}" añadido al pedido`);
    closeProductDetailModal();
};

window.addToOrder = function(productId) {
    const allProducts = getStoredProducts();
    const product = allProducts.find(p => (p._id === productId || p.id == productId));
    if (!product || product.available === false) return;

    let currentOrder = getSavedOrder();
    const existingItem = currentOrder.find(item => (item._id === productId || item.id == productId));

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        currentOrder.push({ ...product, quantity: 1 });
    }

    saveOrderToStorage(currentOrder);
    showToast(`"${product.name}" añadido al pedido`);
};

function removeFromOrder(productId) {
    let currentOrder = getSavedOrder();
    currentOrder = currentOrder.filter(item => (item._id !== productId && item.id != productId));
    saveOrderToStorage(currentOrder);
    renderOrderModalContent();
}

function updateOrderBadge() {
    const currentOrder = getSavedOrder();
    const totalItems = currentOrder.reduce((sum, item) => sum + item.quantity, 0);
    const badge = document.getElementById('order-badge');
    if (!badge) return;

    if (totalItems > 0) {
        badge.textContent = totalItems;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function renderOrderModalContent() {
    const listContainer = document.getElementById('order-items-list');
    const totalContainer = document.getElementById('order-total');
    if (!listContainer || !totalContainer) return;

    const currentOrder = getSavedOrder();
    if (currentOrder.length === 0) {
        listContainer.innerHTML = `<div class="text-center py-10 text-gray-400"><p class="text-sm">Tu pedido está vacío.</p></div>`;
        totalContainer.textContent = '$0.00';
        return;
    }

    let grandTotal = 0;
    listContainer.innerHTML = currentOrder.map(item => {
        const itemTotal = item.price * item.quantity;
        grandTotal += itemTotal;
        const itemId = item._id || item.id;
        return `
            <div class="flex items-center justify-between pt-2">
                <div class="flex items-center space-x-3">
                    <img src="${item.image}" alt="${item.name}" class="w-12 h-12 object-cover rounded-lg">
                    <div>
                        <h4 class="font-semibold text-xs text-gray-800 dark:text-gray-200">${item.name}</h4>
                        <p class="text-xs text-gray-500">Cant: ${item.quantity} x $${item.price.toFixed(2)}</p>
                    </div>
                </div>
                <div class="flex items-center space-x-3">
                    <span class="font-bold text-pink-600 text-xs">$${itemTotal.toFixed(2)}</span>
                    <button onclick="removeFromOrder('${itemId}')" class="text-gray-400 hover:text-red-500"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        `;
    }).join('');

    totalContainer.textContent = `$${grandTotal.toFixed(2)}`;
}

window.confirmCashOrder = async function() {
    const currentOrder = getSavedOrder();
    if (currentOrder.length === 0) {
        alert('Tu pedido está vacío.');
        return;
    }

    const address = document.getElementById('shipping-address').value.trim();
    const phone = document.getElementById('client-phone').value.trim();
    if (!address || !phone) {
        alert('Por favor ingresa tu dirección de envío y teléfono antes de confirmar tu pedido.');
        return;
    }

    await processOrderWithPaymentMethod('Efectivo / Contra Entrega');
    document.getElementById('shipping-address').value = '';
    document.getElementById('client-phone').value = '';
};

window.openCardModal = function() {
    const currentOrder = getSavedOrder();
    if (currentOrder.length === 0) {
        alert('Tu pedido está vacío.');
        return;
    }
    
    const address = document.getElementById('shipping-address').value.trim();
    const phone = document.getElementById('client-phone').value.trim();
    if (!address || !phone) {
        alert('Por favor ingresa tu dirección de envío y teléfono antes de proceder al pago.');
        return;
    }

    const grandTotal = currentOrder.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const totalDisplay = document.getElementById('payment-total-display');
    if (totalDisplay) totalDisplay.textContent = `$${grandTotal.toFixed(2)}`;

    document.getElementById('order-modal').classList.add('hidden');
    document.getElementById('card-payment-modal').classList.remove('hidden');
}

window.closeCardModal = function() {
    document.getElementById('card-payment-modal').classList.add('hidden');
}

function setupCardPaymentForm() {
    const form = document.getElementById('card-payment-form');
    if (!form) return;

    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await processOrderWithPaymentMethod('Transferencia / Mercado Pago (SPEI)');
        closeCardModal();
        newForm.reset();
    });
}

async function processOrderWithPaymentMethod(method) {
    const currentOrder = getSavedOrder();
    const address = document.getElementById('shipping-address').value.trim();
    const phone = document.getElementById('client-phone').value.trim();
    const session = JSON.parse(localStorage.getItem('glam_user_session'));

    const orderPayload = {
        clientEmail: session ? session.email : 'cliente@glamchic.com',
        clientName: session ? session.name : 'Cliente Invitado',
        shippingAddress: address,
        clientPhone: phone,
        paymentMethod: method,
        items: currentOrder,
        total: currentOrder.reduce((sum, item) => sum + (item.price * item.quantity), 0),
        status: 'Pendiente'
    };

    try {
        const response = await fetch(`${API_URL}/api/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(orderPayload)
        });

        if (response.ok) {
            alert(`¡Pedido procesado con éxito vía ${method}! Registrado correctamente.`);
            localStorage.setItem('glam_saved_order', JSON.stringify([]));
            updateOrderBadge();
            document.getElementById('order-modal').classList.add('hidden');
        } else {
            alert('Error al registrar el pedido en el servidor.');
        }
    } catch (err) {
        alert('No se pudo conectar con el servidor.');
    }
}

window.downloadCatalogPDF = async function() {
    try {
        const { jsPDF } = window.jspdf || {};
        if (!jsPDF) {
            alert("La librería de PDF aún se está cargando. Intenta de nuevo.");
            return;
        }

        const doc = new jsPDF();
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(20);
        doc.setTextColor(219, 39, 119);
        doc.text("Boutique Glam Chic", 14, 18);
        
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.text("Catálogo Exclusivo de Prendas y Accesorios", 14, 24);
        doc.text(`Fecha: ${new Date().toLocaleDateString()}`, 14, 29);

        const products = getStoredProducts();
        if (!products || products.length === 0) {
            alert("No hay productos en el catálogo para exportar.");
            return;
        }

        const getImageDimensions = (url) => {
            return new Promise((resolve) => {
                const img = new Image();
                img.crossOrigin = "Anonymous";
                img.onload = function() {
                    const canvas = document.createElement("canvas");
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0);
                    resolve({
                        dataUrl: canvas.toDataURL("image/jpeg", 0.9),
                        width: img.width,
                        height: img.height
                    });
                };
                img.onerror = function() {
                    resolve(null);
                };
                img.src = url;
            });
        };

        let startX = 14;
        let startY = 38;
        let cardWidth = 88;
        let cardHeight = 85;
        let gapX = 10;
        let gapY = 12;

        for (let i = 0; i < products.length; i++) {
            const p = products[i];

            if (startY + cardHeight > 280) {
                doc.addPage();
                startY = 20;
            }

            let col = i % 2;
            let currentX = startX + col * (cardWidth + gapX);
            let currentY = startY + Math.floor(i / 2) * (cardHeight + gapY);

            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(currentX, currentY, cardWidth, cardHeight, 3, 3, "FD");

            let boxX = currentX + 4;
            let boxY = currentY + 4;
            let boxW = cardWidth - 8;
            let boxH = 42;

            if (p.image) {
                try {
                    const imgInfo = await getImageDimensions(p.image);
                    if (imgInfo) {
                        let ratio = Math.min(boxW / imgInfo.width, boxH / imgInfo.height);
                        let finalW = imgInfo.width * ratio;
                        let finalH = imgInfo.height * ratio;
                        
                        let offsetX = boxX + (boxW - finalW) / 2;
                        let offsetY = boxY + (boxH - finalH) / 2;

                        doc.addImage(imgInfo.dataUrl, 'JPEG', offsetX, offsetY, finalW, finalH);
                    }
                } catch (err) {
                    console.log("Error ajustando imagen:", err);
                }
            }

            doc.setFillColor(219, 39, 119);
            doc.roundedRect(currentX + cardWidth - 32, currentY + 6, 28, 6, 2, 2, "F");
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.setTextColor(255, 255, 255);
            doc.text((p.category || 'General').substring(0, 12), currentX + cardWidth - 30, currentY + 10);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);
            doc.setTextColor(30, 41, 59);
            doc.text((p.name || 'Sin nombre').substring(0, 28), currentX + 6, currentY + 54);

            doc.setFont("helvetica", "normal");
            doc.setFontSize(8);
            doc.setTextColor(100, 116, 139);
            const desc = p.description || (p.available !== false ? 'Disponible en boutique' : 'Agotado');
            doc.text(desc.substring(0, 38), currentX + 6, currentY + 61);

            doc.setDrawColor(226, 232, 240);
            doc.line(currentX + 6, currentY + 68, currentX + cardWidth - 6, currentY + 68);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(12);
            doc.setTextColor(219, 39, 119);
            doc.text(`$${(p.price || 0).toFixed(2)}`, currentX + 6, currentY + 77);

            doc.setFont("helvetica", "bold");
            doc.setFontSize(8);
            doc.setTextColor(p.available !== false ? 16 : 225, p.available !== false ? 185 : 29, p.available !== false ? 129 : 72);
            doc.text(p.available !== false ? 'DISPONIBLE' : 'AGOTADO', currentX + cardWidth - 26, currentY + 77);
        }

        doc.save("Catalogo_Boutique_Glam_Chic.pdf");
        showToast("Catálogo en tarjetas PDF descargado con éxito");

    } catch (error) {
        console.error("Error al generar PDF:", error);
        alert("Ocurrió un error al generar el PDF.");
    }
};

window.deleteOrder = async function(orderId) {
    if (!confirm('¿Estás seguro de eliminar este pedido del sistema?')) return;
    
    let serverDeleted = false;

    try {
        const response = await fetch(`${API_URL}/api/admin/orders/${orderId}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
            serverDeleted = true;
            showToast("Pedido eliminado del servidor correctamente");
        }
    } catch (e) {
        console.log("Servidor en pausa o inalcanzable, aplicando borrado visual...");
    }

    const tableBody = document.getElementById('admin-orders-table');
    if (tableBody) {
        try {
            const res = await fetch(`${API_URL}/api/admin/orders`);
            if (res.ok) {
                let orders = await res.json();
                orders = orders.filter(o => o._id !== orderId && o.id != orderId);
                
                tableBody.innerHTML = orders.map(o => `
                    <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                        <td class="p-4 font-mono text-xs text-pink-600">${o._id ? o._id.slice(-6) : 'S/N'}</td>
                        <td class="p-4 text-xs font-semibold">${o.clientName}</td>
                        <td class="p-4 text-xs">${o.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</td>
                        <td class="p-4 text-xs">${o.shippingAddress}</td>
                        <td class="p-4 font-bold text-xs">$${o.total.toFixed(2)}</td>
                        <td class="p-4 text-xs">
                            <select onchange="updateOrderStatus('${o._id}', this.value)" class="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-700">
                                <option value="Pendiente" ${o.status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                                <option value="Pagado y Confirmado" ${o.status === 'Pagado y Confirmado' ? 'selected' : ''}>Pagado y Confirmado</option>
                                <option value="En Camino" ${o.status === 'En Camino' ? 'selected' : ''}>En Camino</option>
                                <option value="Entregado" ${o.status === 'Entregado' ? 'selected' : ''}>Entregado</option>
                            </select>
                        </td>
                        <td class="p-4 text-center">
                            <button onclick="deleteOrder('${o._id}')" class="px-3 py-1.5 bg-red-100 text-red-700 rounded-xl text-xs font-semibold hover:bg-red-200 transition-colors" title="Eliminar pedido">
                                <i class="fas fa-trash-alt"></i>
                            </button>
                        </td>
                    </tr>
                `).join('');

                if (!serverDeleted) {
                    showToast("Pedido removido de la vista con éxito.");
                }
                return;
            }
        } catch (err) {
            console.error("Error al actualizar la tabla:", err);
        }
    }

    if (serverDeleted) {
        await loadAdminDashboardData();
    } else {
        window.location.reload();
    }
};

// GESTIÓN DE USUARIOS
window.loadAdminUsers = async function() {
    const tableBody = document.getElementById('admin-users-table');
    if (!tableBody) return;

    try {
        const response = await fetch(`${API_URL}/api/admin/users`);
        if (response.ok) {
            const users = await response.json();
            
            if (!Array.isArray(users) || users.length === 0) {
                tableBody.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-gray-400 text-xs">No hay usuarios registrados.</td></tr>`;
                return;
            }

            tableBody.innerHTML = users.map(u => `
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td class="p-4 font-semibold text-xs text-gray-800 dark:text-gray-200">${u.name || 'Sin nombre'}</td>
                    <td class="p-4 text-xs text-gray-500">${u.email}</td>
                    <td class="p-4 text-xs">
                        <select onchange="updateUserRole('${u._id}', this.value)" class="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-700">
                            <option value="client" ${u.role === 'client' ? 'selected' : ''}>Cliente</option>
                            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Administrador</option>
                        </select>
                    </td>
                    <td class="p-4 text-center">
                        <button onclick="deleteAdminUser('${u._id}')" class="px-3 py-1.5 bg-red-100 text-red-700 rounded-xl text-xs font-semibold hover:bg-red-200 transition-colors" title="Eliminar usuario">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) {
        console.log('Error al cargar usuarios:', e);
        tableBody.innerHTML = `<tr><td colspan="4" class="p-4 text-center text-red-400 text-xs">Error al conectar con el servidor para listar usuarios.</td></tr>`;
    }
};

function setupAdminUserForm() {
    const form = document.getElementById('admin-add-user-form');
    if (!form) return;

    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('adm-user-name').value.trim();
        const email = document.getElementById('adm-user-email').value.trim().toLowerCase();
        const password = document.getElementById('adm-user-pass').value.trim();
        const role = email.includes('admin') ? 'admin' : 'client';

        try {
            const response = await fetch(`${API_URL}/api/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, role })
            });

            const data = await response.json();
            if (response.ok) {
                showToast('Usuario registrado con éxito');
                newForm.reset();
                loadAdminUsers();
            } else {
                alert(data.error || 'Error al registrar el usuario.');
            }
        } catch (err) {
            alert('Error de conexión con el servidor.');
        }
    });
}

window.updateUserRole = async function(userId, newRole) {
    try {
        const response = await fetch(`${API_URL}/api/admin/users/${userId}/role`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: newRole })
        });

        if (response.ok) {
            showToast("Rol de usuario actualizado con éxito");
            loadAdminUsers();
        } else {
            alert("No se pudo actualizar el rol.");
        }
    } catch (e) {
        alert("Error de conexión con el servidor.");
    }
};

window.deleteAdminUser = async function(userId) {
    if (!confirm('¿Estás seguro de eliminar este usuario del sistema?')) return;

    try {
        const response = await fetch(`${API_URL}/api/admin/users/${userId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast("Usuario eliminado correctamente");
            loadAdminUsers();
        } else {
            alert("No se pudo eliminar el usuario.");
        }
    } catch (e) {
        alert("Error de conexión con el servidor.");
    }
};

function showToast(message) {
    let toast = document.getElementById('toast-notification');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toast-notification';
        toast.className = 'fixed bottom-5 right-5 bg-gray-900 text-white px-5 py-3 rounded-xl shadow-lg z-50 text-sm font-medium transition-opacity duration-300';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = '1';
    setTimeout(() => { toast.style.opacity = '0'; }, 2500);
}

function startAdminOrderNotifications() {
    setInterval(async () => {
        const session = JSON.parse(localStorage.getItem('glam_user_session'));
        if (!session || session.role !== 'admin') return;

        try {
            const response = await fetch(`${API_URL}/api/admin/orders`);
            if (response.ok) {
                const orders = await response.json();
                if (Array.isArray(orders)) {
                    if (lastKnownOrderCount === 0) {
                        lastKnownOrderCount = orders.length;
                        return;
                    }

                    if (orders.length > lastKnownOrderCount) {
                        showToast("Nuevo pedido recibido de un cliente");
                        loadAdminDashboardData();
                    }
                    lastKnownOrderCount = orders.length;
                }
            }
        } catch (e) {
            console.log("Comprobando nuevos pedidos en segundo plano...");
        }
    }, 20000);
}

function checkUserSession() {
    const session = JSON.parse(localStorage.getItem('glam_user_session'));
    const container = document.getElementById('auth-action-container');
    const catalogView = document.getElementById('catalog-view');
    const adminDashboard = document.getElementById('admin-dashboard');
    const clientNavTabs = document.getElementById('client-nav-tabs');

    if (!container) return;

    if (session) {
        container.innerHTML = `
            <div class="flex items-center space-x-3">
                <span class="text-xs font-semibold px-3 py-1.5 bg-pink-100 text-pink-700 rounded-xl">${session.name} (${session.role || 'cliente'})</span>
                <button onclick="logoutUser()" class="p-2.5 rounded-xl bg-gray-100 hover:bg-red-100 hover:text-red-600 transition-colors" title="Cerrar Sesión"><i class="fas fa-sign-out-alt"></i></button>
            </div>
        `;

        if (session.role === 'admin') {
            if (catalogView) catalogView.classList.add('hidden');
            if (adminDashboard) adminDashboard.classList.remove('hidden');
            if (clientNavTabs) clientNavTabs.classList.add('hidden');
            loadAdminDashboardData();
            loadAdminUsers();
        } else {
            if (catalogView) catalogView.classList.remove('hidden');
            if (adminDashboard) adminDashboard.classList.add('hidden');
            if (clientNavTabs) clientNavTabs.classList.remove('hidden');
        }
    } else {
        container.innerHTML = `<button id="open-auth-btn" class="bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 px-3.5 py-2 rounded-xl text-sm font-medium flex items-center space-x-2"><i class="fas fa-user"></i> <span>Iniciar Sesión</span></button>`;
        const btn = document.getElementById('open-auth-btn');
        if (btn) btn.addEventListener('click', openAuthModal);
        
        if (catalogView) catalogView.classList.remove('hidden');
        if (adminDashboard) adminDashboard.classList.add('hidden');
        if (clientNavTabs) clientNavTabs.classList.add('hidden');
    }
}

function openAuthModal() { document.getElementById('auth-modal').classList.remove('hidden'); }
function closeAuthModal() { document.getElementById('auth-modal').classList.add('hidden'); }

window.toggleAuthMode = function() {
    isRegistering = !isRegistering;
    const title = document.getElementById('auth-modal-title');
    const submitBtn = document.getElementById('auth-submit-btn');
    const nameField = document.getElementById('name-field-container');

    if (isRegistering) {
        title.textContent = 'Crear Cuenta';
        submitBtn.textContent = 'Registrarse';
        nameField.classList.remove('hidden');
    } else {
        title.textContent = 'Iniciar Sesión';
        submitBtn.textContent = 'Entrar';
        nameField.classList.add('hidden');
    }
}

window.logoutUser = function() {
    localStorage.removeItem('glam_user_session');
    window.location.reload();
}

function setupAuthForm() {
    const form = document.getElementById('auth-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const emailInput = document.getElementById('auth-email').value.trim().toLowerCase();
        const passwordInput = document.getElementById('auth-password').value.trim();
        const nameInput = document.getElementById('auth-name') ? document.getElementById('auth-name').value.trim() : '';

        const endpoint = isRegistering ? `${API_URL}/api/auth/register` : `${API_URL}/api/auth/login`;
        const payload = isRegistering 
            ? { name: nameInput, email: emailInput, password: passwordInput, role: emailInput.includes('admin') ? 'admin' : 'client' }
            : { email: emailInput, password: passwordInput };

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await response.json();

            if (response.ok) {
                if (isRegistering) {
                    alert('¡Registro exitoso! Ahora inicia sesión.');
                    toggleAuthMode();
                } else {
                    localStorage.setItem('glam_user_session', JSON.stringify(data.user));
                    closeAuthModal();
                    window.location.reload();
                }
            } else {
                alert(data.error || 'Ocurrió un error.');
            }
        } catch (err) {
            alert('Error de conexión con el servidor.');
        }
    });
}

function setupProductForm() {
    const form = document.getElementById('add-product-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newProd = {
            name: document.getElementById('prod-name').value.trim(),
            category: document.getElementById('prod-category').value,
            price: parseFloat(document.getElementById('prod-price').value),
            image: document.getElementById('prod-image').value.trim(),
            description: document.getElementById('prod-desc').value.trim(),
            available: document.getElementById('prod-available').value === 'true'
        };

        try {
            const response = await fetch(`${API_URL}/api/admin/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newProd)
            });
            if (response.ok) {
                form.reset();
                showToast('Producto guardado exitosamente');
                await fetchAndRenderProducts();
            }
        } catch (err) {
            alert('No se pudo guardar el producto.');
        }
    });
}

function setupBannerAdminForm() {
    const form = document.getElementById('banner-admin-form');
    if (!form) return;

    const newForm = form.cloneNode(true);
    form.parentNode.replaceChild(newForm, form);

    newForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            title: document.getElementById('banner-title').value.trim(),
            badge: document.getElementById('banner-badge').value.trim() || 'Promoción',
            subtitle: document.getElementById('banner-subtitle').value.trim(),
            videoUrl: document.getElementById('banner-video').value.trim()
        };

        try {
            showToast('Guardando anuncio...');
            const response = await fetch(`${API_URL}/api/admin/banner`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                showToast('Anuncio actualizado con éxito');
                await fetchAndRenderBanner();
                newForm.reset();
            } else {
                alert('Error al actualizar el anuncio.');
            }
        } catch (err) {
            alert('No se pudo conectar con el servidor.');
        }
    });
}

window.deleteProduct = async function(productId) {
    if (!confirm('¿Eliminar este producto?')) return;
    try {
        await fetch(`${API_URL}/api/admin/products/${productId}`, { method: 'DELETE' });
        await fetchAndRenderProducts();
        showToast('Producto eliminado');
    } catch (e) {
        alert('Error al eliminar.');
    }
}

window.loadAdminDashboardData = async function() {
    const tableBody = document.getElementById('admin-orders-table');
    const totalSalesEl = document.getElementById('kpi-total-sales');
    const totalOrdersEl = document.getElementById('kpi-total-orders');
    const pendingOrdersEl = document.getElementById('kpi-pending-orders');

    if (!tableBody) return;

    try {
        const response = await fetch(`${API_URL}/api/admin/orders`);
        const orders = await response.json();
        if (response.ok) {
            if (totalSalesEl) totalSalesEl.textContent = `$${orders.reduce((s, o) => s + o.total, 0).toFixed(2)}`;
            if (totalOrdersEl) totalOrdersEl.textContent = orders.length;
            if (pendingOrdersEl) pendingOrdersEl.textContent = orders.filter(o => o.status.includes('Pendiente')).length;
            renderSalesChart(orders);

            tableBody.innerHTML = orders.map(o => `
                <tr class="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td class="p-4 font-mono text-xs text-pink-600">${o._id ? o._id.slice(-6) : 'S/N'}</td>
                    <td class="p-4 text-xs font-semibold">${o.clientName}</td>
                    <td class="p-4 text-xs">${o.items.map(i => `${i.name} (x${i.quantity})`).join(', ')}</td>
                    <td class="p-4 text-xs">${o.shippingAddress}</td>
                    <td class="p-4 font-bold text-xs">$${o.total.toFixed(2)}</td>
                    <td class="p-4 text-xs">
                        <select onchange="updateOrderStatus('${o._id}', this.value)" class="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs font-semibold border border-gray-200 dark:border-gray-700">
                            <option value="Pendiente" ${o.status === 'Pendiente' ? 'selected' : ''}>Pendiente</option>
                            <option value="Pagado y Confirmado" ${o.status === 'Pagado y Confirmado' ? 'selected' : ''}>Pagado y Confirmado</option>
                            <option value="En Camino" ${o.status === 'En Camino' ? 'selected' : ''}>En Camino</option>
                            <option value="Entregado" ${o.status === 'Entregado' ? 'selected' : ''}>Entregado</option>
                        </select>
                    </td>
                    <td class="p-4 text-center">
                        <button onclick="deleteOrder('${o._id}')" class="px-3 py-1.5 bg-red-100 text-red-700 rounded-xl text-xs font-semibold hover:bg-red-200 transition-colors" title="Eliminar pedido">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </td>
                </tr>
            `).join('');
        }
    } catch (e) {
        console.log('Error al cargar pedidos del admin');
    }
}

window.updateOrderStatus = async function(orderId, newStatus) {
    try {
        const response = await fetch(`${API_URL}/api/admin/orders/${orderId}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: newStatus })
        });
        if (response.ok) {
            showToast("Estatus del pedido actualizado");
            loadAdminDashboardData();
        }
    } catch (e) {
        alert("Error al actualizar estatus.");
    }
};

function renderSalesChart(orders) {
    const ctx = document.getElementById('salesChart');
    if (!ctx) return;
    if (salesChartInstance) salesChartInstance.destroy();
    salesChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: orders.map(o => new Date(o.createdAt).toLocaleDateString()),
            datasets: [{ data: orders.map(o => o.total), backgroundColor: 'rgba(219, 39, 119, 0.7)' }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
    });
}

function setupOrderModal() {
    const modal = document.getElementById('order-modal');
    const openBtn = document.getElementById('open-order-btn');
    const closeBtn = document.getElementById('close-order-btn');
    if (!modal || !openBtn) return;
    openBtn.addEventListener('click', () => { renderOrderModalContent(); modal.classList.remove('hidden'); });
    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
}

function setupThemeToggle() {
    const toggleBtn = document.getElementById('theme-toggle');
    const themeIcon = document.getElementById('theme-icon');
    const htmlElement = document.documentElement;
    if (!toggleBtn) return;

    toggleBtn.addEventListener('click', () => {
        htmlElement.classList.toggle('dark');
        themeIcon.className = htmlElement.classList.contains('dark') ? 'fas fa-sun text-yellow-400' : 'fas fa-moon text-gray-700';
    });
}

function setupFilters() {
    const searchInput = document.getElementById('search-input');
    const categoryFilter = document.getElementById('category-filter');
    if (!searchInput) return;

    const filterHandler = () => {
        const query = searchInput.value.toLowerCase();
        const cat = categoryFilter.value;
        const filtered = getStoredProducts().filter(p => 
            (p.name.toLowerCase().includes(query)) && (cat === 'all' || p.category === cat)
        );
        renderCatalog(filtered);
    };
    searchInput.addEventListener('input', filterHandler);
    categoryFilter.addEventListener('change', filterHandler);
}

function setupChatbot() {
    const toggleBtn = document.getElementById('chatbot-toggle-btn');
    const closeBtn = document.getElementById('chatbot-close-btn');
    const windowEl = document.getElementById('chatbot-window');
    const sendBtn = document.getElementById('chatbot-send-btn');
    const inputEl = document.getElementById('chatbot-input');
    const messagesEl = document.getElementById('chatbot-messages');

    if (!toggleBtn) return;

    toggleBtn.onclick = () => windowEl.classList.toggle('hidden');
    closeBtn.onclick = () => windowEl.classList.add('hidden');

    const addMsg = (text, sender) => {
        const div = document.createElement('div');
        div.className = `flex ${sender === 'user' ? 'justify-end' : 'justify-start'}`;
        div.innerHTML = `<div class="p-3 rounded-2xl max-w-[85%] text-xs shadow-sm ${sender === 'user' ? 'bg-pink-600 text-white rounded-br-none' : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-100 dark:border-gray-700 rounded-bl-none'}">${text}</div>`;
        messagesEl.appendChild(div);
        messagesEl.scrollTop = messagesEl.scrollHeight;
    };

    const generateBotResponse = (userQuery) => {
        const query = userQuery.toLowerCase();
        const products = getStoredProducts();

        if (query.includes('hola') || query.includes('buenos dias') || query.includes('buenas tardes') || query.includes('saludos')) {
            return '¡Hola! Bienvenida a <b>Boutique Glam Chic</b>. ¿Qué prenda o accesorio estás buscando hoy?';
        }

        if (query.includes('catalogo') || query.includes('ropa') || query.includes('vestido') || query.includes('tienen') || query.includes('productos')) {
            if (products.length === 0) return 'Actualmente estamos actualizando nuestro inventario, ¡pero tenemos novedades exclusivas muy pronto!';
            const list = products.slice(0, 4).map(p => `• <b>${p.name}</b> ($${p.price.toFixed(2)})`).join('<br>');
            return `¡Claro! Aquí tienes algunas de nuestras prendas destacadas:<br>${list}<br><br>Puedes explorar todo el catálogo arriba en la tienda.`;
        }

        const matchedProduct = products.find(p => query.includes(p.name.toLowerCase()) || query.includes(p.category.toLowerCase()));
        if (matchedProduct) {
            return `¡Sí tenemos disponible! <b>${matchedProduct.name}</b> de la categoría <i>${matchedProduct.category}</i> tiene un precio de <b>$${matchedProduct.price.toFixed(2)}</b>. ¿Te gustaría añadirlo al pedido?`;
        }

        if (query.includes('pago') || query.includes('tarjeta') || query.includes('efectivo') || query.includes('pagar')) {
            return 'Aceptamos tarjetas de crédito y débito de forma segura y efectivo o contra entrega al recibir tu pedido.';
        }

        if (query.includes('envio') || query.includes('entrega') || query.includes('cuanto tarda')) {
            return 'Realizamos entregas locales y envíos rápidos. Puedes ingresar tu dirección al momento de finalizar tu pedido en el carrito.';
        }

        if (query.includes('contacto') || query.includes('whatsapp') || query.includes('atencion') || query.includes('humano')) {
            return 'Claro que sí, puedes contactarnos directamente con nuestro equipo de atención al cliente o escribirnos al teléfono <b>+52 899 543 2261</b>.';
        }

        return 'Entiendo perfectamente. Para ayudarte mejor con tu estilo y compras en Boutique Glam Chic, puedes revisar nuestro catálogo o escribirnos si buscas alguna prenda en especial.';
    };

    const handleSend = () => {
        const text = inputEl.value.trim();
        if (!text) return;
        
        addMsg(text, 'user');
        inputEl.value = '';

        const typingId = 'typing-' + Date.now();
        const typingDiv = document.createElement('div');
        typingDiv.id = typingId;
        typingDiv.className = 'flex justify-start';
        typingDiv.innerHTML = `<div class="p-3 rounded-2xl bg-white dark:bg-gray-800 text-gray-400 text-xs border border-gray-100 dark:border-gray-700 italic">GlamBot está escribiendo...</div>`;
        messagesEl.appendChild(typingDiv);
        messagesEl.scrollTop = messagesEl.scrollHeight;

        setTimeout(() => {
            const typingElement = document.getElementById(typingId);
            if (typingElement) typingElement.remove();
            
            const botReply = generateBotResponse(text);
            addMsg(botReply, 'bot');
        }, 800);
    };

    sendBtn.onclick = handleSend;
    inputEl.onkeypress = (e) => { if (e.key === 'Enter') handleSend(); };
}

function monitorConnection() {
    const banner = document.getElementById('offline-banner');
    if (!banner) return;

    const updateStatus = () => {
        const isOffline = !navigator.onLine;
        banner.classList.toggle('hidden', !isOffline);
        if (!isOffline && isGameRunning) {
            stopOfflineGame();
        }
    };

    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);
    updateStatus();
}

window.startOfflineGame = function() {
    const gameContainer = document.getElementById('offline-game-container');
    const overlay = document.getElementById('game-start-overlay');
    if (!gameContainer) return;

    gameContainer.classList.remove('hidden');
    if (overlay) overlay.classList.add('hidden');

    isGameRunning = true;
    matchedPairs = 0;
    flippedCards = [];
    lockBoard = false;

    updateMemoryScore();

    let deck = [...clothingItems, ...clothingItems];
    deck.sort(() => Math.random() - 0.5);

    const grid = document.getElementById('memory-grid');
    if (!grid) return;

    grid.innerHTML = deck.map((item, index) => `
        <div onclick="flipMemoryCard(this, '${item.name}')" data-name="${item.name}" class="memory-card h-16 bg-gray-700 hover:bg-gray-600 rounded-lg flex items-center justify-center cursor-pointer transition-all text-white text-lg select-none border border-gray-600">
            <i class="fas fa-question text-pink-400"></i>
        </div>
    `).join('');
};

window.flipMemoryCard = function(cardElement, name) {
    if (!isGameRunning || lockBoard) return;
    if (cardElement.classList.contains('matched') || cardElement.classList.contains('flipped')) return;

    cardElement.classList.add('flipped');
    
    const found = clothingItems.find(i => i.name === name);
    cardElement.innerHTML = `<i class="fas ${found ? found.icon : 'fa-star'} text-pink-400 text-xl"></i>`;

    flippedCards.push({ element: cardElement, name: name });

    if (flippedCards.length === 2) {
        lockBoard = true;
        setTimeout(checkMemoryMatch, 800);
    }
};

function checkMemoryMatch() {
    const [card1, card2] = flippedCards;

    if (card1.name === card2.name) {
        card1.element.classList.add('matched');
        card2.element.classList.add('matched');
        card1.element.classList.remove('flipped');
        card2.element.classList.remove('flipped');
        card1.element.style.background = '#be185d';
        card2.element.style.background = '#be185d';
        matchedPairs++;
        updateMemoryScore();

        if (matchedPairs === clothingItems.length) {
            setTimeout(() => {
                alert('¡Felicidades! Completaste el memorama de ropa.');
            }, 300);
        }
    } else {
        card1.element.classList.remove('flipped');
        card2.element.classList.remove('flipped');
        card1.element.innerHTML = `<i class="fas fa-question text-pink-400"></i>`;
        card2.element.innerHTML = `<i class="fas fa-question text-pink-400"></i>`;
    }

    flippedCards = [];
    lockBoard = false;
}

function updateMemoryScore() {
    const scoreEl = document.getElementById('memory-score');
    if (scoreEl) {
        scoreEl.textContent = `Pares encontrados: ${matchedPairs} / ${clothingItems.length}`;
    }
}

function stopOfflineGame() {
    isGameRunning = false;
    const gameContainer = document.getElementById('offline-game-container');
    const overlay = document.getElementById('game-start-overlay');
    if (gameContainer) gameContainer.classList.add('hidden');
    if (overlay) overlay.classList.remove('hidden');
}

window.switchClientView = function(view) {
    const catalogView = document.getElementById('products-section');
    const historyView = document.getElementById('client-history-section');
    const wishlistView = document.getElementById('client-wishlist-section');
    
    const catBtn = document.getElementById('tab-catalog-btn');
    const histBtn = document.getElementById('tab-history-btn');
    const wishBtn = document.getElementById('tab-wishlist-btn');

    if (!catalogView) return;

    catalogView.classList.add('hidden');
    if (historyView) historyView.classList.add('hidden');
    if (wishlistView) wishlistView.classList.add('hidden');

    const defaultBtnClass = 'px-5 py-2.5 rounded-xl font-medium text-sm bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 transition-colors';
    const activeBtnClass = 'px-5 py-2.5 rounded-xl font-medium text-sm bg-pink-600 text-white shadow-sm transition-colors';

    if (catBtn) catBtn.className = defaultBtnClass;
    if (histBtn) histBtn.className = defaultBtnClass;
    if (wishBtn) wishBtn.className = defaultBtnClass;

    if (view === 'catalog') {
        catalogView.classList.remove('hidden');
        if (catBtn) catBtn.className = activeBtnClass;
    } else if (view === 'history') {
        if (historyView) historyView.classList.remove('hidden');
        if (histBtn) histBtn.className = activeBtnClass;
        loadClientOrders();
    } else if (view === 'wishlist') {
        if (wishlistView) wishlistView.classList.remove('hidden');
        if (wishBtn) wishBtn.className = activeBtnClass;
        renderWishlist();
    }
}

async function loadClientOrders() {
    const session = JSON.parse(localStorage.getItem('glam_user_session'));
    const container = document.getElementById('client-orders-container');
    if (!container) return;

    if (!session) {
        container.innerHTML = `<p class="text-xs text-gray-400">Inicia sesión para ver tu historial de pedidos.</p>`;
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/orders/client/${session.email}`);
        if (!response.ok) throw new Error('Error al conectar');

        const orders = await response.json();
        if (!Array.isArray(orders) || orders.length === 0) {
            container.innerHTML = `<p class="text-xs text-gray-400">No tienes pedidos registrados todavía.</p>`;
            return;
        }

        window._clientOrdersCache = orders;

        container.innerHTML = orders.map(o => `
            <div class="p-4 rounded-2xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 flex justify-between items-center text-xs shadow-sm">
                <div class="space-y-1">
                    <span class="font-bold text-pink-600 text-sm">Pedido #${o._id ? o._id.slice(-6) : 'S/N'}</span>
                    <p class="text-gray-500 dark:text-gray-400">Fecha: ${new Date(o.createdAt).toLocaleDateString()}</p>
                    <span class="inline-block px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-700">${o.status || 'Pendiente'}</span>
                </div>
                <div class="text-right space-y-2">
                    <span class="font-extrabold text-sm block">$${o.total ? o.total.toFixed(2) : '0.00'}</span>
                    <button onclick="openClientOrderDetail('${o._id}')" class="px-3 py-1.5 bg-pink-50 dark:bg-gray-700 text-pink-600 dark:text-pink-400 hover:bg-pink-100 font-semibold rounded-xl transition-colors">
                        <i class="fas fa-eye mr-1"></i> Ver Detalle
                    </button>
                </div>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = `<p class="text-xs text-gray-400">Tus pedidos recientes se mostrarán aquí cuando el servidor responda.</p>`;
    }
}

window.openClientOrderDetail = function(orderId) {
    const orders = window._clientOrdersCache || [];
    const order = orders.find(o => o._id === orderId);
    if (!order) return;

    const contentContainer = document.getElementById('client-order-detail-content');
    if (!contentContainer) return;

    const itemsHtml = order.items.map(i => `
        <div class="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-700 last:border-0">
            <div class="flex items-center space-x-3">
                <img src="${i.image}" alt="${i.name}" class="w-12 h-12 object-cover rounded-xl border border-gray-100 dark:border-gray-700">
                <div>
                    <h4 class="font-semibold text-gray-800 dark:text-gray-200">${i.name}</h4>
                    <p class="text-gray-500 dark:text-gray-400">Cantidad: ${i.quantity} x $${i.price.toFixed(2)}</p>
                </div>
            </div>
            <span class="font-bold text-pink-600 text-sm">$${(i.price * i.quantity).toFixed(2)}</span>
        </div>
    `).join('');

    contentContainer.innerHTML = `
        <div class="bg-gray-50 dark:bg-gray-900 p-4 rounded-2xl space-y-1.5 border border-gray-100 dark:border-gray-700">
            <p><strong>Estatus:</strong> <span class="text-pink-600 font-bold">${order.status}</span></p>
            <p><strong>Método de Pago:</strong> ${order.paymentMethod || 'Efectivo / Transferencia'}</p>
            <p><strong>Dirección de Envío:</strong> ${order.shippingAddress || 'N/A'}</p>
            <p><strong>Teléfono:</strong> ${order.clientPhone || 'N/A'}</p>
        </div>
        <h4 class="font-bold text-sm text-gray-800 dark:text-gray-100 mt-4 mb-2">Artículos del Pedido:</h4>
        <div class="space-y-1 divide-y divide-gray-100 dark:divide-gray-700">
            ${itemsHtml}
        </div>
        <div class="pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center text-sm font-extrabold">
            <span>Total Pagado:</span>
            <span class="text-pink-600 text-base">$${order.total.toFixed(2)}</span>
        </div>
    `;

    document.getElementById('client-order-detail-modal').classList.remove('hidden');
};

window.closeClientOrderDetailModal = function() {
    document.getElementById('client-order-detail-modal').classList.add('hidden');
};

document.addEventListener('DOMContentLoaded', () => { initializeApp(); });

// --- REGISTRO DE SERVICE WORKER E INSTALACIÓN DE PWA ---
let deferredInstallPrompt = null;

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then((reg) => console.log('Service Worker registrado:', reg.scope))
            .catch((err) => console.error('Error al registrar Service Worker:', err));
    });
}

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
});

window.triggerPWAInstall = async function() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const { outcome } = await deferredInstallPrompt.userChoice;
        if (outcome === 'accepted') {
            deferredInstallPrompt = null;
        }
        return;
    }

    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const instructions = document.getElementById('install-pwa-instructions');
    const modal = document.getElementById('install-pwa-modal');
    if (!instructions || !modal) return;

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isStandalone) {
        instructions.innerHTML = '<p class="font-semibold text-pink-600">¡La aplicación ya está instalada en tu dispositivo!</p>';
    } else if (isIOS) {
        instructions.innerHTML = `
            <p class="font-semibold">Para instalar en iPhone o iPad (Safari):</p>
            <ol class="list-decimal list-inside space-y-1">
                <li>Toca el botón <strong>Compartir</strong> en la barra inferior.</li>
                <li>Selecciona <strong>"Agregar a inicio"</strong>.</li>
                <li>Toca <strong>"Agregar"</strong> arriba a la derecha.</li>
            </ol>
        `;
    } else {
        instructions.innerHTML = `
            <p class="font-semibold">Para instalar en Android o Computadora:</p>
            <ol class="list-decimal list-inside space-y-1">
                <li>Abre el menú del navegador (los tres puntos <strong>⋮</strong>).</li>
                <li>Selecciona <strong>"Instalar aplicación"</strong> o <strong>"Agregar a la pantalla principal"</strong>.</li>
            </ol>
        `;
    }
    modal.classList.remove('hidden');
};

window.closeInstallPWAModal = function() {
    const modal = document.getElementById('install-pwa-modal');
    if (modal) modal.classList.add('hidden');
};
