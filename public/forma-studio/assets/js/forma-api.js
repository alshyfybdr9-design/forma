/* =========================================================
   FORMA — real backend adapter for the studio prototype.
   Keeps the prototype markup intact and replaces demo data with
   authenticated Supabase + Gemini API calls.
   ========================================================= */
(function () {
  "use strict";

  var ACTIVE_KEY = "formaStudio.activeProject";
  var DRAFT_KEY = "formaStudio.draftPrompt";

  function getStorage(key) {
    try { return window.sessionStorage.getItem(key); } catch (err) { return null; }
  }

  function setStorage(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (err) { /* no storage */ }
  }

  function removeStorage(key) {
    try { window.sessionStorage.removeItem(key); } catch (err) { /* no storage */ }
  }

  function toError(payload, status) {
    var error = (payload && payload.error) || {};
    var result = new Error(error.message || "Request failed");
    result.code = error.code || "REQUEST_FAILED";
    result.status = status;
    result.details = error.details;
    return result;
  }

  function request(path, options) {
    options = options || {};
    return fetch(path, {
      method: options.method || "GET",
      credentials: "same-origin",
      headers: options.body
        ? { "Content-Type": "application/json", "Accept": "application/json" }
        : { "Accept": "application/json" },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    }).then(function (response) {
      return response.text().then(function (text) {
        var payload = null;
        if (text) {
          try { payload = JSON.parse(text); } catch (err) { payload = null; }
        }
        if (!response.ok) throw toError(payload, response.status);
        return payload;
      });
    });
  }

  function session() {
    return request("/api/session");
  }

  function requireAuth(nextPath) {
    var next = nextPath || "/studio";
    return session().then(function (data) {
      if (!data || !data.authenticated) {
        setStorage(DRAFT_KEY, getStorage(DRAFT_KEY) || "");
        window.location.assign("/login?next=" + encodeURIComponent(next));
        var error = new Error("login required");
        error.code = "LOGIN_REQUIRED";
        throw error;
      }
      return data;
    });
  }

  function setActiveProject(id) {
    if (id) setStorage(ACTIVE_KEY, id);
    else removeStorage(ACTIVE_KEY);
  }

  function getActiveProject() {
    return getStorage(ACTIVE_KEY);
  }

  function saveDraft(prompt) {
    if (prompt) setStorage(DRAFT_KEY, prompt);
  }

  function takeDraft() {
    var draft = getStorage(DRAFT_KEY);
    removeStorage(DRAFT_KEY);
    return draft;
  }

  function listProjects() {
    return request("/api/projects").then(function (data) { return data.projects || []; });
  }

  function createProject(prompt, name) {
    var body = { prompt: prompt, useBrand: true };
    if (name) body.name = name;
    return request("/api/projects", { method: "POST", body: body }).then(function (data) {
      setActiveProject(data.project && data.project.id);
      removeStorage(DRAFT_KEY);
      return data.project;
    });
  }

  function getProject(id) {
    return request("/api/projects/" + encodeURIComponent(id));
  }

  function renameProject(id, name) {
    return request("/api/projects/" + encodeURIComponent(id), {
      method: "PATCH",
      body: { name: name },
    });
  }

  function consumeChat(response, onEvent) {
    if (!response.body) {
      return Promise.reject(new Error("Streaming is unavailable in this browser."));
    }
    var reader = response.body.getReader();
    var decoder = new TextDecoder();
    var buffer = "";
    var settled = false;

    function handleBlock(block) {
      var type = "";
      var data = "";
      var lines = block.split("\n");
      for (var i = 0; i < lines.length; i += 1) {
        var line = lines[i];
        if (line.indexOf("event:") === 0) type = line.slice(6).trim();
        if (line.indexOf("data:") === 0) data += line.slice(5).trim();
      }
      if (!type || !data) return;
      var event = null;
      try { event = JSON.parse(data); } catch (err) { return; }
      event.type = event.type || type;
      if (typeof onEvent === "function") onEvent(event);
      if (event.type === "done") {
        settled = true;
        return event;
      }
      if (event.type === "error") {
        var error = new Error(event.message || "AI request failed");
        error.code = event.code || "AI_FAILED";
        error.details = event.details;
        throw error;
      }
      return null;
    }

    return new Promise(function (resolve, reject) {
      var doneEvent = null;
      var failed = null;
      function pump() {
        reader.read().then(function (result) {
          if (failed) return;
          if (result.done) {
            if (failed) reject(failed);
            else if (doneEvent) resolve(doneEvent);
            else {
              var error = new Error("The AI stopped before finishing.");
              error.code = "AI_INCOMPLETE";
              reject(error);
            }
            return;
          }
          buffer += decoder.decode(result.value, { stream: true });
          var boundary = buffer.indexOf("\n\n");
          while (boundary >= 0) {
            var block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            try {
              var done = handleBlock(block);
              if (done) doneEvent = done;
              if (settled) {
                reader.cancel();
                resolve(doneEvent);
                return;
              }
            } catch (err) {
              failed = err;
              reader.cancel();
              reject(err);
              return;
            }
            boundary = buffer.indexOf("\n\n");
          }
          pump();
        }, reject);
      }
      pump();
    });
  }

  function chat(projectId, prompt, onEvent, signal) {
    var body = prompt ? { prompt: prompt } : {};
    return fetch("/api/projects/" + encodeURIComponent(projectId) + "/chat", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "Accept": "text/event-stream" },
      body: JSON.stringify(body),
      signal: signal,
    }).then(function (response) {
      if (!response.ok) {
        return response.text().then(function (text) {
          var payload = null;
          if (text) {
            try { payload = JSON.parse(text); } catch (err) { payload = null; }
          }
          throw toError(payload, response.status);
        });
      }
      return consumeChat(response, onEvent);
    });
  }

  function generate(prompt, name, onEvent) {
    saveDraft(prompt);
    return requireAuth().then(function () {
      return createProject(prompt, name);
    }).then(function (project) {
      return chat(project.id, null, onEvent).then(function (result) {
        return { project: project, result: result };
      });
    });
  }

  function preview(projectId) {
    return request("/api/projects/" + encodeURIComponent(projectId) + "/preview");
  }

  function restoreVersion(projectId, versionId) {
    return request(
      "/api/projects/" +
        encodeURIComponent(projectId) +
        "/versions/" +
        encodeURIComponent(versionId) +
        "/restore",
      { method: "POST" },
    );
  }

  function slugify(name) {
    var slug = String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40);
    return slug.length >= 3 ? slug : "forma-" + Date.now().toString(36).slice(-7);
  }

  function publish(projectId, name) {
    return request("/api/projects/" + encodeURIComponent(projectId) + "/publish", {
      method: "POST",
      body: { slug: slugify(name) },
    });
  }

  window.FormaApi = {
    session: session,
    requireAuth: requireAuth,
    setActiveProject: setActiveProject,
    getActiveProject: getActiveProject,
    saveDraft: saveDraft,
    takeDraft: takeDraft,
    listProjects: listProjects,
    createProject: createProject,
    getProject: getProject,
    renameProject: renameProject,
    generate: generate,
    chat: chat,
    preview: preview,
    restoreVersion: restoreVersion,
    publish: publish,
    slugify: slugify,
  };
})();
