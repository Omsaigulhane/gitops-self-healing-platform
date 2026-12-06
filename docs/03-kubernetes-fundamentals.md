# 03 — Kubernetes fundamentals

## Learning objectives

Describe Kubernetes' control plane and worker-node responsibilities, core workload and networking objects, scheduling and self-healing, and where storage and networking fit.

## Current project state

**Completed:** one local kind node, `devops-lab-control-plane`, running Kubernetes v1.37.0 and reported Ready; system Pods were verified Running and Ready. Namespaces include `default`, `kube-node-lease`, `kube-public`, `kube-system`, and `local-path-storage`.

**Planned/not installed:** the repository contains no application Deployment or Service. Helm, Argo CD, NGINX Ingress, Argo Rollouts, Prometheus, Grafana, Loki, and Alertmanager are not installed. The node's `ingress-ready=true` label is only a label; it does not install an ingress controller. This is a single-node local learning environment, not a production HA cluster.

## Architecture: simple first

Kubernetes manages containerized applications. You describe the desired result—such as “keep three copies running”—and the control plane continually compares that request with reality. Nodes run the Pods. `kubectl` talks to the API server, which stores and coordinates desired state.

```mermaid
flowchart TB
  U[kubectl / operator] --> API[API server]
  API <--> ETCD[(etcd: cluster state)]
  API <--> CM[Controller manager]
  API <--> S[Scheduler]
  API <--> K[Kubelet on node]
  K --> CR[Container runtime]
  CR --> P[Pods]
  P --> NET[CNI networking]
  P --> PV[Persistent volumes when configured]
  DNS[CoreDNS] --> P
  KP[kube-proxy or service dataplane] --> P
```

## Control plane components

- **API server (`kube-apiserver`):** front door for Kubernetes. It authenticates and validates requests, then exposes the API. `kubectl` communicates with it.
- **etcd:** consistent key-value database containing cluster state and configuration. Backups and secure operation matter in production.
- **Scheduler (`kube-scheduler`):** selects a suitable node for each unscheduled Pod, considering requests, constraints, affinity, taints, and available capacity. It does not start the container itself.
- **Controller manager (`kube-controller-manager`):** runs controllers that compare observed state with desired state and request corrections. A Deployment controller, for example, helps maintain the desired ReplicaSet.

In this kind cluster, the single node has both control-plane and node responsibilities. This simplifies learning and removes redundancy.

## Node components and runtime

A **node** supplies CPU, memory, and a runtime environment for Pods. The **kubelet** runs on each node, watches for assigned Pods, asks the container runtime to run their containers, and reports status. The runtime here is `containerd` (`containerd://2.3.4`). The runtime implements low-level container operations; it is not the Kubernetes scheduler.

The **CNI (Container Network Interface)** is the plugin interface commonly used to configure Pod networking. A network plugin gives Pods routable connectivity. Do not confuse CNI with the `Service` API abstraction. **kube-proxy** traditionally programs node networking rules for Services; some clusters use a different service dataplane, so the implementation depends on the cluster.

**CoreDNS** provides cluster DNS so workloads can resolve service names. System components are often packaged as Pods and run in `kube-system`; exact implementations can vary by distribution.

## Workload and service objects

- **Pod:** smallest schedulable Kubernetes unit, usually one application container plus related containers and shared resources. Pods are replaceable, not durable identities.
- **Deployment:** declares a desired number of interchangeable replicas and a Pod template. It manages rollout and rollback behavior for stateless workloads.
- **ReplicaSet:** maintains a requested number of matching Pods. Usually a Deployment owns it; teams normally change Deployments rather than editing a ReplicaSet directly.
- **Service:** stable virtual address and name that selects matching Pods. It decouples clients from changing Pod IPs. Common types include `ClusterIP`, `NodePort`, and `LoadBalancer`; availability and behavior depend on cluster setup.
- **Namespace:** logical grouping and naming scope for many resources. It is not a separate cluster or a strong security boundary by itself.

## Scheduling and self-healing

You submit desired state. The scheduler binds new Pods to nodes. Kubelet and the runtime start them. Controllers observe whether reality matches the declaration. If a Pod managed by a Deployment disappears, its controller requests a replacement. Readiness and liveness probes, when configured, help Kubernetes decide whether a container is ready for traffic or should be restarted.

Self-healing has limits: Kubernetes can replace failed Pods and reschedule workloads if eligible capacity exists, but it cannot fix every application bug, restore data without backups, or create redundant capacity on a single-node cluster. Node loss takes this whole local cluster offline.

## Persistent storage

Containers and Pods can be replaced. Persistent storage uses objects such as **PersistentVolume (PV)**, **PersistentVolumeClaim (PVC)**, and **StorageClass** to request and provide storage. A provisioner may create volumes dynamically. The presence of the `local-path-storage` namespace only confirms a namespace exists; by itself it does not prove a particular claim or application data volume is configured. Local-path storage is tied to the local node and is not equivalent to replicated production storage.

## Useful read-only commands

```powershell
kubectl get nodes -o wide
kubectl get namespaces
kubectl get pods -A
kubectl get deployments -A
kubectl get services -A
kubectl describe node devops-lab-control-plane
```

Each `get` lists the named resource; `-A` means all namespaces; `-o wide` adds columns; `describe` provides detailed observed state and events. These inspect the cluster. Supplied facts: one Ready node, five listed namespaces, and all Kubernetes system Pods verified Running and Ready. No application workload has been reported as deployed, so do not assume application Deployments or Services exist. Exact output depends on when queried.

## Common mistakes and troubleshooting

- **“Pod is the app.”** A Pod is a replaceable execution unit; use controllers such as Deployments to maintain replicas.
- **“Service points to one Pod forever.”** A Service selects matching Pods and offers a stable endpoint as Pods change.
- **“Label means controller installed.”** `ingress-ready=true` is node metadata. It does not install NGINX Ingress.
- **Pod Pending:** inspect `kubectl describe pod`; check scheduling events, resource requests, node readiness, and constraints.
- **ImagePullBackOff:** inspect image name/tag and registry access with `kubectl describe pod`.
- **CrashLoopBackOff:** inspect `kubectl logs POD` and `kubectl describe pod POD`; review application/configuration or probe issues.
- **Service has no endpoints:** inspect its selector and Pod labels; check readiness.
- **No production resilience:** one node cannot withstand node failure. Replicas on the same node do not provide node-level HA.

## Glossary

- **Control plane:** components that expose and reconcile cluster state.
- **Node:** machine or VM where Pods run; kind uses a container as a node.
- **Desired state:** declared outcome Kubernetes attempts to maintain.
- **Label/selector:** key-value metadata and matching rule used to group resources.
- **Probe:** health check Kubernetes uses for readiness, liveness, or startup.
- **CNI:** interface for Pod network plugins.
- **PV/PVC:** provisioned storage and a workload's request for storage.
- **HA:** high availability through redundancy and failure tolerance.
