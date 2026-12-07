# Argo CD GitOps

## What GitOps adds

GitOps keeps the desired Kubernetes configuration in Git. Argo CD watches a chosen repository revision, renders its manifests, compares them with the cluster, and reports whether they match. A human or an explicitly enabled sync policy then applies changes. Git becomes the reviewable source of desired state; Kubernetes remains the runtime.

This project uses the Helm chart at `helm/task-platform` as the Application source. The source branch is `master`, which is the current local branch. The owner supplied `https://github.com/Omsaigulhane/gitops-self-healing-platform`, and it is now configured as local Git remote `origin` and in the Application manifest. `git ls-remote --heads origin` returned no refs, and the chart is not yet tracked, so the manifest is not applied and Git synchronization has not been verified. The chart must be committed and pushed to `master` before Argo CD can fetch it; no commit or push has been performed.

## Argo CD version and installation

The cluster is Kubernetes v1.37. Argo CD's official tested-version table lists Argo CD 3.6 as tested with Kubernetes 1.37; this setup pins the official stable release to **v3.6.3**. See the [Argo CD installation compatibility table](https://argo-cd.readthedocs.io/en/stable/operator-manual/installation/) and [v3.6.3 release](https://github.com/argoproj/argo-cd/releases/tag/v3.6.3).

`gitops/argocd/install.yaml` is the official, version-pinned non-HA release manifest. Install it in the separate `argocd` namespace:

```powershell
kubectl create namespace argocd
kubectl apply --server-side -n argocd -f gitops/argocd/install.yaml
kubectl wait --for=condition=Ready pods --all -n argocd --timeout=600s
kubectl get pods,services -n argocd -o wide
```

Do not install Argo CD in `task-platform`. The local installation is non-HA, appropriate for a single-node learning cluster only. Upstream uses server-side apply for the installation manifest because of its large CRDs.

### Local UI/API access

Use a loopback-only port-forward; this does not publish Argo CD through Ingress or change kind host ports:

```powershell
kubectl port-forward --address 127.0.0.1 -n argocd service/argocd-server 18080:443
```

Open `https://localhost:18080`. The server uses TLS; a local generated certificate may not be trusted by the browser. Do not bypass a browser certificate warning. The official [Getting Started guide](https://argo-cd.readthedocs.io/en/stable/getting_started/) describes port-forward access and the initial admin account. Retrieve the one-time initial password only in a private local terminal with `argocd admin initial-password -n argocd`, then change it. Never paste it into Git, chat, or logs. Stop port-forward with Ctrl+C when finished.

## Application source and safety settings

`gitops/applications/task-platform.yaml` describes:

- Git source `https://github.com/Omsaigulhane/gitops-self-healing-platform`, path `helm/task-platform`, revision `master`.
- Destination cluster `https://kubernetes.default.svc`, namespace `task-platform`.
- Helm values preserving local image tags, Ingress host/class, existing `task-db-credentials` Secret reference, and `namespace.create: false`.
- Manual sync. Automated sync, pruning, and self-healing are not enabled during migration.
- `Delete=false` as a resource deletion safeguard, plus no Application cascading-deletion finalizer.

Do not apply this manifest until the chart path exists at the remote `master` revision and the existing resources have been reviewed. The repository currently returns no branch refs. Validate the source and rendered chart once the approved push makes `master` available.

### Why this does not adopt the current application yet

The live API Deployment, frontend Deployment, PostgreSQL StatefulSet, Services, ConfigMap, Ingress, Namespace, and PostgreSQL Secret were created outside Helm/Argo CD. The workloads have no Helm release annotations or `app.kubernetes.io/managed-by: Helm` label. There is no Helm release in the namespace. The live Secret is external to the chart, and the StatefulSet owns a bound 2 GiB PVC. Matching object names alone does not prove a safe adoption: applying the chart changes metadata and pod-template labels, while pruning could remove objects or interrupt service.

Use this staged migration before enabling automation:

1. Confirm a recoverable PostgreSQL backup and record the live PVC name, bound PV, Secret name/keys, images, selectors, and probe settings. Do not put Secret values in Git.
2. Put the exact chart and Application configuration on the selected Git branch. Keep `namespace.create: false`, `createSecret: false`, and the existing Secret name.
3. Register the Application with manual sync and inspect the Argo CD diff. Stop if it proposes deleting/replacing the StatefulSet, PVC, Secret, Namespace, Services, or any data-bearing resource.
4. Approve a controlled manual sync with pruning disabled; then verify the original PVC remains Bound, the task data is present, and every Pod is Ready before proceeding.
5. Consider self-healing only after ownership and drift behavior are understood. Keep pruning disabled initially. Enable prune only after documenting and approving an explicit deletion policy, including safeguards for PostgreSQL storage and credentials.

The chart's StatefulSet uses the same name and selector as the live StatefulSet, and its PVC template name/size match, but this is not an adoption guarantee. This project has not performed the migration.

## Sync and health status

- **Synced** means live resources match the selected Git revision and Helm values. **OutOfSync** means a difference exists; review the diff before a manual sync.
- **Healthy** means Argo CD's resource health checks consider the application healthy. Check Pod readiness and `/ready` for the API as well; a Synced state by itself does not prove runtime health.
- **Progressing**, **Degraded**, or **Missing** indicates resources are still starting, unhealthy, or absent. Inspect the resource tree, events, and Pod logs without printing Secret values.
- With automated sync/self-heal disabled, manual edits are reported as drift (`OutOfSync`) and are not automatically overwritten. A reviewed manual sync can reconcile them.

Useful checks after a real Application is configured:

```powershell
kubectl get applications -n argocd
kubectl describe application task-platform -n argocd
kubectl get pods,svc,pvc,ingress -n task-platform -o wide
kubectl get events -n task-platform --sort-by=.lastTimestamp
```

Argo CD's [automated sync documentation](https://argo-cd.readthedocs.io/en/stable/user-guide/auto_sync/) explains automated sync, self-heal, and pruning. Its [Application deletion guide](https://argo-cd.readthedocs.io/en/stable/user-guide/app_deletion/) explains cascading deletion and finalizers. Keep deletion disabled until resource ownership and storage behavior are verified.

## GitHub repository setup dependency

The supplied GitHub URL is configured as local `origin`; no remote branches currently exist. The current local branch is `master`, but the chart and Phase 7 files are untracked. Stage and commit the intended chart and GitOps files, then push `master` only after the owner explicitly approves. Argo CD cannot fetch or synchronize this Application until that remote branch contains the chart.

## Current phase status

**Installed and verified:** official Argo CD v3.6.3 non-HA components are installed in `argocd`; all seven Argo CD Pods became Ready. A loopback-only port-forward at `127.0.0.1:18080` returned HTTP 200 for the UI root and `/api/version` (`v3.6.3`) with TLS certificate validation enabled. The generated initial admin Secret exists; its credential value was not retrieved or printed. The live application Pods remained Ready and the PostgreSQL claim remained Bound.

**Validated but not created:** the Application YAML passed `kubectl apply --dry-run=server` against the installed Argo CD CRD. It points to the supplied repository, but was not applied because the remote has no branch containing the chart. Argo CD has not fetched a source or synchronized Git content.

**Pending dependency:** the supplied `origin` has no refs; the local branch is `master` and the chart is untracked. Git synchronization requires an approved commit and push containing the chart. No push is authorized or performed. No application migration or sync was performed by this phase.
