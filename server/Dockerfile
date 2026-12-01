# 可选后端的镜像。
#
# 零依赖，所以镜像里没有 install 步骤：直接把 server/ 拷进去就能跑。
# 数据落在 /data（见 docker-compose.yml 的卷），容器重建不会丢。

FROM node:20.12-alpine

WORKDIR /app

# 只用内置模块，不需要 node_modules
COPY server/ ./server/

ENV NODE_ENV=production \
    PORT=8787 \
    DATA_DIR=/data

# 数据目录先建好并把属主交给 node 用户，避免挂载空卷时 permission denied
RUN mkdir -p /data && chown -R node:node /data /app
USER node

VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server/index.mjs"]
