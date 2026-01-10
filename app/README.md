## Spellbound Next

### Mobile Development

#### Live Reload

Run the app on a device/simulator with live reload:

```bash
pnpm cap:live           # iOS (default)
pnpm cap:live:android   # Android
```

For networks without direct device access, use Cloudflare tunnel:

```bash
pnpm cap:live:tunnel           # iOS with tunnel
pnpm cap:live:tunnel:android   # Android with tunnel
```

Requires `cloudflared` (`brew install cloudflared`).

To connect someone else's device to your tunnel:

```bash
pnpm cap:connect <tunnel-url> [ios|android]
```