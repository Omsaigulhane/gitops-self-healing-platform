# 04 — Local kind cluster setup

## Learning objectives

Read the repository's kind configuration, understand every setting, verify the existing cluster, inspect its node and system workloads, and understand safe cleanup boundaries.

## State and scope

**Completed and verified (environment facts supplied for this project):** cluster `devops-lab`; Kubernetes v1.37.0; node `devops-lab-control-plane`, Ready, image `kindest/node:v1.37.0`; containerd `2.3.4`; Debian GNU/Linux 13 with WSL2 Linux kernel; eight CPUs, 12091040 KiB memory, capacity 110 Pods; label `ingress-ready=true`; no taints; namespaces `default`, `kube-node-lease`, `kube-public`, `kube-system`, `local-path-storage`; all Kubernetes system Pods Running and Ready; API endpoint `https://127.0.0.1:60428`. Host TCP 8080 maps to node TCP 80 and host TCP 8443 to node TCP 443.

**Planned/not installed:** no application workload, ingress controller, or monitoring stack is declared by the config. Helm, Argo CD, NGINX Ingress, Argo Rollouts, Prometheus, Grafana, Loki, and Alertmanager are not installed. `ingress-ready=true` is only a label. This single-node cluster is for local learning, not production HA.

## Configuration, line by line

The complete existing file is `kubernetes/kind/cluster.yaml`:

```yaml
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
name: devops-lab

nodes:
  - role: control-plane
    kubeadmConfigPatches:
      - |
        kind: InitConfiguration
        nodeRegistration:
          kubeletExtraArgs:
            node-labels: "ingress-ready=true"

    extraPortMappings:
      - containerPort: 80
        hostPort: 8080
        protocol: TCP

      - containerPort: 443
        hostPort: 8443
        protocol: TCP
```

- `kind: Cluster` says the document describes a kind cluster.
- `apiVersion: kind.x-k8s.io/v1alpha4` selects kind's configuration schema version.
- `name: devops-lab` sets the cluster name. kind normally uses context `kind-devops-lab`.
- `nodes:` begins the list of kind nodes.
- `- role: control-plane` defines one node. In this single-node lab it has control-plane and ordinary node capacity; there is no separate worker.
- `kubeadmConfigPatches:` supplies a patch to the kubeadm initialization configuration used during node creation.
- `- |` starts a YAML block scalar whose indented lines form a multi-line patch.
- Nested `kind: InitConfiguration` identifies the kubeadm configuration object being patched.
- `nodeRegistration:` configures how this node registers with Kubernetes.
- `kubeletExtraArgs:` passes extra arguments to the node's kubelet.
- `node-labels: "ingress-ready=true"` registers the node with that label. A future component could select nodes by label; this does not install or configure an ingress controller.
- `extraPortMappings:` asks kind to forward ports between the host and node container.
- First `containerPort: 80`, `hostPort: 8080`, `protocol: TCP`: host TCP 8080 forwards to port 80 on the kind node.
- Second `containerPort: 443`, `hostPort: 8443`, `protocol: TCP`: host TCP 8443 forwards to node TCP 443.
- Blank lines are for readability and have no configuration effect.

These are node-container port mappings. They do not create a Kubernetes Service, deploy an ingress controller, or guarantee a process is listening on those ports. The host ports must also be available on Windows.

## Cluster creation

The cluster already exists and is reported verified. This command shows how the config can be used for an intentional fresh cluster; it is not needed for ordinary inspection:

```powershell
kind create cluster --config kubernetes/kind/cluster.yaml
```

- `kind create cluster` asks kind to create a local Kubernetes cluster.
- `--config` selects the repository configuration file.

Creating a cluster with an existing name can fail or require deliberate replacement. Do not run creation or deletion commands casually against a cluster containing work. This command is explanatory, not a claim it was run now.

## Verify context and API access

```powershell
kubectl config current-context
kubectl config get-contexts
kubectl cluster-info
```

- `current-context` prints the context kubectl will use; expected: `kind-devops-lab`.
- `get-contexts` lists known contexts and marks the active one.
- `cluster-info` requests cluster endpoint information. The verified endpoint is `https://127.0.0.1:60428`. The dynamically allocated port may differ after recreating the cluster.

## Inspect namespaces, labels, resources, and system Pods

```powershell
kubectl get namespaces
kubectl get nodes -o wide --show-labels
kubectl describe node devops-lab-control-plane
kubectl get pods -A -o wide
kubectl get pods -n kube-system
```

- `get namespaces` lists namespaces. Expected: `default`, `kube-node-lease`, `kube-public`, `kube-system`, and `local-path-storage`.
- `get nodes -o wide --show-labels` displays detailed node columns plus labels. Expected example for this cluster: one `Ready` node with `ingress-ready=true` and no taints. Its reported node capacity is 8 CPUs, 12091040 KiB memory, and 110 Pods. These are node capacity values, not host free resources or necessarily allocatable/free resources.
- `describe node ...` shows conditions, capacity/allocatable resources, labels, taints, and events. Expect node image `kindest/node:v1.37.0`, Debian GNU/Linux 13, WSL2 kernel, and runtime `containerd://2.3.4`.
- `get pods -A -o wide` lists Pods across all namespaces, including phase, readiness, and node.
- `get pods -n kube-system` focuses on Kubernetes system Pods. Supplied verification says all system Pods are Running and Ready. Exact names, counts, IPs, and ages vary; this guide does not invent a transcript.

A Pod phase of `Running` and readiness such as `1/1` are useful signals, but inspect details and events too. Not every Pod in every namespace is a system Pod.

## Resource interpretation

Capacity is the node's reported total: 8 CPU, 12091040 KiB memory, and 110 Pods. These values describe the kind node, not Windows host free resources. Allocatable resources can be lower because system processes need capacity, and current free resources can be lower still because workloads consume them. CPU and memory values may be displayed in different units. On one node, resource pressure affects the whole lab.

## Troubleshooting

- **Wrong context:** use `kubectl config current-context`; select the kind context only when this is the intended cluster.
- **API unreachable:** check `docker info`, then `kind get clusters`, then inspect `docker ps -a`. Confirm Docker Desktop runs and kubeconfig still points to this cluster.
- **Node NotReady:** inspect `kubectl describe node devops-lab-control-plane`, events, and system Pod status. Check Docker resource availability.
- **System Pod not ready:** use `kubectl describe pod -n kube-system POD` and `kubectl logs -n kube-system POD`; review events before changing anything.
- **Host port conflict:** a Windows process may already use 8080 or 8443. In PowerShell, inspect listeners with `Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 8080,8443 }`. No rows means no matching listening TCP socket was found at that moment. Check before changing configuration; a changed mapping requires cluster recreation to apply.
- **Port responds but no application:** the mapping only forwards traffic. It does not install a listener or workload.
- **Label does not enable ingress:** the label is metadata only. An ingress controller and appropriate Kubernetes resources are separate future work.

## Cleanup precautions

No destructive command is needed to inspect this cluster. Removing a kind cluster deletes its Kubernetes objects and local node containers/data. Commands such as `kind delete cluster --name devops-lab`, `docker system prune`, and broad container/volume deletion are intentionally not run here. Before cleanup, confirm the cluster name and whether its state/data can be discarded. Do not remove all Docker containers: kind nodes are Docker containers.

## Glossary

- **kind config:** YAML instructions kind reads when creating a cluster.
- **Context:** kubeconfig entry combining cluster, user, and namespace selection.
- **Port mapping:** forwarding between host and kind node container ports.
- **Node label:** key/value metadata used by selectors and scheduling rules.
- **Taint:** node rule that repels Pods unless they tolerate it; this node has none.
- **Capacity/allocatable:** total reported node resources versus resources available for Pods after reservations.
- **System Pod:** Pod running a cluster service, commonly in `kube-system`.
