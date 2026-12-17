const RELOADED_AT = "bbs-reloaded-at";
/** Failing again this soon after a reload means that reloading doesn't help. */
const RETRY_AFTER_MS = 60_000;

/** What `loadPage` needs from the browser. */
export type Browser = {
  now: () => number;
  storage: Pick<Storage, "getItem" | "setItem">;
  /** Whether the server answers. Reloading without it would replace the app with the browser's own error page. */
  online: () => Promise<boolean>;
  reload: () => void;
};

/** Whether the server answers. Reloading without it would replace the app with the browser's own error page. */
export const serverAnswers = () =>
  fetch("/", { method: "HEAD", cache: "no-store" }).then(
    (response) => response.ok,
    () => false,
  );

const browser: Browser = {
  now: () => Date.now(),
  storage: {
    getItem: (key) => sessionStorage.getItem(key),
    setItem: (key, value) => sessionStorage.setItem(key, value),
  },
  online: serverAnswers,
  reload: () => window.location.reload(),
};

/**
 * Loads the code of a page. An app that was open during a deploy asks for files that are gone, so it is reloaded,
 * once, to get the new version. If that can't help, the error goes on to the ErrorBoundary.
 */
export const loadPage = async <T>(load: () => Promise<T>, { now, storage, online, reload } = browser): Promise<T> => {
  try {
    return await load();
  } catch (error) {
    if (now() - Number(storage.getItem(RELOADED_AT)) < RETRY_AFTER_MS || !(await online())) throw error;
    storage.setItem(RELOADED_AT, String(now()));
    reload();
    // Still loading, until the browser has reloaded
    return new Promise<T>(() => {});
  }
};
