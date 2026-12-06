# 02 — Docker fundamentals

## Learning objectives

Explain images, containers, registries, Docker Engine and Desktop, WSL2, volumes, networks, Compose, and how containers differ from virtual machines. Run and inspect basic commands safely.

## What is present in this project

**Completed:** Docker Desktop 4.83.0, Docker Engine 29.6.2, Docker Compose 5.3.1, Linux containers through WSL2, and a successful `hello-world` check (environment facts supplied for this project).

**Planned/not present:** no application source, Dockerfile, Compose application, or registry configuration appears in the current repository. No project application image has been documented. Docker is also the local engine kind uses to run Kubernetes node containers.

## Concepts: simple first, then technical

An **image** is a packaged template. A **container** is a running or stopped instance created from that template. A **registry** stores and distributes images, much like a library. A **volume** keeps data outside a container's writable layer. A **network** lets containers communicate. **Compose** describes and starts a group of related containers.

Technically, an image consists of immutable filesystem layers plus metadata such as entry point and default command. The engine creates a container with a writable layer and isolated processes, filesystem view, and network configuration. Registries implement image push/pull APIs; Docker Hub is one example, but no registry is configured by this project. Volumes are engine-managed storage objects. Compose reads a YAML model and asks Docker Engine to create services, networks, and volumes.

```mermaid
flowchart LR
  DF[Dockerfile] -->|build| I[Image]
  R[Registry] -->|pull| I
  I -->|run| C[Container]
  C --> V[Volume: persistent data]
  C --> N[Network: connectivity]
  Y[Compose YAML] -->|describes group| E[Docker Engine]
  E --> C
```

## Docker Engine, Desktop, and WSL2

The **Docker Engine** is the client/server system that builds images and runs containers. A command such as `docker ps` is sent by the CLI to the engine API.

**Docker Desktop** is the Windows application that manages the engine and integrations, including a WSL2 backend in this setup. WSL2 supplies the Linux kernel needed for Linux containers. This does not mean each container contains a full Linux VM: containers share the kernel provided by the Linux environment. Docker Desktop's version and Docker Engine's version describe different components.

## Container versus virtual machine

A VM virtualizes hardware and normally boots its own guest operating system and kernel. A Linux container isolates processes while sharing the host Linux kernel. Containers usually start faster and use fewer resources, but share the kernel boundary; they are not tiny independent VMs. On this Windows machine, WSL2 provides the Linux kernel environment managed through Docker Desktop.

## Safe command examples

```powershell
docker --version
docker compose version
docker info
docker run --rm hello-world
docker image ls
docker ps
docker ps -a
```

- `docker --version` prints CLI version information.
- `docker compose version` prints Compose version information.
- `docker info` reports engine state and configuration; it is read-only.
- `docker run --rm hello-world` runs the sample and removes its stopped container. First use may pull the image from a registry.
- `docker image ls` lists images cached locally; an empty list is possible before images are pulled.
- `docker ps` lists running containers; this can include kind node containers.
- `docker ps -a` includes stopped containers too. Review before cleanup because kind nodes are containers as well.

Typical `hello-world` output includes “Hello from Docker!” and confirms that an image was pulled and run. Exact IDs and timing differ. This success is reported as verified for the environment; these examples are not a claim of a new command run.

## Volumes and networks

A container's writable layer normally belongs to that container's lifecycle. A named volume can outlive a container and is appropriate for data that should persist. A bind mount maps a host path into a container and is useful for source code during development. Do not store important data only in a disposable container layer.

Docker networks provide connectivity and name-based discovery among attached containers. Network reachability does not automatically publish a service to the host; port publishing maps a host port to a container port. In the kind configuration, Docker port mappings expose node ports 80 and 443 at host ports 8080 and 8443.

## Compose

Compose describes a multi-container application in YAML, usually `compose.yaml`. A future application might use `docker compose up --build` and `docker compose ps`; this repository has no Compose file, so those commands are illustrative and would not currently launch project services.

## Common mistakes and troubleshooting

- **Image and container confused:** an image is the template; a container is an instance.
- **Data disappeared:** data in a removed container's writable layer is not a backup. Use a volume or bind mount when persistence is intended.
- **Service not reachable:** check that it is running, listening on the expected interface and port, and that publishing/network rules are correct.
- **Too much cleanup:** `docker ps -a` can show kind's Kubernetes nodes. Do not use broad prune/remove commands without identifying what they delete.
- **Compose says no configuration file:** this repository has no Compose application file today.
- **Docker daemon unavailable:** start Docker Desktop and verify `docker info` can contact the server.

## Glossary

- **Image:** immutable, layered package used to create containers.
- **Container:** isolated process environment created from an image.
- **Registry:** service for storing and distributing images.
- **Volume:** engine-managed persistent storage.
- **Bind mount:** mapping of a host filesystem path into a container.
- **Port publishing:** host-to-container port forwarding.
- **Compose:** declarative model for a multi-container application.
