# Deployment

The server defaults to `127.0.0.1:3030`. Leave that setting in place for a bare-metal VPS and use Caddy to terminate HTTPS. Do not publish port 3030 directly to the internet.

## Bare-metal with systemd and Caddy

1. Install Bun and Caddy on the VPS.
2. Create an unprivileged `substack` user and place the cloned repository at `/opt/unofficial-substack-sdk-server`.
3. Run `bun install --frozen-lockfile` in that directory.
4. Copy `.env.example` to `/etc/unofficial-substack-sdk-server/server.env`, fill in the values, then protect it:

   ```sh
   sudo mkdir -p /etc/unofficial-substack-sdk-server
   sudo chmod 700 /etc/unofficial-substack-sdk-server
   sudo chmod 600 /etc/unofficial-substack-sdk-server/server.env
   ```

5. Install [the supplied systemd unit](../deploy/systemd/unofficial-substack-sdk-server.service), update the `User`, `Group`, `WorkingDirectory`, and Bun path if needed, then enable it:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl enable --now unofficial-substack-sdk-server
   sudo systemctl status unofficial-substack-sdk-server
   ```

6. Copy [the Caddyfile example](../deploy/Caddyfile), replace `api.example.com`, then reload Caddy.

   ```sh
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```

The domain must resolve to the VPS and ports 80/443 must be reachable for Caddy to issue a certificate automatically.

## Docker Compose

```sh
cp .env.example .env
# Edit .env; keep HOST as 127.0.0.1 in the file.
docker compose up -d --build
```

The supplied Compose file overrides `HOST` to `0.0.0.0` inside the container but publishes the port only to the Docker host's loopback interface. Caddy on the host should proxy to `127.0.0.1:3030`.

## Operations

- After changing environment values, restart the service or Compose stack.
- Use `curl http://127.0.0.1:3030/healthz` on the VPS to check process health.
- Rotate `API_TOKEN` immediately if it is exposed. Rotating the Substack session token requires updating `SUBSTACK_SESSION_TOKEN` and restarting the process.
- Back up no application database: this server is stateless. Treat the environment file as the sensitive asset.
