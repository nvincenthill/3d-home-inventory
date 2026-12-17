# Package Manager — Use npm

This project uses `npm`. CI runs `npm ci` against `package-lock.json`. Do not use `pnpm` or `yarn`.

## Install / add dependencies
```bash
npm install <package>
npm install -D <package>
```

## Run scripts
```bash
npm run dev
npm run build
npm run preview
```

## Install all dependencies
```bash
npm ci   # install from lockfile — use this in CI and after pulling
```

## Forbidden
```bash
pnpm add <package>       ❌
yarn add <package>       ❌
```

`package-lock.json` is the source of truth for locked versions. Always commit lockfile changes, and never create a `pnpm-lock.yaml` or `yarn.lock`.
