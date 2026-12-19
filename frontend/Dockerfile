# Runtime image for the AniComGo frontend (Nginx static hosting + reverse proxy).
# Build the static bundle first (deploy/scripts/deploy.ps1 does this automatically):
#   npm run build
FROM nginx:1.24-alpine

COPY dist/ /usr/share/nginx/html/

# The actual server/proxy config is mounted by docker-compose.yml:
#   deploy/nginx/default.conf -> /etc/nginx/conf.d/default.conf
RUN rm -f /etc/nginx/conf.d/default.conf

EXPOSE 80
