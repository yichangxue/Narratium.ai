// Google Analytics is opt-in. Upstream hardcoded its own property id here, which
// made every fork (and every self-hosted copy) report pageviews to the original
// maintainer's account. Set NEXT_PUBLIC_GA_ID to enable it.
export const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || "";

declare global {
  interface Window {
    gtag: (...args: any[]) => void;
    dataLayer: any[];
  }
}

export const initGA = () => {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined") return;

  if (window.dataLayer) return;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function() {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  
  window.gtag("config", GA_MEASUREMENT_ID, {
    page_path: window.location.pathname,
    anonymize_ip: true,
  });
};

export const pageview = (url: string) => {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("config", GA_MEASUREMENT_ID, {
    page_path: url,
  });
};

export const gtagEvent = (eventName: string, params: Record<string, any>) => {
  if (!GA_MEASUREMENT_ID || typeof window === "undefined" || typeof window.gtag !== "function") return;
  window.gtag("event", eventName, params);
};

export const trackButtonClick = (buttonId: string, buttonName: string) => {
  gtagEvent("button_click", {
    button_id: buttonId,
    button_name: buttonName,
    context: "UserInteraction",
  });
};

export const trackFormSubmit = (formId: string, formName: string) => {
  gtagEvent("form_submit", {
    form_id: formId,
    form_name: formName,
    context: "UserInteraction",
  });
};
