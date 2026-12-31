# MiniStore

MiniStore is a very small online shop. It exists to teach **building, packaging and deploying** software, not to be a real shop.

The same source code is deployed in several ways:

| Way to run it | What you learn |
|---|---|
| `dotnet run` + `ng serve` | Local development, dev proxy |
| `dotnet publish` + IIS | Traditional deployment on a Windows server |
| Docker | Packaging an app with everything it needs |
| GitHub Actions + GHCR | CI/CD: automatic build, test and image publishing |
| GitHub Pages | Static hosting (demo mode only) |
| Kubernetes | Running containers as replicated Pods |

**Features:** catalog of 6 products, shopping cart (add, remove, change quantity, total), checkout, order confirmation, version in the footer.

> **Orders are not persisted.** Products and orders live in memory inside the .NET process. When the application restarts (or a Pod is replaced), all orders are lost. There is no database, no authentication and no payment on purpose. With 2 Kubernetes replicas, each Pod has its own separate memory.

---

## Table of contents

1. [Architecture](#1-architecture)
2. [Project structure](#2-project-structure)
3. [Run locally](#3-run-locally)
4. [Environments: LOCAL, DEV, TEST, PROD](#4-environments-local-dev-test-prod)
5. [Build and publish (traditional)](#5-build-and-publish-traditional)
6. [Deploy to IIS](#6-deploy-to-iis)
7. [Docker](#7-docker)
8. [GitHub Actions: CI and CD](#8-github-actions-ci-and-cd)
9. [GitHub Pages (public demo)](#9-github-pages-public-demo)
10. [Kubernetes](#10-kubernetes)
11. [From source code to a running Pod](#11-from-source-code-to-a-running-pod)
12. [Vocabulary](#12-vocabulary)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. Architecture

```
 Browser
    |
    |  https://host/            (Angular files: index.html, main.js, images)
    |  https://host/api/...     (JSON)
    v
+--------------------------------------------+
|  ASP.NET Core (.NET 8)  - one process      |
|   - static files from wwwroot (Angular)    |
|   - /api/products, /api/orders, /api/version
|   - /health                                |
|   - in-memory products and orders          |
+--------------------------------------------+
```

* **Frontend:** Angular 18, standalone components. Components never call HTTP directly. All backend communication is in `frontend/src/app/store-api.service.ts`.
* **Backend:** ASP.NET Core Web API with Controllers (HTTP) and Services (logic). The server **recalculates the order price** from its own catalog and validates product IDs and quantities (1 to 99). The browser never sends prices.
* **Same origin:** in Docker and IIS the backend serves the Angular files itself, so the browser talks to one host and no CORS setup is needed.
* **Local development:** Angular runs on port 4200 and a dev proxy (`frontend/proxy.conf.json`) forwards `/api` to the .NET backend on port 5080.

### API

| Method | URL | Description |
|---|---|---|
| GET | `/api/products` | List the 6 products |
| GET | `/api/products/{id}` | One product (404 if unknown) |
| POST | `/api/orders` | Create an order. Body: `{"items":[{"productId":1,"quantity":2}]}`. Returns the order with server-calculated total, or 400 with a message |
| GET | `/api/version` | `{ "version": "...", "environment": "..." }` |
| GET | `/health` | Returns `Healthy` (used by Kubernetes probes) |

## 2. Project structure

```
MiniStore/
├── frontend/                  Angular 18 app
│   ├── src/app/               components and services
│   ├── src/environments/      environment.ts (normal), environment.demo.ts (GitHub Pages)
│   ├── public/images/         product images (SVG)
│   └── proxy.conf.json        dev proxy: /api -> http://localhost:5080
├── backend/MiniStore.Api/     ASP.NET Core Web API
│   ├── Controllers/           HTTP endpoints
│   ├── Services/              business logic (products, orders)
│   ├── Models/                data shapes
│   └── appsettings.*.json     one file per environment
├── tests/MiniStore.Tests/     xUnit tests for the order logic
├── k8s/                       deployment.yaml, service.yaml
├── .github/workflows/         ci.yml, cd.yml, deploy-pages.yml
├── Dockerfile                 multi-stage build (frontend + backend in one image)
├── .dockerignore
├── MiniStore.sln              solution (API + tests)
└── README.md
```

## 3. Run locally

**Prerequisites:** [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0), [Node.js 20](https://nodejs.org/) (includes npm). Check with `dotnet --version` and `node --version`.

Open **two terminals** in the repository root.

**Terminal 1: backend** (http://localhost:5080, Swagger at http://localhost:5080/swagger)

```powershell
dotnet run --project backend/MiniStore.Api --launch-profile Local
```

**Terminal 2: frontend** (http://localhost:4200)

```powershell
cd frontend
npm install
npm start
```

Open http://localhost:4200. Requests to `/api/...` are forwarded by the dev proxy to the backend.

Run the unit tests:

```powershell
dotnet test MiniStore.sln
```

## 4. Environments: LOCAL, DEV, TEST, PROD

ASP.NET Core reads `appsettings.json` first, then `appsettings.<Environment>.json`, then environment variables. The environment name comes from the variable `ASPNETCORE_ENVIRONMENT`.

| Name | `ASPNETCORE_ENVIRONMENT` | File | Log level | Swagger | Footer label |
|---|---|---|---|---|---|
| LOCAL | `Local` | `appsettings.Local.json` | Debug | on | LOCAL |
| DEV | `Development` | `appsettings.Development.json` | Information | on | DEV |
| TEST | `Test` | `appsettings.Test.json` | Information | off | TEST |
| PROD | `Production` | `appsettings.Production.json` | Warning | off | PROD |

Try it (`--no-launch-profile` stops `launchSettings.json` from forcing `Local`):

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Test"
dotnet run --project backend/MiniStore.Api --no-launch-profile --urls http://localhost:5080
# then open http://localhost:5080/api/version  -> "environment":"TEST"
```

Environment variables override JSON files. A double underscore means a colon, so `App__Version=1.2.3` sets `App:Version`. This is how Docker and Kubernetes pass settings.

**Angular configuration:** `frontend/src/environments/environment.ts` holds `apiUrl` (default `/api`, same origin) and `demoMode`. Angular swaps in `environment.demo.ts` for `ng build --configuration demo`. Angular config is compiled into the JavaScript at build time and is visible to every visitor, so never put secrets in it.

**Secrets:** this project needs none. Never commit passwords, tokens or connection strings. Use environment variables, GitHub Secrets, Kubernetes Secrets or a vault. `.gitignore` excludes `.env` files.

## 5. Build and publish (traditional)

All commands run from the repository root.

```powershell
# 1. Install frontend dependencies (exact versions from package-lock.json)
cd frontend
npm ci
# 2. Build Angular (production)
npm run build
cd ..

# 3. Build .NET
dotnet build MiniStore.sln --configuration Release

# 4. Run tests
dotnet test MiniStore.sln --configuration Release

# 5. Publish the backend
dotnet publish backend/MiniStore.Api/MiniStore.Api.csproj -c Release -o publish/ministore

# 6. Put the Angular files into the published backend
Copy-Item -Recurse frontend/dist/frontend/browser publish/ministore/wwwroot
```

**Deployable artifacts**

| Directory | Contents |
|---|---|
| `frontend/dist/frontend/browser/` | The Angular website (static files). |
| `backend/MiniStore.Api/bin/Release/net8.0/` | Output of `dotnet build`. Not for deployment. |
| `publish/ministore/` | **The deployable application**: .NET DLLs, `appsettings.*.json`, `web.config`, plus `wwwroot/` with the Angular files from step 6. |

Test the published result: `cd publish/ministore; dotnet MiniStore.Api.dll --urls http://localhost:8080`, then open http://localhost:8080.

`dotnet run` and `ng serve` are for development only. Servers run the **published** output.

## 6. Deploy to IIS

### Automatic deployment (CD)

After every push to `main`, the `deploy-iis` job in `cd.yml` copies the new version to `C:\inetpub\MiniStore` through a self-hosted runner on the IIS server. One-time setup on the server:

1. Install the [.NET 8 Hosting Bundle](https://dotnet.microsoft.com/download/dotnet/8.0) (the *Hosting Bundle*, not the SDK).
2. In Windows PowerShell **as administrator**, run `scripts\setup-iis.ps1`. It creates the `MiniStore` site and application pool on port 8080 and can be run again safely.
3. Create `C:\inetpub\MiniStore\appsettings.Production.json`. Deployments never overwrite or delete it.
4. Install a self-hosted runner as a service under `NETWORK SERVICE`. **Only do this if the repository is private:** in a public repository, a pull request from a stranger could run code on the server.

Then open http://localhost:8080 and http://localhost:8080/health. Orders are kept in memory, so each deployment clears them.

### Manual deployment

**On the Windows server (once):**

1. Enable IIS: *Turn Windows features on or off* -> *Internet Information Services* (and *IIS Management Console*).
2. Install the **[.NET 8 Hosting Bundle](https://dotnet.microsoft.com/download/dotnet/8.0)** (runtime + ASP.NET Core IIS module). If you installed it before IIS, run `iisreset` afterwards.

**Deploy the files:**

3. Create the folder `C:\inetpub\ministore` and copy the **contents** of `publish/ministore/` into it. `web.config` and `wwwroot\index.html` must be directly inside.

**Application pool** (IIS Manager -> *Application Pools* -> *Add Application Pool*):

4. Name `MiniStore`, **.NET CLR version: No Managed Code** (ASP.NET Core runs its own runtime, IIS only forwards requests), Managed pipeline: Integrated.
5. Give the pool identity read access to the folder: right-click `C:\inetpub\ministore` -> Properties -> Security -> add `IIS AppPool\MiniStore` with *Read & execute*.

**Site** (*Sites* -> *Add Website*):

6. Site name `MiniStore`, Application pool `MiniStore`, **Physical path** `C:\inetpub\ministore`.
7. Binding: type `http`, port `80`, **Host name** `ministore.local`. (Several sites can share port 80 when their host names differ.)
8. For a test machine, map the name in `C:\Windows\System32\drivers\etc\hosts`: `127.0.0.1  ministore.local`. A real server needs a DNS record instead.

**Environment settings:** edit `web.config` in the site folder and add `environmentVariables` inside the `aspNetCore` element:

```xml
<aspNetCore processPath="dotnet" arguments=".\MiniStore.Api.dll" hostingModel="inprocess">
  <environmentVariables>
    <environmentVariable name="ASPNETCORE_ENVIRONMENT" value="Test" />
    <environmentVariable name="App__Version" value="1.0.0" />
  </environmentVariables>
</aspNetCore>
```

Without this, the environment defaults to `Production`. Publishing again overwrites `web.config`, so re-apply the settings or use the application pool's environment variables instead.

**Verify:** open http://ministore.local/ and http://ministore.local/health.

**Updating:** create an empty `app_offline.htm` in the folder (IIS stops the app and releases locked files), copy the new files, then delete `app_offline.htm`.

## 7. Docker

The root `Dockerfile` has three stages:

1. **frontend-build** (Node 20) runs `npm ci` and `npm run build`.
2. **backend-build** (.NET SDK 8) runs `dotnet publish -c Release` and copies the Angular output into `wwwroot`.
3. **final** (`mcr.microsoft.com/dotnet/aspnet:8.0`, runtime only) copies the published files, listens on **8080** and runs as the **non-root** user `app`.

Node and the .NET SDK are not in the final image. Angular routes work after refresh because the backend returns `index.html` for unknown non-file URLs, and `/api/...` is handled by the controllers.

```powershell
# Build (the build argument sets the version shown in the footer)
docker build -t ministore:local --build-arg APP_VERSION=local-1 .

# Run in the background, host port 8080 -> container port 8080
docker run -d --name ministore -p 8080:8080 ministore:local

# Is it running?
docker ps

# Look at the application log
docker logs ministore
docker logs -f ministore        # follow; Ctrl+C to stop following

# Open http://localhost:8080 and http://localhost:8080/health

# Run with another environment
docker run -d --name ministore-test -p 8081:8080 -e ASPNETCORE_ENVIRONMENT=Test -e App__EnvironmentLabel=TEST ministore:local

# Stop and remove
docker stop ministore
docker rm ministore
```

## 8. GitHub Actions: CI and CD

**GitHub Actions** is GitHub's automation service. A *workflow* is a YAML file in `.github/workflows/`. GitHub runs it on a temporary virtual machine (a *runner*) when an *event* happens.

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | Pull request to `main` | Restore, build Angular, build .NET, run tests, check the Angular output exists. Any failing step fails the run. |
| `cd.yml` | Push to `main` | Build and test again, build the Docker image, tag it `sha-<7 chars of the commit>` and `latest`, push to GHCR. Then deploy the published files to IIS through a self-hosted runner. |
| `deploy-pages.yml` | Push to `main` | Build the Angular demo and publish it to GitHub Pages. |

**Setup:** create a GitHub repository, push this code, then:

* No secrets are needed. The workflows use the automatic `GITHUB_TOKEN`.
* Optional: *Settings -> Branches* -> add a rule for `main` that requires the **CI** check before merging.
* *Settings -> Actions -> General -> Workflow permissions* can stay on the default. Each workflow declares its own minimal `permissions:` block (`cd.yml` only gets `contents: read` and `packages: write`).

### Publishing an image is not deploying

`cd.yml` pushes an image to **GHCR** (GitHub Container Registry, `ghcr.io`). A registry is like a file store for images. **Nothing is running** after the push. The application is only deployed when something pulls the image and starts it, for example `docker run` or `kubectl apply`.

After the first CD run, find the image under your repository's right sidebar -> *Packages*, or at `https://github.com/<owner>?tab=packages`. New packages are **private** by default. To pull without logging in, open the package -> *Package settings* -> change visibility to public. To pull a private image:

```powershell
# Use a personal access token with the read:packages scope, never your password
$env:GHCR_TOKEN | docker login ghcr.io -u <github-username> --password-stdin
docker pull ghcr.io/<owner>/<repo>:latest
docker run -d -p 8080:8080 ghcr.io/<owner>/<repo>:latest
```

(`<owner>` and `<repo>` must be lowercase.)

## 9. GitHub Pages (public demo)

GitHub Pages hosts **static files only**. It cannot run the .NET backend. So `deploy-pages.yml` builds Angular with `--configuration demo`, which turns on **demo mode** explicitly:

* An orange **DEMO MODE** banner is always visible.
* Products come from `frontend/src/app/demo-data.ts`. Orders are simulated in the browser. Nothing is sent anywhere.
* This is a build-time choice. In a normal build (Docker, IIS, local), a failing API shows a red error message. **The app never silently replaces a failing API with mock data.**

Project-site settings used by the workflow:

* `--base-href "/<repository-name>/"`, because the site lives at `https://<owner>.github.io/<repository-name>/`.
* `404.html` is a copy of `index.html`. Pages serves `404.html` for unknown paths such as `/<repo>/cart`, so Angular can handle the route after a refresh. (The browser sees a 404 status for these, which is fine for a demo.)

**Enable it:**

1. Push the repository to GitHub.
2. *Settings -> Pages -> Build and deployment -> Source: **GitHub Actions***.
3. Push to `main` (or run the workflow from the *Actions* tab: *Deploy GitHub Pages -> Run workflow*).
4. The URL is printed in the `deploy` job (environment `github-pages`), and shown in *Settings -> Pages*: `https://<owner>.github.io/<repository-name>/`.

Pages for private repositories depends on your GitHub plan.

## 10. Kubernetes

`k8s/deployment.yaml` runs **2 replicas** of the GHCR image on port 8080 with environment variables and readiness and liveness probes on `/health`. `k8s/service.yaml` gives the Pods one stable in-cluster address (`ministore:80` -> Pod port 8080).

**Prerequisites:** a local cluster (Docker Desktop with Kubernetes enabled, minikube or kind) and `kubectl`.

1. Edit `k8s/deployment.yaml`: replace `ghcr.io/OWNER/REPO:latest` with your lowercase image name. Prefer a commit tag such as `:sha-1a2b3c4` over `latest`.
2. If the package is private, create a pull secret and add `imagePullSecrets` to the Pod spec, or make the package public:

```powershell
kubectl create secret docker-registry ghcr-pull --docker-server=ghcr.io --docker-username=<user> --docker-password=<token-with-read:packages>
```

3. Deploy and verify:

```powershell
kubectl apply -f k8s/
kubectl get deployments
kubectl get pods                      # expect 2 Pods, READY 1/1, STATUS Running
kubectl get service ministore
kubectl describe pod <pod-name>       # events show image pulls and probe failures
kubectl logs deployment/ministore
```

4. Open the app from your computer. The Service is `ClusterIP` (internal only), so forward a local port:

```powershell
kubectl port-forward service/ministore 8080:80
# open http://localhost:8080  and  http://localhost:8080/health
```

Press Ctrl+C to stop forwarding. Each page load may reach a different Pod only when a new connection is made. Remember each Pod has its own in-memory orders.

5. See self-healing: `kubectl delete pod <pod-name>`, then `kubectl get pods`. Kubernetes starts a replacement.

Update the version: change the image tag and run `kubectl apply -f k8s/` again (rolling update). Clean up: `kubectl delete -f k8s/`.

## 11. From source code to a running Pod

```
 source code (git)
      |  push to main
      v
 GitHub Actions (cd.yml)
      |  npm ci / npm run build        -> Angular files   (frontend/dist/frontend/browser)
      |  dotnet build / dotnet test    -> compiled .NET + test result
      |  docker build (Dockerfile)     -> publishes .NET, adds Angular to wwwroot
      v
 Docker image  ghcr.io/<owner>/<repo>:sha-1a2b3c4      (stored in GHCR; nothing runs yet)
      |  kubectl apply -f k8s/  (Kubernetes pulls the image)
      v
 Deployment -> 2 Pods (containers running the image) -> Service -> you (port-forward)
```

The same code can instead follow the *traditional* path: `dotnet publish` -> copy to the server -> IIS runs it. The Docker image bundles the runtime and files together, so it behaves the same on every machine. The version tag (the Git commit) shows exactly which source is running, and the footer displays it.

## 12. Vocabulary

| Term | Meaning |
|---|---|
| **GitHub Actions** | Automation that runs your workflows (build, test, publish) on GitHub's machines. It is a tool, not a place to host a site. |
| **GitHub Pages** | A free **hosting** feature for static websites. Often deployed *by* a GitHub Actions workflow. |
| **Hosting** | A computer (server, VM, container platform) that runs your app or serves your files so others can reach it. |
| **Domain** | A human-readable name such as `example.com`, which you register and rent. |
| **DNS** | The internet's phone book. It maps a domain name to the IP address of the hosting. Without a DNS record, the domain leads nowhere. |

Example: Actions *builds* the site, Pages *hosts* it at `owner.github.io/repo`. If you buy `mystore.com`, DNS records point that domain to the host.

## 13. Troubleshooting

| Problem | Cause and fix |
|---|---|
| `ng serve`: API calls fail with 504 or `ECONNREFUSED` | Backend is not running. Start it on port 5080 (section 3). |
| Page shows "Could not load products. The API is unavailable." | Same as above, or the API URL in `environment.ts` is wrong. This is intentional: no mock data is used. |
| `address already in use` on port 5080 or 8080 | Another program uses the port. Stop it, or use another port (`docker run -p 9090:8080 ...`, `--urls`). |
| Port 8080 shows a different site on Windows | Some machines already use 8080. Use `-p 18080:8080` and open `localhost:18080`. |
| `npm ci` fails because `package-lock.json` is out of sync | Run `npm install` in `frontend/` and commit the updated lock file. |
| `npm install` cannot find a package | Your company npm mirror may lack it. Try `npm install --registry https://registry.npmjs.org/`. |
| IIS: HTTP Error 500.19 or 500.31 | The Hosting Bundle is missing or was installed before IIS. Install it and run `iisreset`. |
| IIS: HTTP Error 502.5 / app does not start | Look at the Windows Event Viewer, or set `stdoutLogEnabled="true"` in `web.config` and create the `logs` folder. |
| IIS: 403 or 404 for all files | Check the Physical path points to the folder containing `web.config`, and that `wwwroot\index.html` exists. |
| IIS: changed environment has no effect | The variable must be in `web.config` or the app pool, then recycle the pool. |
| Refreshing `/cart` gives 404 | You are using a plain static server. Use the .NET backend, or on GitHub Pages ensure `404.html` exists. |
| GitHub Pages shows a blank page or missing files | The base href is wrong. It must be `/<repository-name>/`. |
| GitHub Pages workflow: "Pages not enabled" | Set *Settings -> Pages -> Source* to *GitHub Actions*. |
| CD: `denied` or `permission_denied` when pushing | *Settings -> Actions -> General -> Workflow permissions* must allow the package write, and the package must be linked to this repo. |
| Kubernetes: `ImagePullBackOff` | Wrong image name, or the package is private without a pull secret. Check `kubectl describe pod`. |
| Kubernetes: Pod `Running` but not `READY` | The readiness probe fails. Check `kubectl logs` and that `/health` works. |
| Kubernetes: `CrashLoopBackOff` | The container exits. Read `kubectl logs <pod> --previous`. |
| Orders disappeared | Expected. Orders are in memory only and are lost on restart. |
