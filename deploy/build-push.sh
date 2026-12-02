#!/usr/bin/env bash
# 本地构建 api/web 镜像并推到 ACR
# 用法：
#   export IMAGE_REGISTRY=registry.cn-hangzhou.aliyuncs.com/你的命名空间
#   # 可选：export IMAGE_TAG=$(git rev-parse --short HEAD)
#   ./deploy/build-push.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ -z "${IMAGE_REGISTRY:-}" ]]; then
  echo "请先设置 IMAGE_REGISTRY，例如："
  echo "  export IMAGE_REGISTRY=crpi-xxxx.cn-hangzhou.personal.cr.aliyuncs.com/etymonix"
  exit 1
fi

TAG="${IMAGE_TAG:-$(git rev-parse --short HEAD 2>/dev/null || echo latest)}"
API_IMAGE="${IMAGE_REGISTRY}/etymonix-api"
WEB_IMAGE="${IMAGE_REGISTRY}/etymonix-web"

echo "==> build ${API_IMAGE}:${TAG}"
docker build -t "${API_IMAGE}:${TAG}" -t "${API_IMAGE}:latest" ./backend

echo "==> build ${WEB_IMAGE}:${TAG}"
docker build -t "${WEB_IMAGE}:${TAG}" -t "${WEB_IMAGE}:latest" -f deploy/Dockerfile.web .

echo "==> push ${API_IMAGE}:{${TAG},latest}"
docker push "${API_IMAGE}:${TAG}"
docker push "${API_IMAGE}:latest"

echo "==> push ${WEB_IMAGE}:{${TAG},latest}"
docker push "${WEB_IMAGE}:${TAG}"
docker push "${WEB_IMAGE}:latest"

echo
echo "完成。服务器更新示例："
echo "  cd /opt/etymonix/deploy"
echo "  # .env 中 IMAGE_REGISTRY=${IMAGE_REGISTRY}  IMAGE_TAG=${TAG}（或 latest）"
echo "  docker compose pull && docker compose up -d"
