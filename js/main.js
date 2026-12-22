(() => {
    'use strict';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const EASE_OUT = 'cubic-bezier(0.2, 0.7, 0.2, 1)';
    const supportsWAAPI = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';

    /* ---------------------------------------------------------------
       Scroll reveal
       --------------------------------------------------------------- */
    const revealEls = document.querySelectorAll('.reveal');

    if (revealEls.length) {
        if (reduceMotion || !('IntersectionObserver' in window)) {
            revealEls.forEach((el) => el.classList.add('is-visible'));
        } else {
            const observer = new IntersectionObserver(
                (entries, obs) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('is-visible');
                            obs.unobserve(entry.target);
                        }
                    });
                },
                { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
            );

            revealEls.forEach((el) => observer.observe(el));
        }
    }

    /* ---------------------------------------------------------------
       Mobile menu: close on link tap, outside tap, Escape or desktop size
       --------------------------------------------------------------- */
    const navCollapse = document.getElementById('mainNav');
    const navToggler = document.querySelector('.site-nav .navbar-toggler');

    if (navCollapse) {
        const hideNav = () => {
            navCollapse.classList.remove('is-opening');

            if (navCollapse.classList.contains('show') && window.bootstrap) {
                bootstrap.Collapse.getOrCreateInstance(navCollapse, { toggle: false }).hide();
            }
        };

        navCollapse.querySelectorAll('a.nav-link').forEach((link) => {
            link.addEventListener('click', hideNav);
        });

        document.addEventListener('click', (event) => {
            if (!navCollapse.classList.contains('show')) {
                return;
            }

            if (navCollapse.contains(event.target) || (navToggler && navToggler.contains(event.target))) {
                return;
            }

            hideNav();
        });

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape' || !navCollapse.classList.contains('show')) {
                return;
            }

            hideNav();

            if (navToggler) {
                navToggler.focus();
            }
        });

        const desktopQuery = window.matchMedia('(min-width: 992px)');
        const handleDesktopChange = (event) => {
            if (event.matches) {
                hideNav();
            }
        };

        if (typeof desktopQuery.addEventListener === 'function') {
            desktopQuery.addEventListener('change', handleDesktopChange);
        } else if (typeof desktopQuery.addListener === 'function') {
            desktopQuery.addListener(handleDesktopChange);
        }

        if (navToggler) {
            const stopOpening = () => navCollapse.classList.remove('is-opening');

            navCollapse.addEventListener('show.bs.collapse', () => {
                navCollapse.classList.add('is-opening');
            });
            navCollapse.addEventListener('shown.bs.collapse', () => {
                stopOpening();
                navToggler.setAttribute('aria-label', 'Close navigation menu');
            });
            navCollapse.addEventListener('hide.bs.collapse', stopOpening);
            navCollapse.addEventListener('hidden.bs.collapse', () => {
                stopOpening();
                navToggler.setAttribute('aria-label', 'Open navigation menu');
            });
        }
    }

    /* ---------------------------------------------------------------
       New arrivals filter
       Fade the leaving cards out, then glide the remaining cards into
       their new grid slots while the new cards fade in with a stagger.
       --------------------------------------------------------------- */
    const controls = Array.from(document.querySelectorAll('.control[data-filter]'));
    const grid = document.getElementById('arrivalsGrid');

    if (controls.length && grid) {
        const items = Array.from(grid.querySelectorAll('.mix'));
        const LEAVE_MS = 200;
        const MOVE_MS = 420;
        const STAGGER_MS = 55;
        const canAnimate = !reduceMotion && supportsWAAPI;

        let currentFilter = 'all';
        let pendingLeave = null;

        const cancelAnimations = (el) => {
            if (typeof el.getAnimations === 'function') {
                el.getAnimations().forEach((animation) => animation.cancel());
            }
        };

        const applyFilter = (filter) => {
            if (filter === currentFilter) {
                return;
            }

            currentFilter = filter;

            controls.forEach((btn) => {
                const isActive = btn.dataset.filter === filter;
                btn.classList.toggle('active', isActive);
                btn.setAttribute('aria-pressed', String(isActive));
            });

            grid.classList.add('is-filtering');

            // Finish any exit that is still in progress from an earlier tap.
            if (pendingLeave) {
                window.clearTimeout(pendingLeave.timer);
                pendingLeave.items.forEach((item) => {
                    cancelAnimations(item);
                    item.hidden = true;
                });
                pendingLeave = null;
            }

            items.forEach(cancelAnimations);

            const leaving = [];
            const entering = [];
            const staying = [];
            const firstRects = new Map();

            items.forEach((item) => {
                const wasVisible = !item.hidden;
                const matches = filter === 'all' || item.classList.contains(filter);

                if (wasVisible) {
                    firstRects.set(item, item.getBoundingClientRect());
                }

                if (wasVisible && !matches) {
                    leaving.push(item);
                } else if (!wasVisible && matches) {
                    entering.push(item);
                } else if (wasVisible && matches) {
                    staying.push(item);
                }
            });

            const finish = () => {
                pendingLeave = null;

                leaving.forEach((item) => {
                    cancelAnimations(item);
                    item.hidden = true;
                });

                entering.forEach((item) => {
                    item.hidden = false;
                });

                if (!canAnimate) {
                    return;
                }

                // Measure the new layout once, then use those positions for FLIP moves.
                const lastRects = new Map();
                [...staying, ...entering].forEach((item) => {
                    lastRects.set(item, item.getBoundingClientRect());
                });

                staying.forEach((item) => {
                    const first = firstRects.get(item);
                    const last = lastRects.get(item);

                    if (!first || !last) {
                        return;
                    }

                    const dx = first.left - last.left;
                    const dy = first.top - last.top;

                    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
                        return;
                    }

                    item.animate(
                        [
                            { transform: `translate3d(${dx}px, ${dy}px, 0)` },
                            { transform: 'translate3d(0, 0, 0)' }
                        ],
                        { duration: MOVE_MS, easing: EASE_OUT }
                    );
                });

                entering.forEach((item, index) => {
                    const animation = item.animate(
                        [
                            { opacity: 0, transform: 'translate3d(0, 16px, 0) scale(0.97)' },
                            { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
                        ],
                        {
                            duration: MOVE_MS,
                            delay: index * STAGGER_MS,
                            easing: EASE_OUT,
                            fill: 'both'
                        }
                    );

                    animation.onfinish = () => animation.cancel();
                });
            };

            if (!leaving.length || !canAnimate) {
                finish();
                return;
            }

            leaving.forEach((item) => {
                item.animate(
                    [
                        { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
                        { opacity: 0, transform: 'translate3d(0, 8px, 0) scale(0.96)' }
                    ],
                    { duration: LEAVE_MS, easing: 'ease', fill: 'forwards' }
                );
            });

            const timer = window.setTimeout(finish, LEAVE_MS);
            pendingLeave = { timer, items: leaving };
        };

        controls.forEach((btn) => {
            btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
        });
    }

    /* ---------------------------------------------------------------
       Cart button feedback on new arrivals
       --------------------------------------------------------------- */
    document.querySelectorAll('.circle1').forEach((btn) => {
        const originalLabel = btn.getAttribute('aria-label');

        btn.addEventListener('click', () => {
            if (btn.classList.contains('is-added')) {
                return;
            }

            btn.classList.add('is-added');
            btn.textContent = '✓';
            btn.setAttribute('aria-label', 'Added to cart');

            window.setTimeout(() => {
                btn.classList.remove('is-added');
                btn.textContent = '🛒';
                btn.setAttribute('aria-label', originalLabel);
            }, 1300);
        });
    });
})();
