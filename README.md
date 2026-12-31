# Patternly

A mobile app for practising technical interviews and cloud certifications. You answer a question, see why the answer is right, and the app plans what to repeat. It is being prepared for release; the website is [patternly.it](https://patternly.it).

- **Nine tracks:** coding interviews, frontend, backend and object-oriented design interviews, Google Cloud ACE, AWS Solutions Architect Associate, Azure AZ-104 and AI-901, and Claude Certified Architect.
- **Local first:** the learning engine and the active session run on the device. An account syncs progress through the [backend](https://github.com/lukaszkurczab/patternly-backend).
- **Seven interface languages.**

Built with React Native, Expo, TypeScript, MMKV, Firebase and RevenueCat.

The repository is called `gcp-ace-trainer` because the app started as a trainer for one Google Cloud exam.

## Tests

Use the Node.js version from `.nvmrc`:

    nvm use
    npm ci
    npm run typecheck
    npm run test

`npm run test` runs the test files under `src/` and `scripts/`.
