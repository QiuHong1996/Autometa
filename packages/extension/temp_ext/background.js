var background = (function() {
  "use strict";
  function defineBackground(arg) {
    if (arg == null || typeof arg === "function") return { main: arg };
    return arg;
  }
  function handlePageControlMessage(message, sender, sendResponse) {
    const PREFIX2 = "[RemotePageController.background]";
    function debug2(...messages) {
      console.debug(`\x1B[90m${PREFIX2}\x1B[0m`, ...messages);
    }
    const { action, payload, targetTabId } = message;
    if (action === "get_my_tab_id") {
      debug2("get_my_tab_id", sender.tab?.id);
      sendResponse({ tabId: sender.tab?.id || null });
      return;
    }
    chrome.tabs.sendMessage(targetTabId, {
      type: "PAGE_CONTROL",
      action,
      payload
    }).then((result2) => {
      sendResponse(result2);
    }).catch((error) => {
      console.error(PREFIX2, error);
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    });
    return true;
  }
  const PREFIX = "[TabsController.background]";
  function debug(...messages) {
    console.debug(`\x1B[90m${PREFIX}\x1B[0m`, ...messages);
  }
  function handleTabControlMessage(message, sender, sendResponse) {
    const { action, payload } = message;
    switch (action) {
      case "get_active_tab": {
        debug("get_active_tab");
        chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
          const tabId = tabs.length > 0 ? tabs[0].id || null : null;
          debug("get_active_tab: success", tabId);
          sendResponse({ success: true, tabId });
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "get_tab_info": {
        debug("get_tab_info", payload);
        chrome.tabs.get(payload.tabId).then((tab) => {
          debug("get_tab_info: success", tab);
          sendResponse(tab);
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "open_new_tab": {
        debug("open_new_tab", payload);
        chrome.tabs.create({ url: payload.url, active: false }).then((newTab) => {
          debug("open_new_tab: success", newTab);
          sendResponse({ success: true, tabId: newTab.id, windowId: newTab.windowId });
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "create_tab_group": {
        debug("create_tab_group", payload);
        chrome.tabs.group({ tabIds: payload.tabIds, createProperties: { windowId: payload.windowId } }).then((groupId) => {
          debug("create_tab_group: success", groupId);
          sendResponse({ success: true, groupId });
        }).catch((error) => {
          console.error(PREFIX, "Failed to create tab group", error);
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "update_tab_group": {
        debug("update_tab_group", payload);
        chrome.tabGroups.update(payload.groupId, payload.properties).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "add_tab_to_group": {
        debug("add_tab_to_group", payload);
        chrome.tabs.group({ tabIds: payload.tabId, groupId: payload.groupId }).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "close_tab": {
        debug("close_tab", payload);
        chrome.tabs.remove(payload.tabId).then(() => {
          sendResponse({ success: true });
        }).catch((error) => {
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "capture_screenshot": {
        debug("capture_screenshot", payload);
        const windowId = payload?.windowId || chrome.windows.WINDOW_ID_CURRENT;
        chrome.tabs.captureVisibleTab(windowId, { format: "png" }).then((dataUrl) => {
          debug("capture_screenshot: success, dataUrl length:", dataUrl.length);
          sendResponse({ success: true, dataUrl });
        }).catch((error) => {
          console.error(PREFIX, "capture_screenshot error:", error);
          sendResponse({ error: error instanceof Error ? error.message : String(error) });
        });
        return true;
      }
      case "download_file": {
        debug("download_file", payload);
        const { dataUrl, filename } = payload;
        if (!chrome.downloads) {
          console.error(PREFIX, "chrome.downloads API is not available");
          sendResponse({ error: "chrome.downloads API is not available" });
          return true;
        }
        debug("download_file: using chrome.downloads API");
        chrome.downloads.download({
          url: dataUrl,
          filename,
          conflictAction: "uniquify",
          saveAs: false
          // 关键设置：不显示保存对话框
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error(PREFIX, "download_file error:", chrome.runtime.lastError);
            sendResponse({ error: chrome.runtime.lastError.message });
          } else {
            debug("download_file: success, downloadId:", downloadId);
            sendResponse({ success: true, downloadId });
          }
        });
        return true;
      }
      default:
        sendResponse({ error: `Unknown action: ${action}` });
        return;
    }
  }
  function setupTabChangeEvents() {
    console.log("[TabsController.background] setupTabChangeEvents");
    chrome.tabs.onCreated.addListener((tab) => {
      debug("onCreated", tab);
      chrome.runtime.sendMessage({ type: "TAB_CHANGE", action: "created", payload: { tab } }).catch((error) => {
        debug("onCreated error:", error);
      });
    });
    chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
      debug("onRemoved", tabId, removeInfo);
      chrome.runtime.sendMessage({
        type: "TAB_CHANGE",
        action: "removed",
        payload: { tabId, removeInfo }
      }).catch((error) => {
        debug("onRemoved error:", error);
      });
    });
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      debug("onUpdated", tabId, changeInfo);
      chrome.runtime.sendMessage({
        type: "TAB_CHANGE",
        action: "updated",
        payload: { tabId, changeInfo, tab }
      }).catch((error) => {
        debug("onUpdated error:", error);
      });
    });
  }
  const definition = defineBackground(() => {
    console.log("[Background] Service Worker started");
    setupTabChangeEvents();
    chrome.storage.local.get("PageAgentExtUserAuthToken").then((result2) => {
      if (result2.PageAgentExtUserAuthToken) return;
      const userAuthToken = crypto.randomUUID();
      chrome.storage.local.set({ PageAgentExtUserAuthToken: userAuthToken });
    });
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      console.log("[Background] Received message:", { message, sender });
      if (message.type === "TAB_CONTROL") {
        console.log("[Background] Handling TAB_CONTROL message");
        return handleTabControlMessage(message, sender, sendResponse);
      } else if (message.type === "PAGE_CONTROL") {
        console.log("[Background] Handling PAGE_CONTROL message");
        return handlePageControlMessage(message, sender, sendResponse);
      } else if (message.type === "SECURITY_CHECK") {
        console.log("[Background] Handling SECURITY_CHECK message, action:", message.action);
        if (message.action === "captured_request") {
          console.log("[Background] Got captured_request, sender.tab:", sender.tab);
          if (sender.tab) {
            console.log("[Background] Relaying captured request to sidebar:", message.payload);
            chrome.runtime.sendMessage({
              type: "SECURITY_CHECK_FROM_CONTENT",
              action: "captured_request",
              payload: message.payload
            }).then((response) => {
              console.log("[Background] Relayed message to sidebar successfully, response:", response);
            }).catch((err) => {
              console.error("[Background] Failed to relay message to sidebar:", err);
            });
          } else {
            console.log("[Background] Not relaying, sender.tab not present");
          }
          console.log("[Background] Sending success response for captured_request");
          sendResponse({ success: true });
          return true;
        } else if (message.action === "start_capture" || message.action === "stop_capture") {
          console.log("[Background] Handling start_capture/stop_capture message");
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            console.log("[Background] Found tabs:", tabs);
            if (tabs[0]?.id) {
              console.log("[Background] Sending message to tab:", tabs[0].id);
              chrome.tabs.sendMessage(tabs[0].id, message).then((response) => {
                console.log("[Background] Got response from content script:", response);
                sendResponse(response);
              }).catch((err) => {
                console.error("[Background] Failed to send message to content script:", err);
                sendResponse({
                  success: false,
                  error: "请先刷新当前网页，确保扩展的内容脚本已加载"
                });
              });
            } else {
              console.log("[Background] No active tab found");
              sendResponse({ success: false, error: "No active tab found" });
            }
          });
          return true;
        }
        console.log("[Background] Unknown SECURITY_CHECK action:", message.action);
        return true;
      } else if (message.type === "WEB_KNOWLEDGE_BASE") {
        console.log("[Background] Handling WEB_KNOWLEDGE_BASE message, action:", message.action);
        if (message.action === "captured_request") {
          console.log("[Background] Got WEB_KB captured_request, sender.tab:", sender.tab);
          if (sender.tab) {
            console.log("[Background] Relaying WEB_KB captured request to sidebar:", message.payload);
            chrome.runtime.sendMessage({
              type: "WEB_KNOWLEDGE_BASE_FROM_CONTENT",
              action: "captured_request",
              payload: message.payload
            }).then((response) => {
              console.log("[Background] Relayed WEB_KB message to sidebar successfully, response:", response);
            }).catch((err) => {
              console.error("[Background] Failed to relay WEB_KB message to sidebar:", err);
            });
          } else {
            console.log("[Background] Not relaying WEB_KB, sender.tab not present");
          }
          console.log("[Background] Sending success response for WEB_KB captured_request");
          sendResponse({ success: true });
          return true;
        } else if (message.action === "start_capture" || message.action === "stop_capture") {
          console.log("[Background] Handling WEB_KB start_capture/stop_capture message");
          chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            console.log("[Background] Found tabs for WEB_KB:", tabs);
            if (tabs[0]?.id) {
              console.log("[Background] Sending WEB_KB message to tab:", tabs[0].id);
              chrome.tabs.sendMessage(tabs[0].id, message).then((response) => {
                console.log("[Background] Got WEB_KB response from content script:", response);
                sendResponse(response);
              }).catch((err) => {
                console.error("[Background] Failed to send WEB_KB message to content script:", err);
                sendResponse({
                  success: false,
                  error: "请先刷新当前网页，确保扩展的内容脚本已加载"
                });
              });
            } else {
              console.log("[Background] No active tab found for WEB_KB");
              sendResponse({ success: false, error: "No active tab found" });
            }
          });
          return true;
        }
        console.log("[Background] Unknown WEB_KNOWLEDGE_BASE action:", message.action);
        return true;
      } else {
        console.log("[Background] Unknown message type:", message.type);
        sendResponse({ error: "Unknown message type" });
        return;
      }
    });
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {
    });
  });
  function initPlugins() {
  }
  globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;
  function print(method, ...args) {
    return;
  }
  const logger = {
    debug: (...args) => print(console.debug, ...args),
    log: (...args) => print(console.log, ...args),
    warn: (...args) => print(console.warn, ...args),
    error: (...args) => print(console.error, ...args)
  };
  let result;
  try {
    initPlugins();
    result = definition.main();
    if (result instanceof Promise) console.warn("The background's main() function return a promise, but it must be synchronous");
  } catch (err) {
    logger.error("The background crashed on startup!");
    throw err;
  }
  var background_entrypoint_default = result;
  return background_entrypoint_default;
})();
