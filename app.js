/* ===== ECOSTOCK APP LOGIC ===== */

const API_BASE = "http://localhost:3000";

// State Management
let currentState = {
    user: null,
    inventory: []
};

let inventoryChart = null;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    checkSession();
    setupEventListeners();
    initTheme();
});

function initTheme() {
    const savedTheme = localStorage.getItem('theme');
    const toggle = document.getElementById('darkModeToggle');
    
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        if (toggle) toggle.checked = true;
    }
    
    if (toggle) {
        toggle.addEventListener('change', () => {
            document.body.classList.toggle('dark-mode');
            const isDark = document.body.classList.contains('dark-mode');
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            if (inventoryChart) renderAnalyticsChart(); // Redraw chart for theme
        });
    }
}

function checkSession() {
    const token = localStorage.getItem("token");
    const email = localStorage.getItem("email");
    
    if (token && email) {
        currentState.user = { email, token };
        showApp();
    } else {
        showLogin();
    }
}

function showLogin() {
    console.log("Showing login...");
    const loginSection = document.getElementById("loginSection");
    const appContainer = document.getElementById("appContainer");
    
    loginSection.style.display = "flex";
    loginSection.style.opacity = "1";
    appContainer.style.display = "none";
    
    if (window.gsap) {
        gsap.from(".login-card", {
            duration: 1,
            y: 50,
            opacity: 0,
            ease: "power4.out"
        });
    } else {
        console.warn("GSAP not loaded, using fallback visibility");
    }
}

function showApp() {
    console.log("Showing app...");
    document.getElementById("loginSection").style.display = "none";
    document.getElementById("appContainer").style.display = "flex";
    document.getElementById("userEmail").textContent = currentState.user.email;
    
    navigate('home');
    
    gsap.from(".sidebar", {
        duration: 0.8,
        x: -100,
        opacity: 0,
        ease: "power3.out"
    });
    
    gsap.from(".main-content", {
        duration: 0.8,
        y: 20,
        opacity: 0,
        delay: 0.2,
        ease: "power3.out"
    });
}

function setupEventListeners() {
    // Nav Links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            const section = e.currentTarget.getAttribute('data-section');
            if (section) navigate(section);
        });
    });
}

function navigate(sectionId) {
    // Update Nav UI
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.getAttribute('data-section') === sectionId);
    });

    // Hide all sections
    document.querySelectorAll('.app-section').forEach(section => {
        section.style.display = 'none';
    });

    // Show target section
    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.style.display = 'block';
        
        // Animation
        gsap.from(targetSection.children, {
            duration: 0.6,
            y: 20,
            opacity: 0,
            stagger: 0.1,
            ease: "power2.out"
        });

        if (sectionId === 'inventory' || sectionId === 'home' || sectionId === 'analytics') {
            loadInventory();
        }
    }
}

/* ===== AUTH ===== */

async function login() {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const errorEl = document.getElementById("loginError");
    
    if (!email || !password) {
        showToast("Por favor completa todos los campos", "danger");
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (res.ok) {
            localStorage.setItem("token", data.token);
            localStorage.setItem("email", email);
            currentState.user = { email, token: data.token };
            showApp();
        } else {
            errorEl.textContent = data.msg;
            gsap.to(".login-card", { x: 10, duration: 0.1, repeat: 5, yoyo: true });
        }
    } catch (error) {
        console.error(error);
        showToast("Error de conexión", "danger");
    }
}

async function register() {
    const email = document.getElementById("regEmail").value;
    const password = document.getElementById("regPassword").value;
    
    if (!email || !password) {
        showToast("Por favor completa todos los campos", "danger");
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (res.ok) {
            showToast("Registro exitoso. ¡Inicia sesión!", "success");
            toggleAuthMode();
        } else {
            showToast(data.msg, "danger");
        }
    } catch (error) {
        showToast("Error en el registro", "danger");
    }
}

function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("email");
    location.reload();
}

async function changePassword() {
    const currentPassword = document.getElementById("currentPass").value;
    const newPassword = document.getElementById("newPass").value;
    const token = localStorage.getItem("token");

    if (!currentPassword || !newPassword) {
        showToast("Completa ambos campos", "warning");
        return;
    }

    if (newPassword.length < 6) {
        showToast("La nueva contraseña debe tener al menos 6 caracteres", "warning");
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/change-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "authorization": token
            },
            body: JSON.stringify({ currentPassword, newPassword })
        });

        const data = await res.json();
        if (res.ok) {
            showToast(data.msg, "success");
            document.getElementById("currentPass").value = "";
            document.getElementById("newPass").value = "";
        } else {
            showToast(data.msg, "danger");
        }
    } catch (error) {
        showToast("Error de conexión", "danger");
    }
}

function toggleAuthMode() {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    
    if (loginForm.style.display === "none") {
        loginForm.style.display = "block";
        registerForm.style.display = "none";
    } else {
        loginForm.style.display = "none";
        registerForm.style.display = "block";
    }
    
    gsap.from(".login-card", { opacity: 0, scale: 0.95, duration: 0.4 });
}

/* ===== INVENTORY ===== */

async function loadInventory() {
    const token = localStorage.getItem("token");
    try {
        const res = await fetch(`${API_BASE}/products`, {
            headers: { "authorization": token }
        });
        
        if (res.status === 401) return logout();
        
        const data = await res.json();
        currentState.inventory = data; // Save to state
        
        renderInventory(data);
        updateDashboard();
        if (document.getElementById('analytics').style.display !== 'none') {
            renderAnalyticsChart();
        }
    } catch (error) {
        console.error(error);
    }
}

function updateDashboard() {
    const total = currentState.inventory.length;
    const expired = currentState.inventory.filter(p => p.status === "Vencido").length;
    const upcoming = currentState.inventory.filter(p => p.status === "Próximo a vencer").length;
    const safe = currentState.inventory.filter(p => p.status === "Seguro").length;

    // Update Totals
    document.getElementById("totalStock").textContent = total;
    
    // Update Alerts
    const alertEl = document.getElementById("stockAlert");
    if (expired > 0) {
        alertEl.textContent = `Atención: ${expired} productos vencidos.`;
        alertEl.style.color = "var(--danger)";
    } else if (upcoming > 0) {
        alertEl.textContent = `${upcoming} productos próximos a vencer.`;
        alertEl.style.color = "var(--warning)";
    } else {
        alertEl.textContent = "Todo el inventario está al día.";
        alertEl.style.color = "var(--text-secondary)";
    }

    // Update Efficiency
    const efficiency = total > 0 ? Math.round((safe / total) * 100) : 0;
    document.getElementById("efficiencyRate").textContent = `${efficiency}%`;
    
    const statusEl = document.getElementById("efficiencyStatus");
    if (efficiency > 80) {
        statusEl.textContent = "Excelente";
        statusEl.style.color = "var(--success)";
    } else if (efficiency > 50) {
        statusEl.textContent = "Bueno";
        statusEl.style.color = "var(--accent)";
    } else {
        statusEl.textContent = "Crítico";
        statusEl.style.color = "var(--danger)";
    }
}

function renderAnalyticsChart() {
    const ctx = document.getElementById('inventoryChart').getContext('2d');
    
    const stats = {
        "Seguro": currentState.inventory.filter(p => p.status === "Seguro").length,
        "Próximo a vencer": currentState.inventory.filter(p => p.status === "Próximo a vencer").length,
        "Vencido": currentState.inventory.filter(p => p.status === "Vencido").length
    };

    if (inventoryChart) {
        inventoryChart.destroy();
    }

    inventoryChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Seguro', 'Próximo a Vencer', 'Vencido'],
            datasets: [{
                label: 'Cantidad de Productos',
                data: [stats["Seguro"], stats["Próximo a vencer"], stats["Vencido"]],
                backgroundColor: [
                    'rgba(52, 199, 89, 0.6)', // Success
                    'rgba(255, 149, 0, 0.6)', // Warning
                    'rgba(255, 59, 48, 0.6)'  // Danger
                ],
                borderColor: [
                    '#34c759',
                    '#ff9500',
                    '#ff3b30'
                ],
                borderWidth: 1,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        display: false
                    }
                },
                x: {
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

function renderInventory(products) {
    const body = document.getElementById("inventoryBody");
    body.innerHTML = "";
    
    products.forEach(p => {
        const tr = document.createElement("tr");
        
        let statusClass = "status-safe";
        if (p.status === "Vencido") statusClass = "status-danger";
        else if (p.status === "Próximo a vencer") statusClass = "status-warning";

        tr.innerHTML = `
            <td><strong>${p.name}</strong></td>
            <td>${p.date}</td>
            <td><span class="status-pill ${statusClass}">${p.status}</span></td>
            <td>
                <button onclick="deleteProduct(${p.id})" style="padding: 8px 12px; background: none; color: var(--danger); font-size: 14px;">Eliminar</button>
            </td>
        `;
        body.appendChild(tr);
    });
}

async function addProduct() {
    const name = document.getElementById("prodName").value;
    const date = document.getElementById("prodDate").value;
    const token = localStorage.getItem("token");

    if (!name || !date) {
        showToast("Datos incompletos", "warning");
        return;
    }

    // Logic for status
    let expiry = new Date(date);
    let today = new Date();
    today.setHours(0,0,0,0);
    let diff = Math.ceil((expiry - today)/(1000*60*60*24));
    let status = "Seguro";
    if(diff < 0) status = "Vencido";
    else if(diff <= 3) status = "Próximo a vencer";

    try {
        const res = await fetch(`${API_BASE}/products`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "authorization": token
            },
            body: JSON.stringify({ name, date, status })
        });

        if (res.ok) {
            document.getElementById("prodName").value = "";
            document.getElementById("prodDate").value = "";
            loadInventory();
            showToast("Producto agregado", "success");
        }
    } catch (error) {
        showToast("Error al guardar", "danger");
    }
}

async function deleteProduct(id) {
    if (!confirm("¿Eliminar este producto?")) return;
    
    const token = localStorage.getItem("token");
    try {
        const res = await fetch(`${API_BASE}/products/${id}`, {
            method: "DELETE",
            headers: { "authorization": token }
        });
        
        if (res.ok) {
            loadInventory();
            showToast("Eliminado", "success");
        }
    } catch (error) {
        showToast("Error al eliminar", "danger");
    }
}

/* ===== UI UTILS ===== */

function showToast(msg, type = "success") {
    const toast = document.createElement("div");
    toast.style.cssText = `
        position: fixed;
        bottom: 30px;
        right: 30px;
        padding: 16px 24px;
        background: white;
        color: var(--text-primary);
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.15);
        border-left: 5px solid var(--${type});
        z-index: 2000;
        font-weight: 600;
        transform: translateY(100px);
        opacity: 0;
    `;
    toast.textContent = msg;
    document.body.appendChild(toast);
    
    gsap.to(toast, {
        y: 0,
        opacity: 1,
        duration: 0.5,
        ease: "back.out(1.7)"
    });
    
    setTimeout(() => {
        gsap.to(toast, {
            y: 100,
            opacity: 0,
            duration: 0.5,
            onComplete: () => toast.remove()
        });
    }, 3000);
}
