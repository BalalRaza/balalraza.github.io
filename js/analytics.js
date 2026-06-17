/**
 * analytics.js — Lightweight GA4 custom event wrapper
 * Measurement ID: G-3VCF5RE7CC (configured in index.html)
 */

const trackEvent = (eventName, params = {}) => {
    if (typeof gtag === 'function') {
        gtag('event', eventName, params);
    }
};
