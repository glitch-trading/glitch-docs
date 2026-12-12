---
title: Feeds HTTP access
description: Check the Host and Origin rules for Feeds requests.
order: 4
---

# Feeds HTTP access

| Request field | Rule |
| --- | --- |
| `Host` | Required. Direct requests must match the numeric bind authority. A proxy host must match a DNS name supplied with `--allowed-host` (case-insensitive). |
| `Origin` | Required except for GET and HEAD. When present, it must exactly match the expected scheme and lowercased Host. The scheme is `http` for direct requests and `https` for allowed proxy hosts. |
| `X-Glitch-Proxy-Token` | Required on every request when the wildcard listener is configured. The request value must match the token loaded from the file supplied with `--proxy-token-file`. |

A valid host and origin are access checks. They run before the route receives
a request. Each route still enforces its own methods and parameters.

## Health

`GET /api/health` takes no parameters and returns HTTP 200 with a `feeds`
array. It lists only lagging or stalled feeds that are being followed.
Each row has `id`, `follow_state` and `data_age_seconds`.

The health test uses a latest timestamp of 60,000 ms and a current timestamp
of 300,000 ms. It reports the difference as 240 seconds.

| HTTP status and JSON error | Cause |
| --- | --- |
| 403 `request not authorized` | Host, Origin or proxy token fails the access check |
| 500 `internal error` | The handler could not compute health. Feeds logs the underlying error. |

## Services

These routes list the upstream services Feeds depends on and replace an
editable service's endpoint. [Service compatibility](service-compatibility.md)
says what each replacement must implement. The routes take no query string.

| Route | Body | Result |
| --- | --- | --- |
| `GET /api/services` | none | 200 `{"services": [...], "spec": "reference/service-compatibility"}` |
| `PUT /api/services/<id>` | `{"endpoint": "<url or socket path>"}` | 200 `{"service": {...}}`. Saves to `services.json` in the archive root |
| `DELETE /api/services/<id>` | none | 200 `{"service": {...}}`. Returns to the default |
| `POST /api/services/<id>/check` | `{"endpoint": "<candidate>"}` | 200 `{"ok", "checks": [{"name", "ok", "detail"}]}`. Probes without saving |

Each service has `id`, `name`, `group`, `protocol` (`rpc`, `rest`, `ws` or
`socket`), `default_endpoint`, `endpoint` (the active one, or null when off),
`custom`, `editable`, `status` (`live`, `degraded`, `connecting`, `blocked`,
`error`, `disabled` or `unknown`), `applies` (`live` or `restart`), `spec` (an
anchor in the compatibility page) and `note`. Endpoints come back with path
and query replaced by `…`.

Writes need `Content-Type: application/json`, a same-origin `Origin` and a body
of at most 4 KiB with only the `endpoint` field. A check runs beside the
request loop, at most two at a time, and takes up to about 10 seconds.

Feeds reads `services.json` at startup. An unknown service ID, a read-only
service or an endpoint that fails validation stops startup.

| HTTP status | Cause |
| --- | --- |
| 400 | Query string, unknown or missing body field, body over 4 KiB, or an endpoint that fails the rules |
| 404 | Unknown service ID or route |
| 405 | Method not allowed on the route |
| 409 | The service is read-only |
| 415 | Write without `Content-Type: application/json` |
| 429 | Two checks are already running |
