/**
 * [INPUT]: 上传地址、文件及可选的进度与取消回调。
 * [OUTPUT]: 文件和照片共用的二进制上传、进度、取消与错误处理。
 * [POS]: Web API 公共传输层。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export interface UploadProgress {
  loadedBytes: number;
  totalBytes: number;
  lengthComputable: boolean;
}

export function uploadBinary<Result>(input: {
  url: string;
  file: File;
  signal?: AbortSignal;
  onProgress?: (progress: UploadProgress) => void;
}): Promise<Result> {
  return new Promise<Result>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let abortListener: (() => void) | null = null;

    function cleanup() {
      if (abortListener && input.signal) {
        input.signal.removeEventListener("abort", abortListener);
      }
      abortListener = null;
    }

    xhr.open("PUT", input.url);
    xhr.responseType = "json";
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      input.onProgress?.({
        loadedBytes: event.loaded,
        totalBytes: event.total,
        lengthComputable: event.lengthComputable
      });
    };
    xhr.onload = () => {
      cleanup();
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(readXhrError(xhr));
        return;
      }

      try {
        resolve(xhr.response && typeof xhr.response === "object"
          ? xhr.response as Result
          : JSON.parse(xhr.responseText) as Result);
      } catch (error) {
        reject(error);
      }
    };
    xhr.onerror = () => {
      cleanup();
      reject(new Error("Upload failed"));
    };
    xhr.onabort = () => {
      cleanup();
      reject(new DOMException("Upload cancelled", "AbortError"));
    };

    if (input.signal) {
      if (input.signal.aborted) {
        reject(new DOMException("Upload cancelled", "AbortError"));
        return;
      }
      abortListener = () => xhr.abort();
      input.signal.addEventListener("abort", abortListener, { once: true });
    }

    xhr.send(input.file);
  });
}

function readXhrError(xhr: XMLHttpRequest): Error {
  let message = xhr.statusText || "Upload failed";
  if (xhr.response && typeof xhr.response === "object") {
    const body = xhr.response as { error?: unknown };
    if (typeof body.error === "string" && body.error) {
      return new Error(body.error);
    }
  }
  try {
    if (xhr.responseType === "" || xhr.responseType === "text") {
      const body = JSON.parse(xhr.responseText) as { error?: string };
      message = body.error ?? message;
    }
  } catch {
    // Keep status text.
  }

  return new Error(message);
}
