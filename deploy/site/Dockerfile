FROM caddy:2.11.4-alpine@sha256:6aeddd44c3078b0f9a35206472a11420648a79c184603ef95957d0a20044cb2b

COPY deploy/site/Caddyfile /etc/caddy/Caddyfile
COPY website/ /srv/token-economy/

ENV GOMEMLIMIT=40MiB
USER 1000:1000
EXPOSE 8080 9180
