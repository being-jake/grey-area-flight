# grey area flight

A small 3D flappy game about surviving binary opinions and collecting nuance.
Built with React, Three.js, and an unnecessary amount of group-chat judgment.

## play

Tap, click, press space, `W`, or the up arrow to flap. Fly through the gap
between opposing takes. Your score is measured in nuance; the tribunal supplies
the final verdict.

## local development

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Validate both the Sites build and AWS static build:

```bash
npm run build
npm run build:static
npm run lint
node --test tests/rendered-html.test.mjs
```

## aws deployment

The `infra/` directory deploys `static-dist/` into a private S3 bucket fronted
by CloudFront. It uses no always-on compute and keeps the bucket itself private.

```bash
cd infra
tofu init
tofu plan
tofu apply
```
