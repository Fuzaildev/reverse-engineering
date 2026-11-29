# Transform regression fixtures (Task 1)

Fixtures for the sprint Task 1 cases in `docs/REVERSE_COMPLETE_IMPLEMENTATION_GUIDE.md`:

- text with non-default scale
- text with rotation
- rectangle with non-uniform scale
- circle with non-uniform scale
- image with non-square intrinsic dimensions
- flip X and flip Y
- group containing text/image/shape
- nested group
- save/reload round trip

## Layout

| Path | Contents |
|---|---|
| `*.json` here | Committed DesignDocument fixtures |
| `src/test/baselines/transformRegression/*.json` | Post Fabric round-trip transform fingerprints |
| `e2e/transform-regression.spec.ts-snapshots/` | Playwright PNG baselines |

## Update baselines

```bash
# Refresh fixture JSON + fingerprint JSON after intentional model changes
# PowerShell:
$env:UPDATE_TRANSFORM_BASELINES='1'; npm run test:transform-baselines
# bash:
UPDATE_TRANSFORM_BASELINES=1 npm run test:transform-baselines

# Refresh screenshots
npm run test:transform-screenshots:update
```
