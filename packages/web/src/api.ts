/**
 * [INPUT]: 各领域请求客户端与公开类型。
 * [OUTPUT]: 保留原有 Web API 导入路径和公开契约。
 * [POS]: Web 兼容入口，公共传输函数仅供领域客户端使用。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
export * from "./lib/tailscale-api.js";
export * from "./lib/downloads-api.js";
export * from "./platform/api-client/agent-api.js";
export * from "./platform/api-client/audio-api.js";
export * from "./platform/api-client/bluetooth-api.js";
export * from "./platform/api-client/docker-api.js";
export * from "./platform/api-client/downloads-api.js";
export * from "./platform/api-client/files-api.js";
export * from "./platform/api-client/media-api.js";
export * from "./platform/api-client/monitoring-api.js";
export * from "./platform/api-client/network-api.js";
export * from "./platform/api-client/notifications-api.js";
export * from "./platform/api-client/photos-api.js";
export * from "./platform/api-client/settings-api.js";
export * from "./platform/api-client/storage-api.js";
export * from "./platform/api-client/system-api.js";
export * from "./platform/api-client/terminal-api.js";
export * from "./platform/api-client/vm-api.js";
export type { UploadProgress } from "./platform/api-client/upload.js";
