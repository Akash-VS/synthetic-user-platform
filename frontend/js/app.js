
document.addEventListener("DOMContentLoaded", () => {

    const navbar = document.getElementById("navbar");
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    const heroVideo = document.querySelector(".hero-video");

    
    // Mobile navigation
    menuToggle?.addEventListener("click", () => {
        navLinks.classList.toggle("open");

        const expanded = navLinks.classList.contains("open");
        menuToggle.setAttribute("aria-expanded", String(expanded));
    });

    navLinks?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            navLinks.classList.remove("open");
            menuToggle?.setAttribute("aria-expanded", "false");
        });
    });

    // Footer year
    const year = document.getElementById("year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // Video fallback
    if (heroVideo) {
        heroVideo.play().catch(() => {
            console.info("Video autoplay was blocked by the browser.");
        });

        heroVideo.addEventListener("error", () => {
            console.error("Hero video could not be loaded. Check intro.mp4.");
        });
    }

});


document.addEventListener("DOMContentLoaded", () => {

    const navbar = document.getElementById("navbar");
    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    const heroVideo = document.querySelector(".hero-video");

    // Navbar appears as a floating bar after scrolling
    function updateNavbar() {
        if (!navbar) return;

        if (window.scrollY > 100) {
            navbar.classList.add("navbar-scrolled");
        } else {
            navbar.classList.remove("navbar-scrolled");
        }
    }

    updateNavbar();

    window.addEventListener("scroll", updateNavbar, {
        passive: true
    });

    // Mobile navigation
    menuToggle?.addEventListener("click", () => {
        navLinks?.classList.toggle("open");

        const expanded = navLinks?.classList.contains("open");

        menuToggle.setAttribute(
            "aria-expanded",
            String(expanded)
        );
    });

    navLinks?.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", () => {
            navLinks.classList.remove("open");
            menuToggle?.setAttribute("aria-expanded", "false");
        });
    });

    // Footer year
    const year = document.getElementById("year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // Hero video
    if (heroVideo) {
        heroVideo.play().catch(() => {
            console.info("Browser prevented video autoplay.");
        });

        heroVideo.addEventListener("error", () => {
            console.error("Hero video could not be loaded.");
        });
    }

});
