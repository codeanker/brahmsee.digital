FROM mcr.microsoft.com/vscode/devcontainers/javascript-node:22-bullseye

RUN apt-get update && \
  apt-get install -y \
  socat

# pnpm
ENV PNPM_HOME=/workspaces/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN su node -c "npm install -g pnpm@10.24.0"
RUN corepack enable

# Ordner für das Claude-Code-Volume, damit er dem Benutzer node gehört
RUN install -d -o node -g node -m 700 /home/node/.claude

ENV TZ=Europe/Berlin
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone
