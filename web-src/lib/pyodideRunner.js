let runnerPromise;

export async function loadRunner() {
  if (!runnerPromise) {
    runnerPromise = initializeRunner();
  }
  return runnerPromise;
}

async function initializeRunner() {
  const worker = new Worker(new URL("./pyodideWorker.js", import.meta.url), {
    type: "module",
  });

  return {
    run(code) {
      const id = crypto.randomUUID();

      return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error("Timed out while running Python code."));
        }, 20000);

        function cleanup() {
          window.clearTimeout(timer);
          worker.removeEventListener("message", onMessage);
          worker.removeEventListener("error", onError);
        }

        function onError(event) {
          cleanup();
          reject(new Error(event.message || "Worker execution failed."));
        }

        function onMessage(event) {
          if (event.data?.id !== id) {
            return;
          }

          cleanup();
          if (event.data.ok) {
            resolve(event.data.result);
            return;
          }
          reject(new Error(event.data.error || "Python execution failed."));
        }

        worker.addEventListener("message", onMessage);
        worker.addEventListener("error", onError);
        worker.postMessage({ id, type: "run", code });
      });
    },
  };
}
