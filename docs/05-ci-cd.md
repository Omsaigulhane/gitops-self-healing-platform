# CI/CD with GitHub Actions and GHCR

## What this workflow does

The workflow in `.github/workflows/ci-cd.yaml` checks changes before they are accepted and publishes container images only after a successful push to the repository's default branch.

### Triggers

- Pushes to `master` or `main` run the checks. Only a push to the configured default branch can publish images.
- Pull requests targeting `master` or `main` run the checks and image scans. Pull requests do not publish images, including pull requests from forks.

### Jobs

| Job | Purpose |
| --- | --- |
| Backend tests | Uses Node.js 24, runs `npm ci`, then `npm test` in `task-api`. Tests inject an in-memory repository, so they do not need PostgreSQL or `.env`. |
| Frontend build | Uses Node.js 24, installs the locked dependencies, and runs `npm run build` in `task-frontend`. |
| Secret scan | Gitleaks scans the repository history for accidentally committed secrets. Findings fail the job; the workflow disables comments and artifact uploads. |
| Docker build and scan | Docker Buildx builds both existing Dockerfiles. Trivy reports HIGH and CRITICAL findings and fails the job for CRITICAL findings. |
| GHCR publishing | Waits for all checks to pass and runs only for a push to the default branch. It builds and pushes both images. |

Each job starts with read-only repository access. Only the publishing job receives `packages: write`, through GitHub's built-in `GITHUB_TOKEN`; there is no personal access token or custom registry secret.

## Image names and tags

Names are derived from the GitHub repository at runtime and converted to lowercase:

```text
ghcr.io/OWNER/REPOSITORY/task-api:COMMIT_SHA
ghcr.io/OWNER/REPOSITORY/task-api:latest
ghcr.io/OWNER/REPOSITORY/task-frontend:COMMIT_SHA
ghcr.io/OWNER/REPOSITORY/task-frontend:latest
```

The commit SHA tag identifies the exact source revision. `latest` points to the most recently published default-branch build. Images are not published for pull requests.

## Inspect a failed run

1. Open the repository on GitHub and select **Actions**.
2. Select the **CI and GHCR** workflow and open the failed run.
3. Expand the failed job and step. Read the first error and surrounding log lines.
4. For tests or builds, reproduce locally from the matching directory with `npm ci` followed by `npm test` or `npm run build`.
5. For image scans, review the Trivy table in the Docker build and scan job. Resolve or assess CRITICAL findings before relying on an image.

## Current status

The workflow is configured locally; it has not been run by GitHub Actions because this checkout has no Git remote configured. GHCR publishing and hosted workflow results therefore remain unverified. The workflow does not deploy to Kubernetes. Kubernetes, Helm, Argo CD, monitoring, and rollout automation are later work and are not installed by this milestone.
