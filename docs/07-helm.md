# Helm Chart: Task Platform

## What Helm solves

Helm packages Kubernetes YAML into a chart with reusable templates and configurable values. It records each installation as a release, so operators can inspect revisions, upgrade configuration, and roll back a release. Helm renders Kubernetes resources; it does not replace Kubernetes or guarantee that an application is healthy.

This chart packages the current three-tier application: React served by NGINX, an Express API, and PostgreSQL with persistent storage. It keeps the existing service names and NGINX-to-API routing. The chart is for packaging and validation in this phase; it has **not** been installed over the running deployment.

## Chart layout

```text
helm/task-platform/
├── Chart.yaml
├── values.yaml
├── .helmignore
└── templates/
    ├── _helpers.tpl
    ├── namespace.yaml
    ├── configmap.yaml
    ├── secret.yaml
    ├── postgres.yaml
    ├── api.yaml
    ├── frontend.yaml
    ├── ingress.yaml
    └── NOTES.txt
```

- `Chart.yaml` identifies the chart and its version.
- `values.yaml` provides defaults matching the local `task-platform` resources, including the local image tags, ports, one replica, probes, resource requests/limits, 2 GiB database storage, and `task-platform.local` Ingress host.
- `templates/` contains Kubernetes YAML with Helm placeholders. `_helpers.tpl` centralizes labels and credential Secret selection.
- `secret.yaml` renders nothing by default. `postgres.auth.createSecret` must be explicitly enabled to render a Secret; credentials are empty in committed defaults. Prefer a Secret created separately and set `postgres.auth.existingSecret` to its name.
- `.helmignore` excludes common local files and secrets from chart packaging.

## Inspect and validate without installing

Run from the project root:

```powershell
helm lint .\helm\task-platform
helm template task-platform .\helm\task-platform --namespace task-platform
helm template task-platform .\helm\task-platform --namespace task-platform |
  kubectl apply --dry-run=client -f -
```

`helm lint` checks chart structure and common errors. `helm template` renders Kubernetes YAML locally; it does not contact or change the cluster. The dry run asks kubectl to validate rendered objects without persisting them. Review rendered output before any real install or upgrade.

Configurable values can be supplied through a separate values file (keep secret values out of committed files) or individual options, for example:

```powershell
helm template task-platform .\helm\task-platform --namespace task-platform `
  --set ingress.host=tasks.example.test `
  --set api.replicas=2
```

## Supply database credentials safely

By default, the chart expects a Secret named `task-db-credentials` containing keys `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. Create or provision that Secret out of band in the release namespace, using an approved secret manager or a protected local process. Do not place real credentials in `values.yaml`, a committed override file, shell history, or source control. For another Secret name, set `postgres.auth.existingSecret` in a private override file or with `--set`.

An optional chart-managed Secret can be enabled with `postgres.auth.createSecret=true`, but its values would be stored in Helm release data. Prefer an externally managed Secret for real credentials. Never use real credentials with `helm template` output that is saved or shared.

## Install, upgrade, rollback, and remove

The following commands illustrate release operations. **Do not run them against the current `task-platform` namespace yet.** The live resources already use the same Kubernetes object names, and Helm cannot safely adopt them automatically. A separate migration/adoption plan must preserve the existing PVC and Secret before a first release install.

For a fresh target namespace, create the namespace and its Secret before installing. For this local project, the ignored `task-api/.env` can be used as a source; it contains credentials and must never be committed or printed:

```powershell
kubectl create namespace task-platform
kubectl create secret generic task-db-credentials `
  --namespace task-platform `
  --from-env-file=task-api/.env

helm install task-platform .\helm\task-platform `
  --namespace task-platform `
  --set namespace.create=false
```

The Secret receives the environment-file keys; the chart references only `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. If the namespace or Secret already exists, inspect it first and do not overwrite or replace it blindly.

After changing chart values or a private, non-secret override file:

```powershell
helm upgrade task-platform .\helm\task-platform `
  --namespace task-platform --reuse-values
```

Inspect changes before applying them with `helm template` (or `helm diff` if that optional plugin is installed). View revisions and roll back to a known revision with:

```powershell
helm history task-platform --namespace task-platform
helm rollback task-platform 1 --namespace task-platform
```

Uninstall removes Helm-managed Kubernetes objects. **It can interrupt the application and must not be treated as a database cleanup command.** StatefulSet PVCs are generally retained after uninstall, but verify the actual claim and storage retention policy before any removal. Never delete the PostgreSQL PVC as part of routine chart rollback or uninstall.

## Troubleshooting

- **`helm` is not recognized:** install Helm CLI from the official Helm distribution, open a new PowerShell session, and verify with `helm version`.
- **Chart lint or render fails:** check YAML indentation and template field paths, then rerun `helm lint` and `helm template`.
- **Pods cannot start because a Secret is missing:** verify the Secret exists in the same namespace and has the three exact keys; do not print its values.
- **Image pull errors with local `:dev` images:** ensure images are loaded into the intended kind cluster and retain `IfNotPresent` for local development.
- **Ingress gives 404/502:** check the `nginx` IngressClass, host, frontend Service endpoints, and the frontend NGINX proxy target `http://task-api:3001`.
- **PVC is Pending:** inspect PVC events and the cluster's StorageClass/provisioner. Do not replace persistent storage with `hostPath` or delete data to troubleshoot.
- **Upgrade proposes unexpected resource changes:** stop before applying it; compare the rendered resource names, selectors, ports, probes, Secret references, and PVC template with the live deployment. Do not use Helm to replace the running deployment until the migration/adoption plan is approved.

## Local environment note

The current kind cluster is a single-node local learning environment, not a production HA cluster. PostgreSQL is one StatefulSet replica with a persistent claim. The existing NGINX Ingress Controller is installed separately from this application chart and is not managed by it.

## Phase 6 validation status

**Completed without installing the chart:** Helm v4.3.3 `helm lint` reported one chart linted and zero failures (with the optional icon recommendation). `helm template` rendered the expected Namespace, ConfigMap, three Services, API and frontend Deployments, PostgreSQL StatefulSet, and Ingress. The default render did not contain a Secret object. Kubectl client dry-run validation accepted every rendered object. An override render changed the API replica count and Ingress host as expected.

Rendered defaults were compared with the live deployment: resource names, image tags, ports, one-replica counts, ConfigMap values, external Secret references, migration command, probes, resource requests/limits, PostgreSQL claim-template size, and Ingress class/host/path match. The rendered chart adds Helm bookkeeping labels while preserving the live workload selector labels. No Helm release was installed and no live Kubernetes resource was changed.
