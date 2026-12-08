
document.addEventListener("DOMContentLoaded", () => {

    // Scroll reveal animation
    const revealElements = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {

        const observer = new IntersectionObserver((entries, obs) => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    obs.unobserve(entry.target);
                }

            });

        }, {
            threshold: 0.12,
            rootMargin: "0px 0px -35px 0px"
        });

        revealElements.forEach(element => {
            observer.observe(element);
        });

    } else {
        revealElements.forEach(element => {
            element.classList.add("visible");
        });
    }

    // Stagger cards inside grids
    document.querySelectorAll(
        ".problem-grid, .features-grid"
    ).forEach(grid => {

        const cards = grid.querySelectorAll(".reveal");

        cards.forEach((card, index) => {
            card.style.transitionDelay = `${(index % 4) * 100}ms`;
        });

    });

    // Active navigation based on visible sections
    const sections = document.querySelectorAll(
        "main section[id]"
    );

    const links = document.querySelectorAll(
        ".nav-links a"
    );

    if ("IntersectionObserver" in window) {

        const sectionObserver = new IntersectionObserver(entries => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    links.forEach(link => {
                        link.classList.toggle(
                            "active",
                            link.getAttribute("href") === `#${entry.target.id}`
                        );
                    });

                }

            });

        }, {
            threshold: 0.35
        });

        sections.forEach(section => {
            sectionObserver.observe(section);
        });

    }

});
