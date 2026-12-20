# The Casefile web app image, in two targets:
#   dev  - the Vite dev server with live reload; compose.yaml mounts the source over it
#   prod - the built static files, served by nginx, which forwards /api to the engine

# ---- base: Node and dependencies, shared by dev and the prod build ----
FROM node:24-alpine AS base

WORKDIR /web

# Dependencies first, so editing code doesn't reinstall them.
COPY package.json package-lock.json ./
RUN npm ci

# ---- dev ----
FROM base AS dev

COPY . .

EXPOSE 5173

CMD ["npm", "run", "dev"]

# ---- build: compiles the app for prod ----
FROM base AS build

COPY . .
RUN npm run build

# ---- prod ----
FROM nginx:1.27-alpine AS prod

# Where nginx forwards /api. Override it when the engine runs somewhere else.
ENV ENGINE_URL=http://engine:8000

# nginx fills ${ENGINE_URL} into this template when the container starts.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /web/dist /usr/share/nginx/html

EXPOSE 80
