# syntax=docker/dockerfile:1
#
# One multi-stage Dockerfile builds BOTH parts of MiniStore into ONE small image.
# Stages 1 and 2 contain build tools (Node, .NET SDK). They are thrown away.
# Only stage 3 (the ASP.NET Core runtime + published files) becomes the final image.

# ---------- Stage 1: build the Angular frontend ----------
FROM node:20-alpine AS frontend-build
WORKDIR /src/frontend
# Copy only package files first so the "npm ci" layer is cached until dependencies change.
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build
# Result: /src/frontend/dist/frontend/browser

# ---------- Stage 2: publish the .NET backend ----------
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS backend-build
WORKDIR /src
COPY backend/MiniStore.Api/MiniStore.Api.csproj backend/MiniStore.Api/
RUN dotnet restore backend/MiniStore.Api/MiniStore.Api.csproj
COPY backend/ backend/
RUN dotnet publish backend/MiniStore.Api/MiniStore.Api.csproj \
    -c Release -o /app/publish --no-restore /p:UseAppHost=false
# Copy the Angular build into wwwroot: the backend now serves the website too (same origin).
COPY --from=frontend-build /src/frontend/dist/frontend/browser /app/publish/wwwroot

# ---------- Stage 3: final runtime image (no SDK, no Node) ----------
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=backend-build /app/publish ./

# The version shown in the website footer and /api/version.
# "App__Version" maps to the configuration key "App:Version".
ARG APP_VERSION=dev
ENV App__Version=${APP_VERSION}

# Listen on 8080 (non-root users cannot use port 80). Run with PROD settings by default.
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

# The official image ships a non-root user called "app" (UID 1654).
USER $APP_UID
ENTRYPOINT ["dotnet", "MiniStore.Api.dll"]
