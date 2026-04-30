var securityCaptureMainWorld = (function() {
  "use strict";
  function defineUnlistedScript(arg) {
    if (arg == null || typeof arg === "function") return { main: arg };
    return arg;
  }
  const definition = defineUnlistedScript(() => {
    console.log("[SecurityCapture] Main world script loaded");
    function generateRequestId() {
      return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }
    function sendToContentScript(data) {
      window.postMessage({
        type: "SECURITY_CAPTURE",
        payload: data
      }, "*");
    }
    const originalFetch = window.fetch;
    const originalXHROpen = XMLHttpRequest.prototype.open;
    const originalXHRSend = XMLHttpRequest.prototype.send;
    let isCapturing = false;
    function overrideFetch() {
      console.log("[SecurityCapture] Overriding fetch in main world");
      window.fetch = async (...args) => {
        console.log("[SecurityCapture] Intercepted fetch in main world:", args);
        if (!isCapturing) {
          console.log("[SecurityCapture] Not capturing, calling original fetch");
          return originalFetch.apply(window, args);
        }
        const requestId = generateRequestId();
        const [input, init] = args;
        let url;
        let method = init?.method || "GET";
        let requestHeaders = {};
        let requestBody = null;
        if (typeof input === "string") {
          url = input;
        } else if (input instanceof URL) {
          url = input.toString();
        } else if (input instanceof Request) {
          url = input.url;
          method = input.method;
          input.headers.forEach((value, key) => {
            requestHeaders[key] = value;
          });
          if (input.body) {
            try {
              const clonedRequest = input.clone();
              requestBody = await clonedRequest.text();
            } catch (e) {
              console.warn("[SecurityCapture] Failed to get request body:", e);
            }
          }
        } else {
          url = String(input);
        }
        if (init) {
          if (init.headers) {
            if (init.headers instanceof Headers) {
              init.headers.forEach((value, key) => {
                requestHeaders[key] = value;
              });
            } else if (Array.isArray(init.headers)) {
              init.headers.forEach(([key, value]) => {
                requestHeaders[key] = value;
              });
            } else {
              requestHeaders = { ...requestHeaders, ...init.headers };
            }
          }
          if (init.body) {
            requestBody = init.body;
          }
        }
        const startTime = Date.now();
        let responseStatus = 0;
        let responseHeaders = {};
        let responseBody = null;
        try {
          const response = await originalFetch.apply(window, args);
          responseStatus = response.status;
          console.log("[SecurityCapture] Got fetch response with status:", responseStatus);
          response.headers.forEach((value, key) => {
            responseHeaders[key] = value;
          });
          const clonedResponse = response.clone();
          try {
            const contentType = response.headers.get("content-type") || "";
            if (contentType.includes("application/json")) {
              responseBody = await clonedResponse.json();
            } else {
              responseBody = await clonedResponse.text();
            }
            console.log("[SecurityCapture] Got fetch response body:", responseBody);
          } catch (e) {
            console.warn("[SecurityCapture] Failed to get fetch response body:", e);
          }
          return response;
        } catch (error) {
          console.error("[SecurityCapture] Fetch error:", error);
          responseStatus = 0;
          responseBody = String(error);
          throw error;
        } finally {
          console.log("[SecurityCapture] Fetch finally block, sending to content script");
          sendToContentScript({
            id: requestId,
            url,
            method,
            requestHeaders,
            requestBody,
            responseStatus,
            responseHeaders,
            responseBody,
            timestamp: startTime,
            duration: Date.now() - startTime
          });
        }
      };
    }
    function restoreFetch() {
      console.log("[SecurityCapture] Restoring original fetch in main world");
      window.fetch = originalFetch;
    }
    function overrideXHR() {
      console.log("[SecurityCapture] Overriding XMLHttpRequest in main world");
      XMLHttpRequest.prototype.open = function(...args) {
        this._securityCaptureRequestId = generateRequestId();
        this._securityCaptureMethod = args[0] || "GET";
        this._securityCaptureUrl = args[1] || "";
        this._securityCaptureRequestHeaders = {};
        this._securityCaptureStartTime = Date.now();
        return originalXHROpen.apply(this, args);
      };
      const originalSetRequestHeader = XMLHttpRequest.prototype.setRequestHeader;
      XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
        if (this._securityCaptureRequestHeaders) {
          this._securityCaptureRequestHeaders[name] = value;
        }
        return originalSetRequestHeader.apply(this, arguments);
      };
      XMLHttpRequest.prototype.send = function(body) {
        console.log("[SecurityCapture] Intercepted XHR send in main world:", body);
        if (!isCapturing) {
          console.log("[SecurityCapture] Not capturing, calling original XHR send");
          return originalXHRSend.apply(this, arguments);
        }
        this._securityCaptureRequestBody = body;
        this.addEventListener("load", function() {
          console.log("[SecurityCapture] XHR load event in main world");
          const requestId = this._securityCaptureRequestId;
          const method = this._securityCaptureMethod;
          const url = this._securityCaptureUrl;
          const requestHeaders = this._securityCaptureRequestHeaders || {};
          const requestBody = this._securityCaptureRequestBody;
          const startTime = this._securityCaptureStartTime || Date.now();
          const responseStatus = this.status;
          const responseHeaders = {};
          let responseBody = null;
          const headerLines = this.getAllResponseHeaders().split("\r\n");
          headerLines.forEach((line) => {
            const [key, value] = line.split(": ", 2);
            if (key && value) {
              responseHeaders[key] = value;
            }
          });
          try {
            const contentType = this.getResponseHeader("content-type") || "";
            if (contentType.includes("application/json")) {
              responseBody = JSON.parse(this.responseText);
            } else {
              responseBody = this.responseText;
            }
          } catch (e) {
            responseBody = this.responseText;
          }
          console.log("[SecurityCapture] XHR sending to content script");
          sendToContentScript({
            id: requestId,
            url,
            method,
            requestHeaders,
            requestBody,
            responseStatus,
            responseHeaders,
            responseBody,
            timestamp: startTime,
            duration: Date.now() - startTime
          });
        });
        return originalXHRSend.apply(this, arguments);
      };
    }
    function restoreXHR() {
      console.log("[SecurityCapture] Restoring original XMLHttpRequest in main world");
      XMLHttpRequest.prototype.open = originalXHROpen;
      XMLHttpRequest.prototype.send = originalXHRSend;
    }
    window.addEventListener("message", (event) => {
      if (event.source !== window) return;
      if (!event.data || event.data.type !== "SECURITY_CAPTURE_CONTROL") return;
      console.log("[SecurityCapture] Received control message from content script:", event.data);
      switch (event.data.action) {
        case "start_capture":
          isCapturing = true;
          overrideFetch();
          overrideXHR();
          break;
        case "stop_capture":
          isCapturing = false;
          restoreFetch();
          restoreXHR();
          break;
      }
    });
    console.log("[SecurityCapture] Main world script initialized");
  });
  function initPlugins() {
  }
  function print(method, ...args) {
    return;
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  const result = (() => {
    try {
      initPlugins();
    } catch (err) {
      logger.error(`Failed to initialize plugins for "${"security-capture-main-world"}"`, err);
      throw err;
    }
    let result2;
    try {
      result2 = definition.main();
      if (result2 instanceof Promise) result2 = result2.catch((err) => {
        logger.error(`The unlisted script "${"security-capture-main-world"}" crashed on startup!`, err);
        throw err;
      });
    } catch (err) {
      logger.error(`The unlisted script "${"security-capture-main-world"}" crashed on startup!`, err);
      throw err;
    }
    return result2;
  })();
  return result;
})();
securityCaptureMainWorld;