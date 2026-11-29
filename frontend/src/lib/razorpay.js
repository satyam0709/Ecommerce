let loadPromise;

export function loadRazorpayCheckout() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay checkout is only available in a browser"));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        if (window.Razorpay) {
          resolve(window.Razorpay);
        } else {
          loadPromise = null;
          reject(new Error("Razorpay checkout failed to initialize"));
        }
      };
      script.onerror = () => {
        loadPromise = null;
        reject(new Error("Could not load Razorpay checkout"));
      };
      document.head.appendChild(script);
    });
  }
  return loadPromise;
}
