/**
 * [INPUT]: 容器、卷和网络检查请求。
 * [OUTPUT]: 检查结果和弹窗打开、关闭动作。
 * [POS]: 隔离不同资源的检查状态及过期响应。
 * [PROTOCOL]: Update this header on change, then check AGENTS.md
 */
import { useState } from "react";
import {
  getDockerContainerLogs,
  getDockerContainerDetails,
  getDockerNetworkDetails,
  getDockerVolumeDetails,
  type DockerContainer,
  type DockerSummary
} from "../../api.js";
import { toErrorMessage } from "../../lib/format.js";

function useInspection<Resource, Result>(load: (resource: Resource) => Promise<Result>) {
  const [state, setState] = useState<{
    resource: Resource;
    details: Result | null;
    loading: boolean;
    error: string | null;
  } | null>(null);

  async function open(resource: Resource) {
    const request = { resource, details: null, loading: true, error: null };
    setState(request);
    try {
      const details = await load(resource);
      setState((current) => current === request ? { resource, details, loading: false, error: null } : current);
    } catch (error) {
      setState((current) => current === request
        ? { resource, details: null, loading: false, error: toErrorMessage(error) }
        : current);
    }
  }

  return { state, open, close: () => setState(null) };
}

export function useDockerInspection(containers: DockerContainer[]) {
  const container = useInspection((item: DockerContainer) => getDockerContainerDetails(item.id));
  const logs = useInspection((item: DockerContainer) => getDockerContainerLogs(item.id));
  const network = useInspection((item: DockerSummary["networks"][number]) => getDockerNetworkDetails(item.id));
  const volume = useInspection((item: DockerSummary["volumes"][number]) => getDockerVolumeDetails(item.name));
  const selected = container.state?.resource;
  const detailsState = container.state && selected ? {
    ...container.state,
    container: containers.find((item) => item.id === selected.id) ?? selected
  } : null;
  return {
    detailsState, openContainerDetails: container.open, closeContainerDetails: container.close,
    logsState: logs.state && { ...logs.state, container: logs.state.resource, content: logs.state.details ?? "" },
    openLogs: logs.open, closeLogs: logs.close,
    networkDetailsState: network.state && { ...network.state, network: network.state.resource },
    openNetworkDetails: network.open, closeNetworkDetails: network.close,
    volumeDetailsState: volume.state && { ...volume.state, volume: volume.state.resource },
    openVolumeDetails: volume.open, closeVolumeDetails: volume.close
  };
}
