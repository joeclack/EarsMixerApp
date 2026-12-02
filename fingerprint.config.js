// Settings for the native fingerprint, which decides whether a push to main
// becomes an over-the-air update or a new store build
// (.eas/workflows/testflight.yml). Expo leaves the app version out by default,
// so a version bump with no native changes would reach installed apps as an
// update. Adding the version means each new version gets its own build and
// store release, and updates only reach builds of the same version.
//
// Only `version` is added: build numbers change on every EAS build
// (autoIncrement), so they must stay out of the fingerprint.
const { version } = require('./package.json');

/** @type {import('expo/fingerprint').Config} */
module.exports = {
  extraSources: [{ type: 'contents', id: 'appVersion', contents: version, reasons: ['appVersion'] }],
};
