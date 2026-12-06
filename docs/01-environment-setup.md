# 01 — Environment setup

## Learning objectives

By the end, you can identify the tools used in this lab, verify that they work from PowerShell, and explain how Windows, WSL2, Docker, kind, and kubectl fit together.

## What is configured today

**Completed and verified (as supplied for this project):** Windows 11 Home; PowerShell 5.1; Docker Desktop 4.83.0; Docker Engine 29.6.2; Docker Compose 5.3.1; Docker uses Linux containers through WSL2; `hello-world` ran successfully; kind v0.33.0; kubectl v1.36.1; and a `devops-lab` kind cluster running Kubernetes v1.37.0. Its node is Ready, and system Pods were verified Running and Ready.

**Planned:** this repository currently contains only `kubernetes/kind/cluster.yaml`. Helm, Argo CD, NGINX Ingress, Argo Rollouts, Prometheus, Grafana, Loki, and Alertmanager are not installed or configured here. Docker Compose is installed, but that does not mean the project has a Compose application.

The cluster is a single-node local learning environment, not a production high-availability (HA) cluster.

## Concepts, simple first

Think of the workstation as a workshop. Docker builds and runs packaged applications. Kubernetes coordinates application containers. `kind` creates a small Kubernetes cluster using Docker containers as its nodes. `kubectl` is the command-line client used to ask the Kubernetes API what is happening and request changes. PowerShell is where these commands are entered.

Technically, Docker Desktop provides Docker Engine and integrates it with the WSL2 Linux backend. kind uses that engine to create Linux node containers. Each kind node runs Kubernetes components and containerd. `kubectl` reads a kubeconfig context and sends requests to the cluster API server. The current API endpoint is `https://127.0.0.1:60428`; this port may change if the cluster is recreated.

```mermaid
flowchart LR
  P[PowerShell] -->|docker commands| DD[Docker Desktop]
  DD --> DE[Docker Engine via WSL2]
  DE -->|runs node containers| K[kind cluster]
  P -->|kubectl via kubeconfig| API[Kubernetes API server]
  API --> K
```

## Prerequisites and verification

Open PowerShell. These commands inspect the environment and do not install or change anything.

```powershell
$PSVersionTable.PSVersion
```

`$PSVersionTable` is a built-in PowerShell variable; `.PSVersion` selects its version field. The verified shell is 5.1.

```powershell
docker --version
docker compose version
docker info
```

- `docker --version` reports Docker CLI version information. The verified Engine version is 29.6.2; CLI and Engine are separate versioned parts.
- `docker compose version` reports the Compose plugin version, verified as 5.3.1.
- `docker info` prints engine details. Check that the server is reachable and serves Linux containers. It prints many lines, so inspect the server section too.

```powershell
docker run --rm hello-world
```

`docker run` asks Docker to create and start a container from the `hello-world` image. `--rm` removes the stopped container afterwards. The image prints a success message when it can run. This check has already succeeded in the supplied environment verification.

```powershell
kind version
kubectl version --client
kubectl cluster-info
kubectl get nodes -o wide
```

- `kind version` reports kind v0.33.0.
- `kubectl version --client` checks the client (v1.36.1). Client output flags can vary by kubectl release.
- `kubectl cluster-info` checks that the current context can reach a cluster.
- `kubectl get nodes -o wide` lists nodes and details. Expected here: `devops-lab-control-plane` is `Ready`, Kubernetes v1.37.0, image `kindest/node:v1.37.0`, containerd `2.3.4`, Debian GNU/Linux 13, and a WSL2 Linux kernel.

Do not infer that a component is installed just because its command exists. `docker compose version` verifies the Compose tool, not a project application.

## Installation sequence for a new workstation

This workstation is already set up. For a new one, install Docker Desktop with its WSL2 backend, enable the Linux-container engine, and install compatible kind and kubectl releases using their official instructions. Restart PowerShell after changing PATH. Then check versions and run the harmless `hello-world` check before creating a cluster. Installer screens and package delivery change over time, so use current official instructions.

## Common mistakes and troubleshooting

- **Docker cannot connect:** start Docker Desktop, wait for its engine, then inspect `docker info`. Confirm Linux containers are active.
- **kind cannot create nodes:** ensure Docker is healthy and has CPU, memory, and disk available. Inspect `docker ps -a` for node containers.
- **kubectl shows connection refused or a different cluster:** inspect `kubectl config current-context` and `kubectl config get-contexts`; intended context is normally `kind-devops-lab`.
- **Command not recognized:** close and reopen PowerShell after installation and inspect `$env:PATH`.
- **Version mismatch:** client and cluster versions need not be identical, but should be compatible. Here kubectl v1.36.1 talks to Kubernetes v1.37.0; the supplied verification says this cluster is reachable.

## Glossary

- **CLI:** text-based command-line interface.
- **WSL2:** Windows Subsystem for Linux version 2, which provides a Linux kernel environment on Windows.
- **Docker Engine:** service that builds images and runs containers.
- **kind:** Kubernetes-in-Docker; a tool for local clusters whose nodes are containers.
- **kubectl:** Kubernetes command-line client.
- **kubeconfig/context:** client configuration and named cluster/user selection used by kubectl.
- **HA:** high availability; an architecture designed to remain available through component failures.
