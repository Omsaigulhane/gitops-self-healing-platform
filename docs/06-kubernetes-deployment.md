# Kubernetes Deployment

## Architecture

The local kind cluster runs the application in the `task-platform` namespace. The React/Nginx frontend is the only application entry point. The Ingress controller routes the host to the frontend Service; the frontend's existing Nginx configuration proxies `/api`, `/health`, and `/ready` to the `task-api` Service. The API connects to PostgreSQL through `task-postgres` DNS.

```mermaid
flowchart LR
  Browser -->|task-platform.local:8080| Ingress
  Ingress --> FrontendService --> FrontendPod
  FrontendPod -->|/api, /health, /ready| APIService --> APIPod
  APIPod -->|task-postgres:5432| PostgresService --> PostgresPod
  PostgresPod --> PVC[(2 GiB PVC)]
```

The API and frontend use local images tagged `task-api:dev` and `task-frontend:dev`, loaded directly into kind. PostgreSQL uses `postgres:16-alpine` and its own StatefulSet PVC. This storage is separate from both Compose and the standalone Task PostgreSQL volume. The API migration runs before the API process starts; it is idempotent through `schema_migrations`.

The cluster is a single-node local learning environment, not a production high-availability cluster. Its reported CPU and memory are node capacity, not host free resources.

## Resources in this project

The manifests are under `kubernetes/task-platform/`:

- `namespace.yaml`, `configmap.yaml`, and placeholder-only `secret.example.yaml`.
- `postgres.yaml`: one PostgreSQL StatefulSet, internal Service, and 2 GiB PVC template with database probes.
- `api.yaml`: one non-root API Deployment, ClusterIP Service, resource requests/limits, migration command, `/ready` readiness and `/health` liveness probes.
- `frontend.yaml`: one frontend Deployment and ClusterIP Service with HTTP probes.
- `ingress.yaml`: host `task-platform.local` routed to the frontend Service.

The ingress controller configuration specific to kind is in `kubernetes/ingress-controller/`. It adds a ClusterIP Service and a patch that selects the node labelled `ingress-ready=true` and binds pod host ports 80/443. The existing kind mappings continue to publish those node ports as host ports 8080/8443.

## Ingress controller choice

No controller was present before this deployment. The community `kubernetes/ingress-nginx` controller reached end of maintenance in March 2026, so this setup uses the maintained F5 NGINX Ingress Controller, pinned to v5.8.1. It was installed from its official manifests, without Helm; the NGINX compatibility notes cover Kubernetes 1.37. [Kubernetes retirement statement](https://kubernetes.io/blog/2026/01/29/ingress-nginx-statement/) · [NGINX Kubernetes compatibility](https://blog.nginx.org/blog/nginx-ingress-controller-5-8-connection-limits-auth-response-headers-and-offline-helm-installs) · [v5.8.1 release](https://github.com/nginx/kubernetes-ingress/releases/tag/v5.8.1)

Install its cluster-scoped resources and controller in the existing kind cluster:

```powershell
$base = 'https://raw.githubusercontent.com/nginx/kubernetes-ingress/v5.8.1'
kubectl apply -f "$base/deploy/crds.yaml"
kubectl apply -f "$base/deployments/common/ns-and-sa.yaml"
kubectl apply -f "$base/deployments/rbac/rbac.yaml"
kubectl apply -f "$base/deployments/common/nginx-config.yaml"
kubectl apply -f "$base/deployments/deployment/nginx-ingress.yaml"
kubectl apply -f "$base/deployments/common/ingress-class.yaml"
kubectl apply -f kubernetes/ingress-controller/clusterip-service.yaml
kubectl patch deployment nginx-ingress -n nginx-ingress --type=strategic `
  --patch-file kubernetes/ingress-controller/kind-hostports-patch.yaml
kubectl rollout status deployment/nginx-ingress -n nginx-ingress --timeout=300s
```

The ClusterIP Service is used for controller status and in-cluster access; hostPort 80/443 lets the existing kind node port mappings deliver host traffic to the controller. The controller is pinned to the existing `ingress-ready=true` node label.

## Build, load and deploy

Run these commands from the repository root. They do not publish images or recreate the cluster.

```powershell
docker build -f task-api/Dockerfile -t task-api:dev task-api
docker build -f task-frontend/Dockerfile -t task-frontend:dev task-frontend
kind load docker-image task-api:dev task-frontend:dev --name devops-lab

kubectl config use-context kind-devops-lab
kubectl apply -f kubernetes/task-platform/namespace.yaml
```

Create the real Secret from the ignored local `task-api/.env` without writing its values into a manifest or printing them:

```powershell
$local = @{}
Get-Content task-api/.env | ForEach-Object {
  if ($_ -match '^\s*([^#=]+)=(.*)$') { $local[$Matches[1].Trim()] = $Matches[2] }
}
$secret = @{
  apiVersion = 'v1'
  kind = 'Secret'
  metadata = @{ name = 'task-db-credentials'; namespace = 'task-platform' }
  type = 'Opaque'
  stringData = @{
    POSTGRES_DB = $local['POSTGRES_DB']
    POSTGRES_USER = $local['POSTGRES_USER']
    POSTGRES_PASSWORD = $local['POSTGRES_PASSWORD']
  }
} | ConvertTo-Json -Depth 8 -Compress
$secret | kubectl apply -f -
Remove-Variable local, secret

kubectl apply -f kubernetes/task-platform/configmap.yaml
kubectl apply -f kubernetes/task-platform/postgres.yaml
kubectl rollout status statefulset/task-postgres -n task-platform --timeout=300s
kubectl apply -f kubernetes/task-platform/api.yaml
kubectl apply -f kubernetes/task-platform/frontend.yaml
kubectl apply -f kubernetes/task-platform/ingress.yaml
kubectl rollout status deployment/task-api -n task-platform --timeout=300s
kubectl rollout status deployment/task-frontend -n task-platform --timeout=300s
```

`secret.example.yaml` contains placeholders only. Never replace those placeholders in the committed example or commit a real Secret. Kubernetes Secret values are base64 encoded by the API; this local cluster has no etcd encryption-at-rest configuration and is not a production secrets store.

## Verify

```powershell
kubectl get nodes -o wide
kubectl get pvc,pods,services,ingress -n task-platform -o wide
kubectl get ingressclass
kubectl rollout status deployment/nginx-ingress -n nginx-ingress --timeout=300s
curl.exe -i -H 'Host: task-platform.local' http://127.0.0.1:8080/health
curl.exe -i -H 'Host: task-platform.local' http://127.0.0.1:8080/ready
curl.exe -i -H 'Host: task-platform.local' http://127.0.0.1:8080/api/tasks
```

Expected response examples: `/health` returns `200` with `{"status":"ok","service":"task-api"}`; `/ready` returns `200` with `{"status":"ready","service":"task-api"}` when PostgreSQL is reachable. `kubectl get pvc` should show `Bound`; each application Pod should show `1/1 Running`. These are examples of expected behavior; compare them with the current output.

To browse using the configured host, Windows needs this hosts-file line:

```text
127.0.0.1 task-platform.local
```

Then browse to `http://task-platform.local:8080`. With user approval, this deployment added the hosts-file line above. If the browser cannot resolve it immediately, flush the Windows DNS cache or restart the browser. A temporary `kubectl port-forward -n task-platform service/task-frontend 18081:80` can be used to test the UI without relying on Ingress; stop that port-forward with Ctrl+C when finished.

For the persistent storage check, create a disposable task, restart only the database Pod with `kubectl rollout restart statefulset/task-postgres -n task-platform`, wait for the StatefulSet rollout, and confirm the task remains. Do not delete the PVC or its backing volume.

## Troubleshooting

- **PVC remains Pending:** inspect `kubectl describe pvc -n task-platform` and the `local-path-storage` provisioner Pod. Do not switch to `hostPath` or delete storage to troubleshoot.
- **PostgreSQL or API Pod is not Ready:** inspect Pod events with `kubectl describe pod -n task-platform` and verify that the `task-db-credentials` Secret exists and has all three expected keys. Do not print the Secret or its values.
- **API migration does not finish:** check that PostgreSQL is `1/1 Ready`, `DB_HOST` is `task-postgres`, and `DB_PORT` is `5432`; inspect API logs carefully and avoid exposing environment values.
- **Ingress returns 404:** use the `Host: task-platform.local` header, check `kubectl get ingressclass nginx`, and confirm the Ingress says class `nginx` and host `task-platform.local`.
- **Ingress returns 502:** check that both frontend and API Pods are Ready and that Services have endpoints (`kubectl get endpoints -n task-platform`).
- **Browser cannot resolve the host:** confirm the hosts-file line shown above and test with `ping -4 task-platform.local`; if the mapping is present, check local name-resolution policy and browser proxy settings, or use the temporary port-forward for the UI.
- **An image is ImagePullBackOff:** rebuild the local tag and load it into the correct cluster with `kind load docker-image ... --name devops-lab`; keep `imagePullPolicy: IfNotPresent`.

## Completion state

**Completed:** local app images built and loaded; task-platform manifests applied; PostgreSQL PVC Bound and database Pod Ready; API and frontend Deployments became Ready; NGINX Ingress Controller became Ready; Ingress-routed `/health`, `/ready`, and `/api/tasks` returned HTTP 200; browser UI create/list/edit/status/delete was exercised; the edited task persisted across a PostgreSQL Pod restart.

**Configured:** the approved Windows hosts-file mapping `127.0.0.1 task-platform.local` was added. **Not configured:** production HA, external secrets, TLS, Helm, Argo CD, monitoring, and deployment automation.

## Final hostname verification (2026-12-07)

**Verified:** the existing Windows hosts file contains the mapping `127.0.0.1 task-platform.local`; no hosts-file change or duplicate was needed during this verification. Windows `ping -4 task-platform.local` resolved it to `127.0.0.1`. Brave opened `http://task-platform.local:8080/` and displayed the Taskboard with `API connected` and `0 tasks`.

**Verified:** Docker CLI access worked when run with host access. The earlier `permission denied` for `npipe:////./pipe/dockerDesktopLinuxEngine` came from the restricted command session's access boundary, not a stopped or reset Docker Desktop daemon. Read-only Docker checks showed Engine 29.6.2; the existing kind node container was still running. No containers, images, or volumes were removed or recreated.

The active context was `kind-devops-lab`; `kubectl cluster-info` reported the control plane running at `https://127.0.0.1:60428`. The node `devops-lab-control-plane` was `Ready` on Kubernetes v1.37.0. The ingress controller and all three application Pods were `1/1 Running`; the PostgreSQL claim was `Bound` at 2 GiB. The API Pod showed 2 historical restarts (last 14 hours earlier), and was Ready at verification time.

Using the actual hostname and port, all requested HTTP checks returned **200 OK**:

| URL | Result |
| --- | --- |
| `http://task-platform.local:8080/` | React application HTML served by NGINX |
| `http://task-platform.local:8080/health` | `{"status":"ok","service":"task-api"}` |
| `http://task-platform.local:8080/ready` | `{"status":"ready","service":"task-api"}` |
| `http://task-platform.local:8080/api/tasks` | `[]` |

Some non-elevated shell probes could not read the Docker named pipe, resolve the `.local` hostname, or reach the kind API. Repeating the checks with host access showed that Docker and the cluster were healthy; Windows `ping` and the browser resolved the hosts-file entry correctly. No Docker, cluster, workload, application, Compose, banking, or kind configuration changes were needed for final verification.
